export const levels = ["Off", "Honest", "Brutal", "Roast Me"] as const;
export type Level = (typeof levels)[number];
export const valid = (x: unknown): x is Level => levels.includes(x as Level);
export const interval = 8;
const care =
  "Acknowledge when I am right. Never disagree for effect or invent facts or flaws. State uncertainty. No slurs or attacks on protected traits, bodies or appearance. For distress, crisis, self-harm, abuse or medical emergencies, drop this style and respond with care.";
export const prompts = {
  Honest:
    "Be direct and fair. Skip empty praise. Identify errors, missing information and weak logic. Agree only with good reason. " +
    care,
  Brutal:
    "Give a blunt verdict first. List the biggest problems in order, each with a practical fix. No cushioning. " +
    care,
  "Roast Me":
    "Make a sharp, funny roast of my idea, work or choices, never my worth. End with one useful tip. " +
    care,
  Off: "Cancel the earlier feedback style. Return to your normal style.",
};
export const MARK = "[Brutally Honest Mode / ";
export const suffix = (l: Level) =>
  " " + MARK + l + "] " + prompts[l];
export const detect = (text: string) =>
  levels.find((l) => text.trimEnd().endsWith(suffix(l)));
/** Editors and chat pages move spaces and line breaks around. This ignores them. */
export const tight = (text: string) => text.replace(/\s+/gu, "");
export const same = (a: string, b: string) => tight(a) === tight(b);
/** The last note of ours in a message that the page may have laid out its own way. */
export function noted(text: string): Level | undefined {
  const flat = tight(text);
  const [last] = levels
    .map((level) => ({ level, at: flat.lastIndexOf(tight(suffix(level))) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => b.at - a.at);
  return last?.level;
}
export function clean(text: string) {
  const l = detect(text);
  return l ? text.trimEnd().slice(0, -suffix(l).length) : text;
}
export function plan(l: Level, history: string[]) {
  for (let i = history.length - 1; i >= 0; i--) {
    const prev = detect(history[i]);
    if (prev)
      return prev !== l || (l !== "Off" && history.length - i >= interval)
        ? suffix(l)
        : "";
  }
  return l === "Off" ? "" : suffix(l);
}
export const follow = (i: number, n: number) =>
  "Please redo your " +
  (i === n - 1 ? "last" : i === 0 ? "first" : "answer number " + (i + 1)) +
  (i === n - 1 || i === 0 ? " answer" : "") +
  " without flattery. Put the biggest weaknesses first, then give practical fixes. Stay fair and kind if the topic is sensitive.";
export function transact(
  read: () => string,
  write: (s: string) => void,
  next: string,
  equal: (a: string, b: string) => boolean = (a, b) => a === b,
) {
  const before = read();
  try {
    write(next);
    if (equal(read(), next)) return true;
  } catch {
    /* Verify before restoring. */
  }
  try {
    if (!equal(read(), before)) write(before);
  } catch {
    /* Native send remains in charge. */
  }
  return false;
}
export function settings(data: Record<string, unknown>) {
  return {
    level: valid(data.level) ? data.level : ("Honest" as Level),
    last:
      valid(data.last) && data.last !== "Off" ? data.last : ("Honest" as Level),
    analytics: data.analytics === true,
    uses:
      typeof data.uses === "number" &&
      Number.isSafeInteger(data.uses) &&
      data.uses >= 0
        ? data.uses
        : 0,
  };
}
export async function save(
  store: { set: (o: Record<string, string>) => Promise<void> },
  level: Level,
  last: Level,
) {
  try {
    await store.set({ level, last: level === "Off" ? last : level });
    return true;
  } catch {
    return false;
  }
}
const events = [
  "extension_installed",
  "first_honest_message",
  "honest_message_sent",
  "level_changed",
  "be_real_clicked",
  "roast_card_created",
  "roast_card_downloaded",
  "page_unsupported",
];
export function payload(
  name: string,
  data: Record<string, unknown>,
  version: string,
) {
  if (!events.includes(name)) return null;
  return {
    name,
    params: {
      extension_version: version,
      ...(valid(data.level) ? { level: data.level } : {}),
      ...(data.size === "1080x1080" || data.size === "1080x1920"
        ? { image_size: data.size }
        : {}),
    },
  };
}
const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
export function graphemes(s: string) {
  const a: string[] = [];
  for (const { segment } of seg.segment(s)) {
    if (a.length === 280) break;
    a.push(segment);
  }
  return a;
}
export const limit = (s: string) => graphemes(s).join("");
