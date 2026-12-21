import { graphemes } from "../core";
import { PLAIN, type Art } from "./art";
import { drawFuzz } from "./card-face";
import { tones, type Tone } from "./tones";

type Pen = CanvasRenderingContext2D;
type Box = { x: number; y: number; width: number; height: number };

export const WIDTH = 1080;
export const TALL = 1920;
const CREAM = "#fff8e8";
const INK = "#3f0c26";
const RAYS = 20;
const SMALLEST_TEXT = 18;
const LINE = 1.2;
const WORDS: Record<Tone, string> = {
  off: "HONEST",
  honest: "HONEST",
  brutal: "BRUTAL",
  roast: "ROASTED",
};
/** Where things go on the tall card and on the square one. */
const TALL_PLAN = {
  word: { y: 372, size: 285 },
  bubble: { x: 70, y: 470, width: 940, height: 730 },
  fuzz: { x: 540, y: 1560, size: 720 },
  tail: 540,
  text: 104,
  name: { x: 540, y: 1850 },
};
const SQUARE_PLAN = {
  word: { y: 226, size: 206 },
  bubble: { x: 60, y: 290, width: 960, height: 440 },
  fuzz: { x: 790, y: 915, size: 410 },
  tail: 760,
  text: 88,
  name: { x: 304, y: 992 },
};

function room(pen: Pen, tone: Tone, height: number, middle: number) {
  const { base, deep } = tones[tone];
  pen.fillStyle = base;
  pen.fillRect(0, 0, WIDTH, height);
  pen.fillStyle = "#fffbe440";
  for (let i = 0; i < RAYS; i += 1) {
    const from = (i / RAYS) * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(WIDTH / 2, middle);
    pen.arc(WIDTH / 2, middle, height * 1.3, from, from + Math.PI / RAYS);
    pen.fill();
  }
  pen.fillStyle = deep + "70";
  for (let y = 24; y < height; y += 48)
    for (let x = 24; x < WIDTH; x += 48) {
      pen.beginPath();
      pen.arc(x, y, 3.2, 0, Math.PI * 2);
      pen.fill();
    }
}

/** Thick candy letters with a hard side. */
function word(pen: Pen, tone: Tone, y: number, tallest: number, art?: Art) {
  const { type, shade } = tones[tone];
  const text = WORDS[tone];
  const font = (size: number) => size + "px '" + (art?.word ?? PLAIN) + "'";
  pen.save();
  pen.textAlign = "center";
  pen.lineJoin = "round";
  pen.font = font(100);
  const size = Math.min(tallest, (900 * 100) / pen.measureText(text).width);
  pen.font = font(size);
  pen.translate(WIDTH / 2, y);
  pen.rotate(-0.044);
  pen.lineWidth = size * 0.12;
  for (const [drop, colour] of [
    [0.11, type],
    [0.085, shade],
    [0.04, type],
    [0, type],
  ] as const) {
    pen.strokeStyle = colour;
    pen.strokeText(text, 0, size * drop);
  }
  pen.fillStyle = CREAM;
  pen.fillText(text, 0, 0);
  pen.restore();
}

/** Break into lines no wider than `width`. A word longer than a line is split. */
export function wrap(
  text: string,
  width: number,
  measure: (line: string) => number,
) {
  const lines: string[] = [];
  let line = "";
  for (const part of text.trim().split(/\s+/u)) {
    const joined = line ? line + " " + part : part;
    if (measure(joined) <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const letter of graphemes(part)) {
      if (line && measure(line + letter) > width) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
  }
  return line ? [...lines, line] : lines;
}

/** The excerpt in a speech bubble, at the biggest size that fits. */
function bubble(
  pen: Pen,
  text: string,
  box: Box,
  tail: number,
  tallest: number,
  tone: Tone,
  art?: Art,
) {
  const pad = 58;
  const measure = (line: string) => pen.measureText(line).width;
  const fit = (size: number): { size: number; lines: string[] } => {
    pen.font = "800 " + size + "px '" + (art?.text ?? PLAIN) + "', system-ui";
    const lines = wrap(text, box.width - pad * 2, measure);
    const fits = lines.length * size * LINE <= box.height - pad * 2;
    return fits || size <= SMALLEST_TEXT ? { size, lines } : fit(size - 2);
  };
  const { size, lines } = fit(tallest);
  const height = Math.max(
    230,
    Math.min(box.height, lines.length * size * LINE + pad * 2),
  );
  const y = box.y + (box.height - height) * 0.62;
  const shape = (drop: number) => {
    pen.beginPath();
    pen.roundRect(box.x, y + drop, box.width, height, 58);
    // Same winding as the box, so the two shapes join instead of cutting a hole.
    pen.moveTo(tail + 48, y + drop + height - 6);
    pen.lineTo(tail + 14, y + drop + height + 52);
    pen.lineTo(tail - 44, y + drop + height - 6);
    pen.fill();
  };
  pen.fillStyle = tones[tone].type;
  shape(15);
  pen.fillStyle = CREAM;
  shape(0);
  pen.fillStyle = INK;
  const top = y + (height - lines.length * size * LINE) / 2;
  lines.forEach((line, i) =>
    pen.fillText(line, box.x + pad, top + (i + 0.79) * size * LINE),
  );
}

export function paint(
  canvas: HTMLCanvasElement,
  text: string,
  tone: Tone,
  isTall: boolean,
  art?: Art,
) {
  const plan = isTall ? TALL_PLAN : SQUARE_PLAN;
  const height = isTall ? TALL : WIDTH;
  canvas.width = WIDTH;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) throw Error("This browser cannot draw the card.");
  room(pen, tone, height, plan.fuzz.y);
  word(pen, tone, plan.word.y, plan.word.size, art);
  drawFuzz(pen, tone, plan.fuzz.x, plan.fuzz.y, plan.fuzz.size, art);
  bubble(pen, text, plan.bubble, plan.tail, plan.text, tone, art);
  pen.fillStyle = tones[tone].type;
  pen.textAlign = "center";
  pen.font = "44px '" + (art?.word ?? PLAIN) + "'";
  if (isTall) {
    const wide = pen.measureText("Brutally Honest Mode").width + 76;
    pen.beginPath();
    pen.roundRect(plan.name.x - wide / 2, plan.name.y - 56, wide, 82, 26);
    pen.fill();
    pen.fillStyle = tones[tone].base;
  }
  pen.fillText("Brutally Honest Mode", plan.name.x, plan.name.y);
}
