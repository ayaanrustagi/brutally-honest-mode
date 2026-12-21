import {
  BIG_MS,
  SMALL_MS,
  SPRING,
  STAGGER_MS,
  WIDE_OPEN,
  after,
  play,
  still,
  windowOver,
} from "./motion";
import { paintTone, tones, type Tone } from "./tones";

const HOP_MS = 620;
const LANDS_AT = 0.76; // how far through the hop the feet touch down
const SPRINKLES = 16;
const SPRINKLE_COLOURS = ["#fff8e8", "#fb4878", "#ffeb93", "#2bd7c3", "#ab164c"];
const TRIAL_PX = 100;

const make = (tag: string, cls: string, text = "") => {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
};

/** Jump, spin once in the air and land with a squash. */
function hop(body: Element, spinner: Element) {
  play(
    body,
    [
      { transform: "none", easing: "ease-out" },
      { transform: "scale(1.13, .82)", offset: 0.13, easing: "ease-out" },
      { transform: "translateY(-19%) scale(.95, 1.07)", offset: 0.45, easing: "ease-in" },
      { transform: "scale(1.16, .8)", offset: LANDS_AT, easing: "ease-out" },
      { transform: "scale(.96, 1.05)", offset: 0.9 },
      { transform: "none" },
    ],
    { duration: HOP_MS, easing: "linear" },
  );
  play(
    spinner,
    [{ rotate: "0deg" }, { rotate: "0deg", offset: 0.13 }, { rotate: "360deg", offset: LANDS_AT }, { rotate: "360deg" }],
    { duration: HOP_MS, easing: "linear" },
  );
}

/** Each level has its own way of standing once it has landed. */
function settle(tone: Tone, body: Element, word: Element) {
  const delay = HOP_MS * LANDS_AT;
  if (tone === "brutal")
    play(
      word,
      [0, 7, -5, 3, -1, 0].map((y) => ({ transform: "translateY(" + y + "px)" })),
      { duration: 300, delay, fill: "none" },
    );
  if (tone === "roast")
    play(
      body,
      [0, -7, 7, -6, 6, -3, 0].map((turn) => ({ rotate: turn + "deg" })),
      { duration: 520, delay: HOP_MS, fill: "none" },
    );
  if (tone === "honest")
    play(
      body,
      [0, 6, 0, 4, 0].map((y) => ({ translate: "0 " + y + "px" })),
      { duration: 420, delay: HOP_MS, fill: "none" },
    );
}

function sprinkle(layer: HTMLElement, delay = 0) {
  if (still()) return;
  for (let i = 0; i < SPRINKLES; i += 1) {
    const bit = make("i", "sprinkle");
    bit.style.background = SPRINKLE_COLOURS[i % SPRINKLE_COLOURS.length];
    layer.append(bit);
    const side = (i - (SPRINKLES - 1) / 2) * 24;
    const height = 70 + ((i * 37) % 60);
    const frames = Array.from({ length: 14 }, (_, k) => {
      const t = k / 13;
      return {
        transform: `translate(${side * t}px, ${height * (3.5 * t * t - 3.7 * t)}px) rotate(${i * 77 + t * 420}deg)`,
        opacity: k === 0 ? 0 : t < 0.6 ? 1 : (1 - t) / 0.4,
      };
    });
    after(
      play(bit, frames, { duration: 620 + (i % 5) * 45, delay, easing: "linear" }),
      () => bit.remove(),
    );
  }
}

export function createStage(root: HTMLElement) {
  const part = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const rooms = part(".rooms"),
    word = part(".word"),
    fuzz = part(".fuzz"),
    body = part(".fuzz__body"),
    spinner = part(".fuzz__spin"),
    face = part(".face"),
    bubble = part(".bubble"),
    pop = part(".pop-layer");
  const state = { tone: undefined as Tone | undefined, poked: 0, hush: 0 };

  /** The new room opens from the thing that was pressed until it fills the stage. */
  function openRoom(tone: Tone, from?: Element) {
    const room = make("div", "room");
    paintTone(room, tone);
    rooms.append(room);
    const clear = () => {
      while (room.isConnected && room.previousSibling)
        room.previousSibling.remove();
    };
    if (!from) {
      clear();
      return;
    }
    const box = from.getBoundingClientRect();
    after(
      play(
        room,
        [
          { clipPath: windowOver(box, rooms.getBoundingClientRect(), box.height / 2) },
          { clipPath: WIDE_OPEN },
        ],
        { duration: BIG_MS },
      ),
      clear,
    );
  }

  /** The biggest size at which the word fits its line. Set once, before it is seen. */
  function fitWord() {
    word.style.fontSize = TRIAL_PX + "px";
    const letters = [...word.children] as HTMLElement[];
    const wide = letters.reduce((sum, letter) => sum + letter.offsetWidth, 0);
    const limit = Number(word.dataset.tallest) || 120;
    const room = word.clientWidth * 0.94;
    word.style.fontSize =
      Math.floor(Math.min(limit, (room * TRIAL_PX) / Math.max(1, wide))) + "px";
  }

  function spell(text: string, before?: Tone) {
    if (!still() && word.children.length) {
      const old = word.cloneNode(true) as HTMLElement;
      old.classList.add("is-leaving");
      if (before) paintTone(old, before);
      word.after(old);
      const letters = [...old.children];
      letters.forEach((letter, i) => {
        const side = i - (letters.length - 1) / 2;
        play(
          letter,
          [
            { transform: "none", opacity: 1 },
            { transform: "scale(1.12, .74)", opacity: 1, offset: 0.25 },
            { transform: `translate(${side * 16}px, -150%) rotate(${side * 9}deg)`, opacity: 0 },
          ],
          { duration: 300, delay: i * 14, easing: "ease-in", fill: "both" },
        );
      });
      setTimeout(() => old.remove(), 300 + letters.length * 14);
    }
    word.replaceChildren(
      ...[...text].map((letter) =>
        make("span", letter === " " ? "gap" : "letter", letter.trim()),
      ),
    );
    fitWord();
    [...word.children].forEach((letter, i) =>
      play(
        letter,
        [
          { transform: `translateY(95%) rotate(${i % 2 ? 13 : -13}deg) scale(.7)`, opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 460, delay: 130 + i * STAGGER_MS, easing: SPRING },
      ),
    );
  }

  function say(text: string) {
    bubble.textContent = text;
    play(
      bubble,
      [{ transform: "scale(.5) rotate(-7deg)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: SMALL_MS + 60, delay: 90, easing: SPRING },
    );
  }

  /** Go to a level's room. Without `from` it is simply there. */
  function show(tone: Tone, from?: Element) {
    if (tone === state.tone) return;
    const before = state.tone;
    state.tone = tone;
    clearTimeout(state.hush);
    openRoom(tone, from);
    paintTone(root, tone);
    spell(tones[tone].word, before);
    say(tones[tone].line);
    if (!before) {
      play(
        body,
        [
          { transform: "translateY(75%) scale(.8, 1.1)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 520, delay: 120, easing: SPRING },
      );
      return;
    }
    if (tone === "off") return;
    hop(body, spinner);
    settle(tone, body, word);
    sprinkle(pop, HOP_MS * LANDS_AT);
  }

  fuzz.addEventListener("click", () => {
    const { pokes, line } = tones[state.tone ?? "honest"];
    say(pokes[state.poked % pokes.length]);
    state.poked += 1;
    play(
      body,
      [
        { transform: "none" },
        { transform: "scale(1.15, .8)", offset: 0.25 },
        { transform: "scale(.93, 1.09)", offset: 0.6 },
        { transform: "none" },
      ],
      { duration: 420, easing: "ease-out" },
    );
    if (state.tone !== "off") sprinkle(pop);
    clearTimeout(state.hush);
    state.hush = window.setTimeout(() => say(line), 3200);
  });

  // The eyes follow the pointer, or whatever has the keyboard's focus.
  const look = (x: number, y: number) => {
    if (still() || state.tone === "off") return;
    const box = face.getBoundingClientRect();
    const [dx, dy] = [x - box.x - box.width / 2, y - box.y - box.height / 2];
    const far = Math.max(70, Math.hypot(dx, dy));
    face.style.setProperty("--dx", (dx / far) * 20 + "%");
    face.style.setProperty("--dy", (dy / far) * 18 + "%");
  };
  addEventListener("pointermove", (e) => look(e.clientX, e.clientY));
  addEventListener("focusin", (e) => {
    const box = (e.target as Element).getBoundingClientRect();
    look(box.x + box.width / 2, box.y + box.height / 2);
  });
  addEventListener("resize", fitWord);
  void document.fonts.ready.then(fitWord);

  return { show, say };
}
