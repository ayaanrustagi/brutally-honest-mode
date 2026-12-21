/**
 * The motion rules, taken from Depot: one curve for anything that travels,
 * one spring for anything alive, and short gaps between arrivals.
 */
export const CURVE = "cubic-bezier(0.21, 0.06, 0.15, 0.99)";
export const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
export const BIG_MS = 450;
export const SMALL_MS = 280;
export const STAGGER_MS = 34;

export const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Play frames on the shared curve. Returns nothing when less motion is asked for. */
export function play(
  element: Element,
  frames: Keyframe[],
  options: KeyframeAnimationOptions = {},
) {
  if (still()) return undefined;
  return element.animate(frames, {
    duration: SMALL_MS,
    easing: CURVE,
    fill: "backwards",
    ...options,
  });
}

/** Run a callback when a move ends, whether it finished or was cut short. */
export function after(move: Animation | undefined, done: () => void) {
  if (!move) {
    done();
    return;
  }
  move.onfinish = move.oncancel = done;
}

/** A clip-path that shows only `box`, measured inside `frame`. */
export function windowOver(box: DOMRect, frame: DOMRect, corner: number) {
  const sides = [
    box.top - frame.top,
    frame.right - box.right,
    frame.bottom - box.bottom,
    box.left - frame.left,
  ].map((side) => side + "px");
  return "inset(" + sides.join(" ") + " round " + corner + "px)";
}
/** Past the edges, so the corners stay round until they have left the frame. */
export const WIDE_OPEN = "inset(-40px -40px -40px -40px round 48px)";
