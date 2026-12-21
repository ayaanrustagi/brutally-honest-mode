/** The furry picture and the lettering, asked for the first time a card is opened. */
export type Art = { fuzz: ImageBitmap; word: string; text: string };
export const PLAIN = "system-ui";

const FACES = { word: "Honest Card Word", text: "Honest Card Text" };
const unpack = (packed: string) =>
  Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0));

async function load(): Promise<Art> {
  const files = (await chrome.runtime.sendMessage({ type: "art" })) as Record<
    "fuzz" | "word" | "text",
    string
  > | null;
  if (!files) throw Error("The card art could not be read.");
  for (const key of ["word", "text"] as const) {
    const face = new FontFace(FACES[key], unpack(files[key]), {
      weight: key === "text" ? "200 800" : "400",
    });
    document.fonts.add(await face.load());
  }
  const fuzz = await createImageBitmap(
    new Blob([unpack(files.fuzz)], { type: "image/webp" }),
  );
  return { fuzz, ...FACES };
}

let art: Promise<Art> | undefined;
/** Loaded once. A failed load is forgotten, so the next card can try again. */
export function cardArt() {
  art ??= load().catch((problem) => {
    art = undefined;
    throw problem;
  });
  return art;
}
