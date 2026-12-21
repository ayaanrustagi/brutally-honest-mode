import { same, transact } from "../core";
import { site } from "./site";
import {
  blocked,
  q,
  editor,
  form,
  hasFiles,
  isField,
  send,
  streaming,
} from "./selectors";
export function read(e: HTMLElement) {
  if (isField(e)) return e.value;
  if (!e.textContent && e.children.length <= 1) return "";
  return e.innerText;
}
/** Inside the last line, not after it: some editors refuse typing between lines. */
function caretToEnd(e: HTMLElement) {
  e.focus({ preventScroll: true });
  const line = e.lastChild instanceof HTMLElement ? e.lastChild : e;
  const selection = getSelection();
  selection?.selectAllChildren(line);
  selection?.collapseToEnd();
}
export function write(e: HTMLElement, value: string) {
  if (isField(e)) {
    // The page's framework watches its own setter, so use the browser's.
    const own =
      e instanceof HTMLInputElement ? HTMLInputElement : HTMLTextAreaElement;
    Object.getOwnPropertyDescriptor(own.prototype, "value")!.set!.call(e, value);
    e.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertReplacementText",
        data: value,
      }),
    );
  } else {
    const old = read(e);
    const append = value.startsWith(old);
    if (append) caretToEnd(e);
    else {
      e.focus({ preventScroll: true });
      getSelection()?.selectAllChildren(e);
    }
    // Use the browser editing path so rich text editors see their usual input events.
    if (
      !document.execCommand(
        value ? "insertText" : "delete",
        false,
        append ? value.slice(old.length) : value,
      )
    )
      throw Error("Editor refused input");
  }
}
const exact = (a: string, b: string) => a === b;
/** Rich editors rewrite spaces and line breaks as they go, so those are ignored there. */
export const equal = site.strict ? exact : same;

/** Take our note back out and leave everything around it as it is. */
export function takeOut(e: HTMLElement, note: string) {
  const text = note.trim();
  if (isField(e)) {
    const at = e.value.lastIndexOf(text);
    if (at < 0) return;
    const start = e.value[at - 1] === " " ? at - 1 : at;
    const rest = e.value.slice(at + text.length);
    write(e, e.value.slice(0, start) + rest);
    e.setSelectionRange(start + rest.length, start + rest.length);
    return;
  }
  const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const at = node.data.lastIndexOf(text);
    if (at < 0) continue;
    const range = document.createRange();
    range.setStart(node, /\s/u.test(node.data[at - 1] ?? "") ? at - 1 : at);
    range.setEnd(node, at + text.length);
    const selection = getSelection();
    e.focus({ preventScroll: true });
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.execCommand("delete");
    selection?.selectAllChildren(e);
    selection?.collapseToEnd();
    return;
  }
}
export function replace(e: HTMLElement, value: string) {
  const before = read(e);
  const ok = transact(
    () => read(e),
    (v) => write(e, v),
    value,
    equal,
  );
  // If the normal edit and its rollback were both rejected, restore only this
  // same plain editor. Never transfer an old draft to another conversation.
  if (!ok && e.isConnected && !equal(read(e), before)) {
    if (isField(e)) e.value = before;
    else e.innerText = before;
    e.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertReplacementText",
      }),
    );
  }
  return ok;
}
export const plain = (e: HTMLElement) =>
  !e.querySelector(q.rich) &&
  !(isField(e) && (e.disabled || e.readOnly));
export function usable(e: HTMLElement, f: HTMLElement) {
  return plain(e) && !streaming() && e.isConnected && form(e) === f;
}
const pause = (ms = 35) => new Promise((r) => setTimeout(r, ms));
/**
 * Some rich editors tell the page what is in the box a moment after they show it.
 * Read on Gemini on 20 Dec 2026: sent at once the new words were missing, after
 * 120 ms they were there.
 */
const LATE = "[data-lexical-editor]";
export const isLate = (e: HTMLElement) => !site.strict && e.matches(LATE);
export const LATE_EDITOR_MS = 120;
const PATIENCE = 6;
/** Some rich editors show new text a moment after they were given it. */
async function placed(e: HTMLElement, text: string) {
  if (site.strict) return replace(e, text);
  write(e, text);
  for (let i = 0; i < PATIENCE; i += 1) {
    if (equal(read(e), text)) return true;
    await pause();
  }
  return false;
}
/** Editors that keep their own copy of the text and may re-shape its lines. */
const MANAGED = ".ProseMirror,[data-lexical-editor],.ql-editor";
let running = false;
// Keep a recovery copy in memory until a draft is back in the editor.
export async function ask(
  text: string,
  notify: (s: string, draft?: string) => void,
) {
  const e = editor(),
    f = e && form(e);
  if (
    !e ||
    !f ||
    running ||
    !usable(e, f) ||
    hasFiles(f) ||
    (isField(e) &&
      e.maxLength >= 0 &&
      text.length > e.maxLength)
  ) {
    notify(
      "Finish the current reply or remove attachments before using Be real.",
    );
    return;
  }
  const draft = read(e),
    route = location.pathname;
  // Rich editors do not all take a long draft back the way it was.
  const isRisky =
    !site.strict || (e.matches(MANAGED) && draft.includes("\n"));
  if (isRisky && draft.trim()) {
    notify("Send or clear your draft first, then press Be real.");
    return;
  }
  running = true;
  try {
    // Some rich editors only take typing once they have noticed they are focused.
    if (isField(e)) e.focus({ preventScroll: true });
    else caretToEnd(e);
    await pause();
    if (!(await placed(e, text)))
      return notify("Could not prepare the follow-up.");
    // Rich editors read what was typed a moment later. Sending first sends nothing.
    await pause(isLate(e) ? LATE_EDITOR_MS : undefined);
    let dispatched = false;
    for (let i = 0; i < 45; i++) {
      const current = editor();
      if (!current || location.pathname !== route || current !== e) break;
      // Some sites only show a send button once there is something to send.
      const box = site.strict ? f : (form(e) ?? f);
      if (hasFiles(box)) break;
      const now = read(e);
      if (!now && dispatched) break;
      if (!equal(now, text)) break;
      const button = send(box);
      if (
        !dispatched &&
        button &&
        !blocked(button) &&
        !streaming()
      ) {
        dispatched = true;
        button.click();
      }
      await pause();
    }
  } catch {
    notify("Could not confirm the follow-up. Check the chat.");
  } finally {
    running = false;
    const current = editor();
    if (
      current === e &&
      route === location.pathname &&
      (read(e) === "" || equal(read(e), text))
    ) {
      if (equal(read(e), text))
        notify("Could not confirm the follow-up. Check the chat.");
      if (read(e) !== draft) {
        replace(e, draft);
        if (isField(e))
          e.setSelectionRange(e.value.length, e.value.length);
      }
    }
    if (draft && (!current || read(current) !== draft))
      notify("Your draft is saved here. Copy it before leaving.", draft);
  }
}
export const following = () => running;
