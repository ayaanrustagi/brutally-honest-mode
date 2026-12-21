import { graphemes, limit, type Level } from "../core";
import { event } from "../shared";
import { cardArt, type Art } from "./art";
import { paint } from "./card-paint";
import { button, el, host } from "./elements";
import { miniFuzz } from "./mini";
import { BIG_MS, SMALL_MS, SPRING, after, play } from "./motion";
import { followChoice } from "./slab";
import { paintTone, toneOf, type Tone } from "./tones";

const STYLES: [Tone, string][] = [
  ["honest", "Mint"],
  ["brutal", "Gold"],
  ["roast", "Pink"],
];
const SIZES = { Story: "1080x1920", Square: "1080x1080" } as const;
type Size = keyof typeof SIZES;

const png = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((done, fail) =>
    canvas.toBlob((blob) =>
      blob ? done(blob) : fail(Error("The picture came out empty.")),
    ),
  );
const press = (choices: HTMLButtonElement[], chosen: HTMLButtonElement) =>
  choices.forEach((choice) =>
    choice.setAttribute("aria-pressed", String(choice === chosen)),
  );

/** The whole window grows out of the button that opened it, and goes back into it. */
function fromButton(dialog: HTMLElement, opener: Element) {
  const [box, start] = [dialog, opener].map((e) => e.getBoundingClientRect());
  const dx = start.x + start.width / 2 - box.x - box.width / 2;
  const dy = start.y + start.height / 2 - box.y - box.height / 2;
  return {
    transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(-9deg)`,
    opacity: 0.3,
  };
}

export function share(
  source: string,
  level: Level,
  opener: Element,
  elsewhere: () => HTMLElement | undefined,
) {
  const { root, node } = host();
  const dialog = el("dialog"),
    maker = el("div", "", "maker"),
    show = el("div", "", "show"),
    tools = el("div", "", "tools"),
    canvas = el("canvas"),
    input = el("textarea"),
    count = el("small"),
    status = el("output");
  const card = {
    tone: level === "Off" ? ("honest" as Tone) : toneOf(level),
    size: "Story" as Size,
    art: undefined as Art | undefined,
    counted: "", // the last version that was exported, so it is counted once
  };

  const draw = () => {
    try {
      paint(canvas, input.value, card.tone, card.size === "Story", card.art);
      return true;
    } catch {
      status.textContent = "Could not draw the card.";
      return false;
    }
  };
  const redraw = (isNew = false) => {
    paintTone(maker, card.tone);
    draw();
    if (isNew)
      play(
        canvas,
        [
          { transform: "translateY(26px) rotate(7deg) scale(.86)", opacity: 0.4 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 420, easing: SPRING },
      );
  };
  /** The finished picture. Each version of a card is counted one time. */
  async function finish() {
    if (!draw()) return undefined;
    const version = [card.tone, card.size, input.value].join("|");
    const size = SIZES[card.size];
    const picture = await png(canvas);
    if (card.counted !== version) {
      card.counted = version;
      event("roast_card_created", level, size);
    }
    return { picture, size };
  }

  const sizes = el("div", "", "group");
  sizes.setAttribute("role", "group");
  sizes.setAttribute("aria-label", "Image size");
  const sizeButtons = (Object.keys(SIZES) as Size[]).map((size) => {
    const choice = button(size, () => {
      card.size = size;
      press(sizeButtons, choice);
      place();
      redraw(true);
    });
    return choice;
  });
  sizes.append(el("span", "", "mark"), ...sizeButtons);

  const swatches = el("div", "", "swatches");
  swatches.setAttribute("role", "group");
  swatches.setAttribute("aria-label", "Card style");
  const styles = STYLES.map(([tone, name]) => {
    const choice = button("", () => {
      card.tone = tone;
      press(styles, choice);
      redraw(true);
    });
    paintTone(choice, tone);
    choice.append(miniFuzz());
    choice.setAttribute("aria-label", name);
    choice.setAttribute("aria-pressed", String(tone === card.tone));
    return choice;
  });
  swatches.append(...styles);

  const download = button(
    "Download",
    async () => {
      try {
        const made = await finish();
        if (!made) return;
        const link = el("a");
        link.href = URL.createObjectURL(made.picture);
        link.download = "honest-" + made.size + ".png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        event("roast_card_downloaded", level, made.size);
        status.textContent = "Saved to your downloads.";
      } catch {
        status.textContent = "Image unavailable. Try again.";
      }
    },
    "slab hot",
  );
  const copy = button(
    "Copy",
    async () => {
      try {
        const made = await finish();
        if (!made) return;
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": made.picture }),
        ]);
        status.textContent = "Copied image.";
      } catch {
        status.textContent = "Clipboard unavailable. Use Download.";
      }
    },
    "slab",
  );

  const type = () => {
    input.value = limit(input.value);
    count.textContent = graphemes(input.value).length + " / 280";
    download.disabled = copy.disabled = !input.value.trim();
    status.textContent = "";
    draw();
  };
  input.value = limit(source.trim());
  input.setAttribute("aria-label", "Edit the excerpt");
  input.oninput = type;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Card preview");
  dialog.setAttribute("aria-label", "Make a share card");

  const close = () =>
    after(
      play(dialog, [{ transform: "none", opacity: 1 }, fromButton(dialog, opener)], {
        duration: SMALL_MS,
        easing: "ease-in",
        fill: "both",
      }),
      () => dialog.close(),
    );
  const head = el("div", "", "spread"),
    note = el("div", "", "spread"),
    actions = el("div", "", "finish");
  head.append(el("h2", "Make a card"), button("Close", close, "slab"));
  note.append(status, count);
  actions.append(copy, download);
  show.append(canvas);
  tools.append(
    head,
    el("p", "Edit your excerpt. Remove private details before sharing."),
    input,
    note,
    sizes,
    swatches,
    actions,
  );
  maker.append(show, tools);
  dialog.append(maker);
  dialog.onclose = () => {
    node.remove();
    if (!opener.isConnected) elsewhere()?.focus();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) close();
  };
  root.append(dialog);
  document.body.append(node);

  press(sizeButtons, sizeButtons[0]);
  type();
  redraw();
  dialog.showModal();
  const place = followChoice(sizes, () =>
    sizeButtons.find((choice) => choice.textContent === card.size),
  );
  input.focus();
  play(dialog, [fromButton(dialog, opener), { transform: "none", opacity: 1 }], {
    duration: BIG_MS,
  });
  play(
    canvas,
    [
      { transform: "translateY(70px) rotate(-16deg) scale(.7)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 520, delay: 190, easing: SPRING },
  );
  // The drawn Fuzz shows until the furry one arrives, and stays if it cannot.
  void cardArt()
    .then((art) => {
      card.art = art;
      draw();
    })
    .catch(() => {});
}
