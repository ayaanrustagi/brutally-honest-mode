import { type Level } from "../core";

export type Tone = "off" | "honest" | "brutal" | "roast";

export const toneOf = (level: Level) =>
  level.split(" ")[0].toLowerCase() as Tone;

/** Every level is a room with its own colours, one big word and one plain line. */
export const tones: Record<
  Tone,
  {
    base: string;
    deep: string;
    type: string;
    shade: string;
    word: string;
    line: string;
    pokes: string[];
  }
> = {
  off: {
    base: "#5a2b45",
    deep: "#40192f",
    type: "#ffe9f1",
    shade: "#2b0d1f",
    word: "OFF",
    line: "Back to normal answers.",
    pokes: ["Zzz. Flip the switch.", "Five more minutes."],
  },
  honest: {
    base: "#8debd7",
    deep: "#62cdb8",
    type: "#004742",
    shade: "#1bae9a",
    word: "HONEST",
    line: "Fair feedback. No empty praise.",
    pokes: [
      "I said what I said.",
      "Good work still gets a yes.",
      "Poking me won't fix the essay.",
    ],
  },
  brutal: {
    base: "#ffcc49",
    deep: "#f0ad20",
    type: "#83102e",
    shade: "#f56031",
    word: "BRUTAL",
    line: "The verdict first. Then the fixes.",
    pokes: [
      "Verdict: too much poking.",
      "Cut the intro. Keep the point.",
      "Fix one thing. Then poke me.",
    ],
  },
  roast: {
    base: "#ff80a6",
    deep: "#f0588a",
    type: "#59092d",
    shade: "#e72362",
    word: "ROAST ME",
    line: "One sharp joke. One useful tip.",
    pokes: [
      "That poke had no thesis.",
      "My fur has more structure than your plan.",
      "Bold move for someone with 47 tabs open.",
    ],
  },
};

/** Give an element a room's colours as CSS variables. */
export function paintTone(element: HTMLElement, tone: Tone) {
  const { base, deep, type, shade } = tones[tone];
  element.dataset.tone = tone;
  for (const [name, value] of Object.entries({ base, deep, type, shade }))
    element.style.setProperty("--" + name, value);
}
