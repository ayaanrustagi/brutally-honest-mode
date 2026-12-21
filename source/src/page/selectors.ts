import { site } from "./site";

// ChatGPT serves more than one page. The data-chatgpt-* and data-composer-* names were
// read from a signed-in page on 20 Dec 2026. #mobile-composer-prompt, data-composer-submit,
// data-message-role and data-assistant-markdown are from the logged-out one, 21 Dec 2026.
// The rest belong to the older page and stay for people who still get it.
const chatgpt = {
  editor:
    "textarea#mobile-composer-prompt,#prompt-textarea[contenteditable=true],[data-composer-markdown][contenteditable=true],textarea#prompt-textarea,form textarea[name=prompt],form [contenteditable=true][role=textbox]",
  form: 'form,[data-testid="composer"]',
  send: 'button[type=submit][data-composer-primary-action],button[data-composer-submit]:not([data-stop-generating]),button[data-testid=send-button],button[aria-label="Send message"],button[aria-label="Send prompt"],button#composer-submit-button[type=submit]:not([data-testid=stop-button]),button[type=submit]:not([aria-label])',
  stop: 'button[aria-label=Stop][data-composer-primary-action],button[data-stop-generating],[data-testid=stop-button],button[aria-label^="Stop generating"],button[aria-label="Stop streaming"]',
  user: "[data-chatgpt-search-unit-key$=':user'],[data-message-role=user],[data-message-author-role=user],[data-turn=user],[data-testid=user-message],[data-author=user]",
  assistant:
    "[data-chatgpt-assistant-response],[data-message-role=assistant]:not([data-conversation-recovery]),[data-message-author-role=assistant],[data-turn=assistant],[data-testid=assistant-message],[data-author=assistant]",
  text: "[data-user-message-copy], [data-assistant-markdown], [data-message-author-role], [data-message-content], .whitespace-pre-wrap, .markdown, [data-markdown-text-style=assistant-message], [data-testid=message-content]",
  edit: "textarea,[contenteditable=true]",
  editSend:
    'button[type=submit],button[data-testid=save-edit-button],button[aria-label="Send"]',
  turn: 'article,section[data-testid^="conversation-turn-"],[data-turn]',
  conversation:
    '[data-chatgpt-search-unit-key], ol[aria-label="Conversation"] > li:not([data-conversation-recovery]), [data-testid^="conversation-turn-"]',
  finished: '[data-is-streaming="false"],[data-final-response],[data-message-complete]',
  copy: '[data-testid=copy-turn-action-button],button[aria-label^="Copy response"],button[aria-label="Copy"]',
  busy: "[aria-busy=true],[data-message-streaming]:not([data-message-streaming=false]),[data-is-streaming=true],.result-streaming",
  files:
    '[data-testid^=attachment],[data-testid^=file-thumbnail],button[aria-label^="Remove file"],button[aria-label^="Remove attachment"],button[aria-label^="Remove image"]',
  fileInput: "input[type=file]",
  rich: "img,video,pre,code,ul,ol,a,[contenteditable=false],strong,em,table,svg,button",
  dark: "html.dark, html[data-theme=dark],body.dark",
  light: "html.light, html[data-theme=light]",
};

type Rules = Omit<typeof chatgpt, "conversation" | "form"> & {
  conversation?: string;
  form?: string;
};
const NOTHING = ":not(*)";
/** Any other AI site: its own selectors first, then clues that most sites share. */
const other: Rules = {
  ...chatgpt,
  conversation: undefined,
  form: undefined,
  editor: site.editor ?? NOTHING,
  send: site.send ?? NOTHING,
  stop:
    (site.stop ? site.stop + "," : "") +
    'button[aria-label^="Stop" i]:not([aria-label*="record" i],[aria-label*="listen" i],[aria-label*="dictat" i])',
  user: site.user ?? NOTHING,
  assistant: site.assistant ?? NOTHING,
};
export const q: Rules = site.strict ? chatgpt : other;

/**
 * ChatGPT's logged-out page takes over its own markup, by position, a moment after it
 * loads. An element of ours in there by then costs the message form its address, and
 * Enter lands on an error page. The page sets one of these signs when it is done.
 */
export function isStarting() {
  if (!site.strict || !document.querySelector("form[data-mobile-composer]"))
    return false;
  const { octaneHomeBehaviorReady: home, octaneConversationBehaviorReady: chat } =
    document.documentElement.dataset;
  return home !== "1" && chat !== "1";
}

const TYPING = "textarea,[contenteditable=true],[contenteditable=plaintext-only]";
const MIN_EDITOR_PX = 220;
const CLIMB = 9;
const SENDS = /\b(send|submit|ask)\b/iu;
const NOT_SENDS = /stop|voice|dictat|record|attach|upload|feedback|file/iu;

export function visible<T extends HTMLElement>(
  selector: string,
  scope: ParentNode = document,
) {
  return [...scope.querySelectorAll<T>(selector)].find(
    (e) =>
      e.getClientRects().length > 0 &&
      getComputedStyle(e).visibility !== "hidden",
  );
}
/** A place to type a new message: not a hidden helper, and not an old message being edited. */
const isBox = (e: HTMLElement) =>
  e.getClientRects().length > 0 &&
  getComputedStyle(e).visibility !== "hidden" &&
  e.getAttribute("aria-hidden") !== "true" &&
  !e.closest(q.user);
/** The message box. On a site we do not know, the widest and lowest place to type. */
export function editor() {
  const known = [...document.querySelectorAll<HTMLElement>(q.editor)].find(isBox);
  if (known || site.strict) return known;
  const spots = [...document.querySelectorAll<HTMLElement>(TYPING)].filter(
    (e) =>
      isBox(e) && e.offsetWidth >= MIN_EDITOR_PX && !e.closest("[data-bhm]"),
  );
  return (
    spots.find((e) => e.contains(document.activeElement)) ??
    spots.sort(
      (a, b) =>
        b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom,
    )[0]
  );
}
const says = (e: Element) =>
  ["aria-label", "data-testid", "title", "class", "type"]
    .map((name) => e.getAttribute(name) ?? "")
    .join(" ")
    .replace(/[-_]/gu, " ") +
  " " +
  (e.textContent ?? "").trim().slice(0, 20);
export function send(f: HTMLElement) {
  const known = visible<HTMLButtonElement>(q.send, f);
  if (known || site.strict) return known;
  return [
    ...f.querySelectorAll<HTMLButtonElement>("button,[role=button]"),
  ].find(
    (e) =>
      e.getClientRects().length > 0 &&
      SENDS.test(says(e)) &&
      !NOT_SENDS.test(says(e)),
  );
}
/** The box around the editor: the smallest one that also holds the send button. */
export function form(e: HTMLElement): HTMLElement | null {
  if (q.form) return e.closest<HTMLElement>(q.form);
  let box = e.parentElement;
  for (let i = 0; i < CLIMB && box && box !== document.body; i += 1) {
    if (send(box)) return box;
    box = box.parentElement;
  }
  return e.closest<HTMLElement>("form") ?? e.parentElement;
}
/** Some sites use a plain box as their button and mark it with a class. */
const LOOKS_OFF = /(^|\s|-)disabled(\s|$)/u;
export const blocked = (button: HTMLElement) =>
  button.getAttribute("aria-disabled") === "true" ||
  (button instanceof HTMLButtonElement
    ? button.disabled
    : LOOKS_OFF.test(button.className));
export type Field = HTMLTextAreaElement | HTMLInputElement;
export const isField = (e: Element): e is Field =>
  e instanceof HTMLTextAreaElement || e instanceof HTMLInputElement;
/** Some sites turn their send button into a stop button and only change its words. */
const saysStop = () =>
  !site.strict && /\bstop\b/iu.test(visible(q.send)?.innerText ?? "");
export const streaming = () => !!visible(q.stop) || saysStop();
export const hasFiles = (f: HTMLElement) =>
  !!f.querySelector(q.files) ||
  [...f.querySelectorAll<HTMLInputElement>(q.fileInput)].some(
    (e) => e.files?.length,
  );
/** On the page to see, even when only the parts inside it take up room. */
function isShown(e: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(e);
  return e.getClientRects().length > 0 || range.getClientRects().length > 0;
}
/** ChatGPT keeps the last chat in the page, hidden, after New chat. That one is over. */
export const hasChat = () =>
  !!q.conversation &&
  [...document.querySelectorAll<HTMLElement>(q.conversation)].some(isShown);
/** Messages we hid ourselves because a tidy copy stands in for them. */
export const tucked = new WeakSet<HTMLElement>();
export function turns(role: "user" | "assistant") {
  return [...document.querySelectorAll<HTMLElement>(q[role])].filter(
    (e) =>
      !e.parentElement?.closest(q[role]) &&
      (e.getClientRects().length > 0 || tucked.has(e)),
  );
}
export function body(e: HTMLElement): HTMLElement {
  if (!site.strict) {
    const text = e.matches(q.user) ? site.userText : site.assistantText;
    return (text && e.querySelector<HTMLElement>(text)) || e;
  }
  const child = e.querySelector<HTMLElement>(q.text);
  return child ? body(child) : e;
}
const DARK_BELOW = 0.45;
/** How light a colour is, from 0 to 1. Nothing when it is see-through. */
function lightness(colour: string) {
  const [r, g, b, a = 1] = (colour.match(/[\d.]+/gu) ?? []).map(Number);
  if (b === undefined || a < 0.5 || !colour.startsWith("rgb")) return undefined;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
/** ChatGPT marks its theme. Elsewhere, look at what is painted behind the box. */
export function dark() {
  if (!site.strict)
    for (let e = editor() ?? null; e; e = e.parentElement) {
      const light = lightness(getComputedStyle(e).backgroundColor);
      if (light !== undefined) return light < DARK_BELOW;
    }
  return (
    !!document.querySelector(q.dark) ||
    (!document.querySelector(q.light) &&
      matchMedia("(prefers-color-scheme:dark)").matches)
  );
}
