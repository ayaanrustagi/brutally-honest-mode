import type { Art } from "./art";
import { BODY_PATH } from "./mini";
import type { Tone } from "./tones";

type Pen = CanvasRenderingContext2D;
type Corner = [x: number, y: number];

const EYE = { width: 0.25, height: 0.34, y: 0.49, left: 0.367, right: 0.633 };
const LEAN = { off: -8, honest: -8, brutal: 3, roast: -13 };
/** Where the lids cut each eye: the height at its left edge and at its right edge. */
const LIDS: Record<Tone, [Corner, Corner]> = {
  off: [[0, 0], [0, 0]],
  honest: [[0, 0], [0, 0]],
  brutal: [[0.07, 0.35], [0.35, 0.07]],
  roast: [[0.1, 0.1], [0.35, 0.07]],
};

function oval(pen: Pen, x: number, y: number, rx: number, ry: number) {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

/** One eye, drawn in a box one unit wide and one unit tall. */
function eye(pen: Pen, isLeft: boolean, [left, right]: Corner) {
  pen.beginPath();
  pen.moveTo(-0.1, left);
  pen.lineTo(1.1, right);
  pen.lineTo(1.1, 1.2);
  pen.lineTo(-0.1, 1.2);
  pen.clip();
  const white = pen.createRadialGradient(0.41, 0.34, 0, 0.41, 0.34, 0.86);
  white.addColorStop(0.1, "#fff");
  white.addColorStop(0.45, "#fffdf1");
  white.addColorStop(0.75, "#e0d6c7");
  white.addColorStop(1, "#7b645b");
  pen.fillStyle = white;
  oval(pen, 0.5, 0.5, 0.5, 0.5);
  pen.fill();
  const x = isLeft ? 0.57 : 0.43;
  pen.fillStyle = "#0b0a0c";
  oval(pen, x, 0.52, 0.29, 0.31);
  pen.fill();
  pen.fillStyle = "#fff";
  oval(pen, x - 0.11, 0.37, 0.07, 0.055);
  pen.fill();
}

/** Fuzz, `size` wide, with the same eyes and moods as the extension's own pages. */
export function drawFuzz(
  pen: Pen,
  tone: Tone,
  x: number,
  y: number,
  size: number,
  art?: Art,
) {
  pen.save();
  pen.translate(x, y);
  pen.rotate((LEAN[tone] * Math.PI) / 180);
  pen.scale(size, size);
  pen.translate(-0.5, -0.5);
  if (art) pen.drawImage(art.fuzz, 0, 0, 1, 1);
  else {
    pen.save();
    pen.scale(1 / 124, 1 / 124);
    pen.fillStyle = "#1b1816";
    pen.fill(new Path2D(BODY_PATH));
    pen.restore();
  }
  for (const isLeft of [true, false]) {
    const lift = tone === "roast" && isLeft ? 0.03 : 0;
    pen.save();
    pen.translate(
      (isLeft ? EYE.left : EYE.right) - EYE.width / 2,
      EYE.y - EYE.height / 2 - lift,
    );
    pen.scale(EYE.width, EYE.height);
    eye(pen, isLeft, LIDS[tone][isLeft ? 0 : 1]);
    pen.restore();
  }
  if (tone === "roast") {
    pen.fillStyle = "#fff7e2";
    pen.translate(0.54, 0.69);
    pen.rotate(-0.16);
    pen.beginPath();
    pen.ellipse(0, 0, 0.08, 0.07, 0, 0, Math.PI);
    pen.fill();
  }
  pen.restore();
}
