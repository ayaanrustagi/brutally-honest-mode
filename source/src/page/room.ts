/**
 * Claude measures the words of a sent message in code and fixes the bubble to
 * that width. Once we tuck the words away it measures nothing, and our copy of
 * the message is squeezed into a sliver. So when a page narrows a bubble after
 * we tucked its words, the bubble goes back to the width its own styles allow.
 */
const ROOM = "data-bhm-room";
const WIDEST = "--bhm-room";
const CLIMB = 4;
const SPARE_LETTERS = 40;
const PIXELS = /^[\d.]+px$/u;

type Around = { box: HTMLElement; before: string };
const watched = new Map<Element, Around[]>();
let rule: CSSStyleSheet | undefined;

/** A rule outranks the width the page keeps writing, so the two never take turns. */
function applyRule() {
  if (!rule) {
    rule = new CSSStyleSheet();
    rule.replaceSync(`[${ROOM}]{max-width:var(${WIDEST})!important}`);
  }
  if (!document.adoptedStyleSheets.includes(rule))
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, rule];
}
/**
 * A width written in pixels is a measurement when the page's styles already set
 * a limit of their own, or when it got smaller after the words were tucked away.
 */
function isNarrowed({ box, before }: Around, widest: string) {
  const now = box.style.maxWidth;
  if (!PIXELS.test(now)) return false;
  if (widest !== "none") return true;
  return !PIXELS.test(before) || parseFloat(now) < parseFloat(before);
}
/** The widest the page's own styles let this box be. */
function ownWidest(box: HTMLElement) {
  const written = box.style.maxWidth;
  box.style.maxWidth = "";
  const { maxWidth } = getComputedStyle(box);
  box.style.maxWidth = written;
  return maxWidth;
}
function giveRoom(node: Element) {
  for (const around of watched.get(node) ?? []) {
    const { box } = around;
    if (box.hasAttribute(ROOM)) continue;
    const widest = ownWidest(box);
    if (!isNarrowed(around, widest)) continue;
    box.style.setProperty(WIDEST, widest);
    box.setAttribute(ROOM, "");
    applyRule();
  }
}
const sizes = new ResizeObserver((entries) => {
  for (const { target } of entries) giveRoom(target);
});

/**
 * The boxes that hold this message and nothing else, apart from a short button
 * such as "Show more", as they are before its words are tucked away.
 */
export function boxesAround(e: HTMLElement): Around[] {
  const found: Around[] = [];
  const most = (e.textContent ?? "").length + SPARE_LETTERS;
  for (
    let box = e.parentElement;
    box &&
    box !== document.body &&
    found.length < CLIMB &&
    (box.textContent ?? "").length <= most;
    box = box.parentElement
  )
    found.push({ box, before: box.style.maxWidth });
  return found;
}
export function keepRoom(node: HTMLElement, around: Around[]) {
  watched.set(node, around);
  sizes.observe(node);
}
export function dropRoom(node: HTMLElement) {
  for (const { box } of watched.get(node) ?? []) {
    box.removeAttribute(ROOM);
    box.style.removeProperty(WIDEST);
  }
  watched.delete(node);
  sizes.unobserve(node);
}
