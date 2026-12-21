import { plan, clean, detect, noted, tight, type Level } from "../core";
import { choose, event, prefs } from "../shared";
import { button, host, el } from "../ui/elements";
import { createPicker } from "../ui/picker";
import { remember, remembered } from "./memory";
import { seat } from "./seat";
import { site } from "./site";
import {
  blocked,
  editor,
  form,
  hasChat,
  isField,
  isStarting,
  send,
  turns,
  visible,
  q,
  dark,
  streaming,
} from "./selectors";
import {
  LATE_EDITOR_MS,
  equal,
  following,
  isLate,
  plain,
  read,
  replace,
  takeOut,
  write,
} from "./composer";
import { clear, decorate, history, resetBars } from "./turns";

let level: Level = "Honest",
  ready = false,
  unsupported = false,
  composing = false,
  failed = false;
let missingSince = Date.now(),
  scheduled = false;
const pill = createPicker(async (next) => {
  if (!(await choose(next))) notice("Could not save your choice.");
});
function notice(s: string, draft?: string) {
  pill.say(s);
  if (draft) {
    const backup = el("textarea");
    backup.readOnly = true;
    backup.value = draft;
    backup.setAttribute("aria-label", "Recovered draft");
    const recovery = host(),
      dialog = el("dialog", "", "plain"),
      close = button("Done", () => dialog.close(), "slab");
    dialog.setAttribute("aria-label", "Your recovered draft");
    dialog.onclose = () => recovery.node.remove();
    dialog.append(el("p", s), backup, close);
    recovery.root.append(dialog);
    document.body.append(recovery.node);
    dialog.showModal();
    backup.select();
  }
}
async function refresh() {
  try {
    const p = await prefs();
    if (level !== p.level) resetBars();
    level = p.level;
    pill.set(level);
    ready = true;
    schedule();
  } catch {
    disable();
  }
}
let isReported = false;
function disable() {
  if (!unsupported && !isReported) event("page_unsupported");
  isReported = true;
  unsupported = true;
  pill.node.remove();
  clear();
}
type Pending = {
  before: number;
  expected: string;
  level: Level;
  time: number;
  editor: HTMLElement;
  isNoted: boolean;
};
let pending: Pending | undefined;
/** Boxes where Enter starts a new line instead of sending. */
const lineBoxes = new WeakSet<HTMLElement>();
const ENTER_CHECK_MS = 90;

/** ChatGPT shows the sent message. Elsewhere, an emptied box means it went out. */
function wentOut(sent: Pending) {
  const { before, expected, level: used, editor: box, isNoted } = sent;
  if (!site.strict) return !box.isConnected || !read(box).trim();
  const now = history();
  return (
    now.length > before &&
    (tight(now.at(-1) ?? "").endsWith(tight(expected)) ||
      (isNoted && detect(now.at(-1) || "") === used)) &&
    detect([...now].reverse().find((s) => detect(s)) || "") === used
  );
}
const watchesChat = () =>
  hasChat() && !turns("user").length && !turns("assistant").length;
function confirm() {
  if (!pending) return;
  if (Date.now() - pending.time > 12000) {
    pending = undefined;
    return;
  }
  if (!wentOut(pending)) return;
  const { level: used, isNoted } = pending;
  pending = undefined;
  if (!site.strict) remember(isNoted ? used : undefined);
  if (used === "Off") return;
  event("honest_message_sent", used);
  pill.hop();
}
const MOST_MISSES = 3;
let misses = 0;
const LATE_MS = 50;
/** Take our note out of a draft. If it will not go, hand the person a clean copy. */
function rescue(e: HTMLElement, note: string, raw: string) {
  takeOut(e, note);
  if (noted(read(e)))
    notice("Your draft is saved here. Copy it before leaving.", raw);
}
/** See whether the note reached the box. Slow editors get a second look. */
function watchNote(e: HTMLElement) {
  const mark = (isNoted: boolean) => {
    if (pending) pending = { ...pending, isNoted };
    misses = isNoted ? 0 : misses;
    return isNoted;
  };
  queueMicrotask(() => {
    if (mark(!!noted(read(e)))) return;
    setTimeout(() => {
      if (mark(!!noted(read(e)))) return;
      misses += 1;
      if (misses < MOST_MISSES) return;
      failed = true;
      disable();
    }, LATE_MS);
  });
}
/**
 * ChatGPT's box has to show the note at once, or the message is left alone.
 * Other editors may show it just after this event.
 */
function addNote(e: HTMLElement, raw: string, next: string) {
  const isAppend = next.startsWith(raw);
  if (site.strict && (isField(e) || !isAppend)) return replace(e, next);
  try {
    write(e, next);
  } catch {
    return false;
  }
  if (!site.strict) {
    watchNote(e);
    return true;
  }
  if (equal(read(e), next)) return true;
  rescue(e, next.slice(raw.length), raw);
  return false;
}
type Added = { next: string; note: string };
/** Add the note when this message needs one. Says what was added. */
function prepare(e: HTMLElement, edit?: HTMLElement): Added | undefined {
  if (!ready || failed || unsupported || composing || streaming() || !plain(e))
    return;
  const f = form(e),
    raw = read(e);
  if (!raw.trim() || (!f && !edit)) return;
  if (isStarting() || watchesChat()) return;
  const button = f && send(f);
  if (!edit && ((site.strict && !button) || (button && blocked(button))))
    return;
  const before = history();
  const prior = edit ? before.slice(0, turns("user").indexOf(edit)) : before;
  const add = plan(level, prior);
  if (noted(raw) && !edit) return;
  const base = edit ? clean(raw) : raw;
  if (!base.trim()) return;
  const next = base + add;
  const caret =
    isField(e)
      ? ([e.selectionStart, e.selectionEnd] as const)
      : null;
  if (
    isField(e) &&
    e.maxLength >= 0 &&
    next.length > e.maxLength
  )
    return;
  if (next !== raw) {
    if (!addNote(e, raw, next)) {
      failed = true;
      disable();
      return;
    }
    // A cancelled native send must not strand the appended instruction in the draft.
    setTimeout(() => {
      if (!site.strict) {
        // A page that asks for something first can put the draft in a new box.
        const box = e.isConnected ? e : editor();
        if (box && noted(read(box))) takeOut(box, add);
        return;
      }
      if (!e.isConnected || !equal(read(e), next)) return;
      // Rewriting a rich draft could change its lines, so only the note is touched.
      if (!isField(e) && next.startsWith(raw)) {
        rescue(e, add, raw);
        return;
      }
      replace(e, raw);
      if (caret && isField(e)) e.setSelectionRange(...caret);
    }, 1200);
  }
  if (!edit && (level !== "Off" || !site.strict))
    pending = {
      before: before.length,
      expected: next,
      level,
      time: Date.now(),
      editor: e,
      isNoted: !!add,
    };
  if (!site.strict) watchBox();
  return next === raw ? undefined : { next, note: add };
}
/** An emptied box is the only sign of a sent message here, and it can be brief. */
function watchBox() {
  if (!pending) return;
  confirm();
  requestAnimationFrame(() => guard(watchBox));
}
/** Some sites start a new line on Enter. Then our note must come straight back out. */
function checkEnter(e: HTMLElement, { next, note }: Added) {
  if (!e.isConnected || !noted(read(e)) || read(e) === next) return;
  if (read(e).length <= next.length) return;
  lineBoxes.add(e);
  pending = undefined;
  takeOut(e, note);
}
const isOurEnter = (ev: KeyboardEvent, e: HTMLElement) =>
  ev.key === "Enter" &&
  !ev.shiftKey &&
  !ev.altKey &&
  !ev.isComposing &&
  ev.keyCode !== 229 &&
  !ev.repeat &&
  (site.strict
    ? !ev.ctrlKey && !ev.metaKey
    : ev.ctrlKey || ev.metaKey || !lineBoxes.has(e));
function pressedSend(e: HTMLElement, target: Element) {
  const f = form(e);
  const button = f && send(f);
  return !!button && button.contains(target);
}
let isHeld = false;
function stop(ev: Event) {
  ev.preventDefault();
  ev.stopImmediatePropagation();
}
/** Press Enter again for the person, just as they did. */
const pressAgain = ({ target, key, code, keyCode, ctrlKey, metaKey }: KeyboardEvent) =>
  target?.dispatchEvent(
    new KeyboardEvent("keydown", {
      ...{ key, code, keyCode, which: keyCode, ctrlKey, metaKey },
      ...{ bubbles: true, cancelable: true, composed: true },
    }),
  );
/** Let a slow editor hand our note to the page, then send. */
function hold(ev: Event, e: HTMLElement, added: Added) {
  stop(ev);
  isHeld = true;
  const go = () => {
    isHeld = false;
    if (!e.isConnected) return;
    const f = form(e);
    if (ev instanceof KeyboardEvent) {
      pressAgain(ev);
      setTimeout(() => checkEnter(e, added), ENTER_CHECK_MS);
    } else if (ev.type === "click") {
      if (f) send(f)?.click();
    } else if (f instanceof HTMLFormElement) f.requestSubmit();
  };
  setTimeout(() => guard(go), LATE_EDITOR_MS);
}
function intercept(ev: Event) {
  if (!ev.isTrusted && !following() && ev.type !== "submit") return;
  const target = ev.target;
  if (!(target instanceof Element) || composing) return;
  const edit = target.closest<HTMLElement>(q.user);
  if (edit && !site.strict) return;
  const e = edit ? visible<HTMLElement>(q.edit, edit) : editor();
  if (!e) return;
  if (ev instanceof KeyboardEvent) {
    if (!isOurEnter(ev, e) || !e.contains(target)) return;
  } else if (ev.type === "click") {
    if (
      edit
        ? !target.closest(q.editSend)
        : !pressedSend(e, target)
    )
      return;
  } else if (!site.strict || target !== form(e)) return;
  if (isHeld) return stop(ev);
  const added = prepare(e, edit ?? undefined);
  if (!added || site.strict) return;
  if (isLate(e)) return hold(ev, e, added);
  setTimeout(() => checkEnter(e, added), ENTER_CHECK_MS);
}
const LOST_MS = 3500;
const STARTING_MS = 15000;
function sync() {
  if (!ready || failed || !chrome.runtime?.id) {
    disable();
    return;
  }
  const missingFor = Date.now() - missingSince;
  if (isStarting()) {
    if (missingFor > STARTING_MS) disable();
    return;
  }
  confirm();
  if (!site.strict) remembered(); // notices when the chat's address changes
  const e = editor(),
    f = e && form(e);
  const isLost =
    watchesChat() ||
    !e ||
    !f ||
    !f.parentNode ||
    (site.strict && read(e).trim() && !send(f) && !streaming());
  if (isLost) {
    const isGone = missingFor > LOST_MS;
    // A site can take its box away, to ask for a sign-up. The sent messages stay tidy.
    const isWalled = !site.strict && !e && turns("user").length > 0;
    if (isWalled) decorate(level, notice);
    if (isGone && isWalled) pill.node.remove();
    else if (isGone) disable();
    return;
  }
  missingSince = Date.now();
  unsupported = false;
  if (!site.strict) seat(pill.node, e);
  else if (pill.node.nextSibling !== f) f.before(pill.node);
  pill.node.toggleAttribute("data-dark", dark());
  decorate(level, notice);
}
function guard(fn: () => void) {
  try {
    fn();
  } catch {
    failed = true;
    disable();
  }
}
const MIN_GAP_MS = 160;
let syncedAt = 0;
/** Answers change the page on every frame while they stream. A few looks a second do. */
function schedule() {
  if (scheduled || failed) return;
  scheduled = true;
  const run = () => {
    scheduled = false;
    syncedAt = performance.now();
    guard(sync);
  };
  const rest = pending ? 0 : MIN_GAP_MS - (performance.now() - syncedAt);
  if (rest > 0) setTimeout(run, rest);
  else requestAnimationFrame(run);
}
window.addEventListener(
  "compositionstart",
  () => {
    composing = true;
  },
  true,
);
window.addEventListener(
  "compositionend",
  () => {
    composing = false;
  },
  true,
);
for (const name of ["click", "keydown", "submit"])
  window.addEventListener(name, (e) => guard(() => intercept(e)), true);
const observer = new MutationObserver(schedule);
observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: [
    "class",
    "aria-busy",
    "data-theme",
    "data-is-streaming",
    "disabled",
  ],
});
setInterval(schedule, 1000);
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m?.type === "status") reply({ unsupported, name: site.name });
});
chrome.storage.onChanged.addListener((c, area) => {
  if (area === "local" && c.level) void refresh();
});
void refresh();
