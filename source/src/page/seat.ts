const TRIES = 7;
const ABOVE_PX = 46;
const CARD = { taller: 170, wider: 320, corner: 8 };
type Seat = { card: HTMLElement; spot: HTMLElement | "floating" };
const seats = new WeakMap<HTMLElement, Seat>();

/** Does this look like the rounded card that a message box sits in? */
function isCard(e: HTMLElement) {
  const { borderTopLeftRadius, borderTopWidth, boxShadow, backgroundColor } =
    getComputedStyle(e);
  return (
    parseFloat(borderTopLeftRadius) >= CARD.corner &&
    (parseFloat(borderTopWidth) > 0 ||
      boxShadow !== "none" ||
      !/^(transparent|rgba\(.*, 0\))$/u.test(backgroundColor))
  );
}
/** The outermost card around the editor that is still only the message box. */
function cardAround(editor: HTMLElement) {
  const { width, height } = editor.getBoundingClientRect();
  let card: HTMLElement | undefined,
    last = editor;
  for (let e = editor.parentElement; e && e !== document.body; e = e.parentElement) {
    const box = e.getBoundingClientRect();
    if (box.height > height + CARD.taller || box.width > width + CARD.wider)
      break;
    last = e;
    if (isCard(e)) card = e;
  }
  return card ?? last;
}

/** Is the picker above the card, in view, and has the card kept its size? */
function sitsWell(pill: HTMLElement, card: HTMLElement, width: number) {
  const mine = pill.getBoundingClientRect(),
    theirs = card.getBoundingClientRect();
  const top = document.elementFromPoint(
    mine.left + Math.min(40, mine.width / 2),
    mine.top + mine.height / 2,
  );
  return (
    mine.height > 20 &&
    mine.width > 90 &&
    mine.bottom <= theirs.top + 14 &&
    theirs.top - mine.bottom < 90 &&
    Math.abs(theirs.width - width) < 4 &&
    (!top || pill.contains(top) || !pill.isConnected)
  );
}
const LOOSE = ["position", "left", "top", "z-index"];
const settle = (pill: HTMLElement) =>
  LOOSE.forEach((name) => pill.style.removeProperty(name));

function float(pill: HTMLElement, card: HTMLElement) {
  const { left, top } = card.getBoundingClientRect();
  if (pill.parentNode !== document.body) document.body.append(pill);
  const place = { left: left + "px", top: Math.max(4, top - ABOVE_PX) + "px" };
  Object.assign(pill.style, { position: "fixed", zIndex: "2147483000" }, place);
}
/** Line the picker up with the left edge of the card. */
function align(pill: HTMLElement, card: HTMLElement) {
  const gap =
    card.getBoundingClientRect().left - pill.getBoundingClientRect().left;
  const left = Math.max(0, Math.round(gap)) + "px";
  if (pill.style.getPropertyValue("--left") !== left)
    pill.style.setProperty("--left", left);
}

/**
 * Put the picker right above the message box. Every site lays its box out in
 * its own way, so this tries the closest spot first and moves outward until
 * the picker sits there without pushing anything. If none works, it floats.
 */
export function seat(pill: HTMLElement, editor: HTMLElement) {
  const known = seats.get(editor);
  if (known?.card.isConnected && known.card.contains(editor)) {
    const { card, spot } = known;
    if (spot === "floating") return float(pill, card);
    if (spot.isConnected) {
      if (pill.nextSibling !== spot) {
        settle(pill);
        spot.before(pill);
      }
      return align(pill, card);
    }
  }
  settle(pill);
  pill.remove();
  const card = cardAround(editor);
  const { width } = card.getBoundingClientRect();
  if (!width) return;
  let spot: HTMLElement | null = card;
  for (let i = 0; i < TRIES && spot?.parentElement; i += 1) {
    if (spot === document.body) break;
    spot.before(pill);
    if (sitsWell(pill, card, width)) {
      seats.set(editor, { card, spot });
      return align(pill, card);
    }
    spot = spot.parentElement;
  }
  seats.set(editor, { card, spot: "floating" });
  float(pill, card);
}
