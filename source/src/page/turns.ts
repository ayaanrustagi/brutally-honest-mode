import {
  MARK,
  clean,
  detect,
  follow,
  noted,
  suffix,
  type Level,
} from "../core";
import { event } from "../shared";
import { el, button, host } from "../ui/elements";
import { share } from "../ui/card";
import { miniFuzz } from "../ui/mini";
import { SPRING, play } from "../ui/motion";
import { paintTone, toneOf } from "../ui/tones";
import { ask } from "./composer";
import { remembered } from "./memory";
import { boxesAround, dropRoom, keepRoom } from "./room";
import { site } from "./site";
import { q, body, editor, turns, tucked, streaming, dark } from "./selectors";

const chips = new Map<
  HTMLElement,
  { node: HTMLElement; text: HTMLElement; original: string; display: string }
>();
const bars = new Map<HTMLElement, ReturnType<typeof host>>();
const PARTS =
  "img,video,pre,code,ul,ol,a,table,svg,button,input,textarea,strong,em";
const FINISHED_MS = 1600;
const settled = new WeakMap<HTMLElement, { length: number; since: number }>();

/** Every message sent in this chat, or only our notes where that is all we know. */
export function history() {
  if (site.strict)
    return turns("user").map((e) => {
      const text = body(e).textContent || "";
      const level = detect(text) ? undefined : noted(e.textContent || "");
      return level ? suffix(level) : text;
    });
  const shown = turns("user").map((e) => {
    const level = noted(e.textContent || "");
    return level ? suffix(level) : "";
  });
  return shown.some(Boolean) || !remembered().length ? shown : remembered();
}
/** Words like "You said" that sites keep for screen readers only. */
function isUnseen(e: HTMLElement) {
  if (e.matches(".sr-only,[class*=visually-hidden]")) return true;
  const { position, clip, clipPath } = getComputedStyle(e);
  return (
    position === "absolute" &&
    (clip.startsWith("rect(") || clipPath.startsWith("inset("))
  );
}
/** A message as it looks on the page, without the words only screen readers get. */
function shownText(e: HTMLElement) {
  const unseen = [...e.querySelectorAll<HTMLElement>("*")].filter(isUnseen);
  return unseen
    .reduce((text, part) => text.replace(part.innerText, ""), e.innerText)
    .replace(/\n{2,}/gu, "\n")
    .trim();
}
/** Rows of the page's own buttons that some sites keep inside the answer. */
const BUTTON_ROWS = "[role=toolbar],[aria-label$=' actions' i]";
/** An answer can come in pieces, with notes on the AI's thinking in between. */
function pieces(answer: HTMLElement) {
  const text = site.assistantText;
  const found = text
    ? [...answer.querySelectorAll<HTMLElement>(text)].filter(
        (e) => !e.parentElement?.closest(text) && e.innerText.trim(),
      )
    : [];
  return found.length ? found : [body(answer)];
}
/** The words of an answer, without the page's buttons under it. */
function answerText(answer: HTMLElement) {
  if (site.strict) return body(answer).innerText;
  return pieces(answer).map(withoutButtons).join("\n\n").trim();
}
function withoutButtons(e: HTMLElement) {
  return [...e.querySelectorAll<HTMLElement>(BUTTON_ROWS)]
    .reverse()
    .reduce((text, row) => {
      const words = row.innerText.trim(),
        at = words ? text.lastIndexOf(words) : -1;
      return at < 0 ? text : text.slice(0, at) + text.slice(at + words.length);
    }, e.innerText)
    .trim();
}
/** An answer that has stopped growing, for sites without a sign that it is done. */
function isStill(answer: HTMLElement) {
  const length = answer.textContent?.length ?? 0;
  const before = settled.get(answer);
  if (before?.length === length) return Date.now() - before.since > FINISHED_MS;
  settled.set(answer, { length, since: Date.now() });
  return false;
}
const LOOK = [
  ..."fontFamily fontSize fontWeight lineHeight letterSpacing textAlign color".split(
    " ",
  ),
  ..."padding backgroundColor borderRadius".split(" "),
] as "color"[];
/** Our copy of a message sits in a shadow root, so it needs the page's look given to it. */
function wear(copy: HTMLElement, e: HTMLElement) {
  const page = getComputedStyle(e);
  for (const name of LOOK)
    if (copy.style[name] !== page[name]) copy.style[name] = page[name];
}
function restore(e: HTMLElement) {
  const item = chips.get(e);
  if (!item) return;
  dropRoom(item.node);
  item.node.remove();
  e.style.display = item.display;
  tucked.delete(e);
  chips.delete(e);
}
export function clear() {
  for (const e of chips.keys()) restore(e);
  for (const bar of bars.values()) bar.node.remove();
  bars.clear();
}
function collapse(turn: HTMLElement, e = body(turn)) {
  if (chips.has(e)) return;
  const original = e.textContent || "";
  if (!site.strict && !noted(original)) return; // most messages carry no note
  const shown = site.strict ? original : shownText(e),
    l = site.strict ? detect(original) : detect(shown);
  // Keep page-owned text intact. Only collapse a plain, separate text container.
  if (
    !l ||
    (site.strict
      ? turn === e || e.children.length
      : !e.parentElement || e.querySelector(PARTS)) ||
    turn.querySelector(q.edit)
  )
    return;
  const { root, node } = host();
  const description = el("details"),
    summary = el("summary");
  paintTone(description, toneOf(l));
  summary.append(
    miniFuzz(),
    l === "Off" ? "Honest mode off" : "Honest mode on · " + l,
  );
  description.append(summary, document.createTextNode(suffix(l).trim()));
  const text = el("div", clean(shown), "original");
  wear(text, e);
  root.append(text, description);
  e.after(node);
  play(
    summary,
    [
      { transform: "scale(.5) rotate(-8deg)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 380, easing: SPRING },
  );
  chips.set(e, { node, text, original, display: e.style.display });
  const around = boxesAround(e);
  e.style.display = "none";
  tucked.add(e);
  // Hidden, the message gives its own rules back instead of measured sizes.
  const { marginLeft, maxWidth, alignSelf } = getComputedStyle(e);
  Object.assign(node.style, {
    display: "block",
    width: "fit-content",
    marginLeft,
    maxWidth,
    alignSelf,
  });
  keepRoom(node, around);
}
/** Places that repeat a message without being it: lists of chats, titles, drafts. */
const NOT_A_MESSAGE =
  "nav,aside,header,h1,h2,h3,a,button,script,style,textarea,[contenteditable],[role=navigation],[data-bhm]";
const LOOSE_GAP_MS = 500;
let looseAt = -LOOSE_GAP_MS;
/** Sent messages that carry our note on a page whose messages we do not know. */
function loose() {
  if (site.strict || performance.now() - looseAt < LOOSE_GAP_MS) return [];
  looseAt = performance.now();
  const found = document.evaluate(
    `.//text()[contains(., "${MARK}")]`,
    document.body,
    null,
    XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,
  );
  return Array.from(
    { length: found.snapshotLength },
    (_, i) => found.snapshotItem(i)?.parentElement,
  ).filter(
    (e): e is HTMLElement =>
      !!e?.getClientRects().length &&
      !e.closest(`${NOT_A_MESSAGE},${q.user},${q.assistant}`) &&
      getComputedStyle(e).whiteSpace !== "nowrap",
  );
}
const MOST_PIECES = 40;
/** Where the words of an answer start. Pages pad them in all sorts of ways. */
function wordsLeft(answer: HTMLElement) {
  const walker = document.createTreeWalker(body(answer), NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let left = Infinity;
  for (let i = 0; i < MOST_PIECES && walker.nextNode(); i += 1) {
    if (!walker.currentNode.textContent?.trim()) continue;
    range.selectNodeContents(walker.currentNode);
    const { width, left: start } = range.getBoundingClientRect();
    if (width > 1) left = Math.min(left, start);
  }
  return left;
}
/** Line the buttons up with the words of the answer, not with the edge of the page. */
function lineUp(answer: HTMLElement, node: HTMLElement) {
  node.style.marginLeft = "0px";
  const gap = wordsLeft(answer) - node.getBoundingClientRect().left;
  if (gap > 4 && gap < innerWidth / 2) node.style.marginLeft = Math.round(gap) + "px";
}
let worn = "";
/** Dress the copies again when the page's theme or size has changed. */
function redress(isDark: boolean) {
  const now = isDark + " " + innerWidth;
  if (now === worn) return;
  worn = now;
  for (const [e, { text }] of chips) wear(text, e);
  for (const [a, { node }] of bars) lineUp(a, node);
}
type Notice = (s: string, draft?: string) => void;
export function decorate(level: Level, notice: Notice) {
  for (const [e, c] of chips)
    if (
      !e.isConnected ||
      !c.node.isConnected ||
      e.textContent !== c.original ||
      e.closest(q.user)?.querySelector(q.edit)
    )
      restore(e);
  for (const turn of turns("user")) collapse(turn);
  for (const e of loose()) collapse(e, e);
  // Without a message box there is nothing to press these buttons for.
  const answers = site.strict || editor() ? turns("assistant") : [],
    present = new Set(answers),
    isDark = dark(),
    busy = streaming();
  for (const [a, bar] of bars) {
    if (
      !present.has(a) ||
      !bar.node.isConnected ||
      (busy && a === answers.at(-1)) ||
      a.matches(q.busy) ||
      a.querySelector(q.busy)
    ) {
      bar.node.remove();
      bars.delete(a);
    }
  }
  answers.forEach((a, i) => {
    if (
      bars.has(a) ||
      (busy && i === answers.length - 1) ||
      a.matches(q.busy) ||
      a.querySelector(q.busy) ||
      !body(a).textContent?.trim()
    )
      return;
    const container = a.closest(q.turn) ?? a;
    if (!site.strict && !isStill(a)) return;
    if (
      site.strict &&
      i === answers.length - 1 &&
      !container.querySelector(q.copy) &&
      !container.matches(q.finished)
    )
      return;
    const bar = host(),
      row = el("div", "", "row");
    paintTone(row, toneOf(level));
    const real = button("Be real", () => {
      const list = turns("assistant"),
        index = list.indexOf(a);
      if (index < 0) return;
      event("be_real_clicked", level);
      void ask(follow(index, list.length), notice).catch(() =>
        notice("Check your draft before continuing."),
      );
    }, "slab");
    real.prepend(miniFuzz());
    real.setAttribute("aria-label", "Be real about answer " + (i + 1));
    const selectedText = () => {
      const sel = getSelection();
      return sel?.anchorNode &&
        sel.focusNode &&
        a.contains(sel.anchorNode) &&
        a.contains(sel.focusNode)
        ? sel.toString()
        : "";
    };
    let picked = "";
    const card = button(
      "Share",
      () => {
        share(picked || selectedText() || answerText(a), level, card, editor);
        picked = "";
      },
      level === "Roast Me" ? "slab hot" : "slab",
    );
    card.setAttribute("aria-label", "Share answer " + (i + 1));
    card.onpointerdown = () => {
      picked = selectedText();
    };
    card.onpointercancel = () => {
      picked = "";
    };
    card.onkeydown = () => {
      picked = "";
    };
    row.append(real, card);
    bar.root.append(row);
    container.append(bar.node);
    lineUp(a, bar.node);
    [real, card].forEach((block, i) =>
      play(
        block,
        [
          { transform: "translateY(12px) scale(.8)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 380, delay: i * 70, easing: SPRING },
      ),
    );
    bars.set(a, bar);
  });
  redress(isDark);
  for (const { node } of [...bars.values(), ...chips.values()])
    node.toggleAttribute("data-dark", isDark);
}
export function resetBars() {
  for (const b of bars.values()) b.node.remove();
  bars.clear();
}
