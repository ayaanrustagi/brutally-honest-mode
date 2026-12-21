import { choose, consent, prefs } from "../shared";
import { suffix, type Level } from "../core";
import { after, play } from "../ui/motion";
import { followChoice } from "../ui/slab";
import { createStage } from "../ui/stage";
import { toneOf } from "../ui/tones";

const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const analytics = find<HTMLInputElement>("#analytics"),
  picked = find("#picked"),
  pass = find(".pass");
const radios = [
  ...document.querySelectorAll<HTMLInputElement>("[name=level]"),
];
const stage = createStage(document.body);
const place = followChoice(
  find(".switch"),
  () => radios.find((radio) => radio.checked)?.parentElement,
);
let pressed: HTMLElement | undefined;

/** A copy of the answer flies from where it was given to its block on the pass. */
function fly(from: HTMLElement, text: string) {
  const [start, end] = [from, picked].map((e) => e.getBoundingClientRect());
  const piece = document.createElement("span");
  piece.className = "pass__piece";
  piece.textContent = text;
  piece.setAttribute("aria-hidden", "true");
  document.body.append(piece);
  piece.style.left = end.left + scrollX + "px";
  piece.style.top = end.top + scrollY + "px";
  picked.style.opacity = "0";
  const dx = start.left - end.left,
    dy = start.top - end.top;
  after(
    play(
      piece,
      [
        { transform: `translate(${dx}px, ${dy}px) scale(.62) rotate(-4deg)`, opacity: 0.6 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 480 },
    ),
    () => {
      piece.remove();
      picked.style.opacity = "";
      play(
        pass,
        [
          { transform: "none" },
          { transform: "translateY(6px) rotate(1.5deg)", offset: 0.35 },
          { transform: "none" },
        ],
        { duration: 300 },
      );
    },
  );
}

const sync = () =>
  prefs()
    .then(({ level, analytics: allowed }) => {
      const isNew = picked.textContent !== level;
      analytics.checked = allowed;
      radios.forEach((radio) => (radio.checked = radio.value === level));
      place();
      picked.textContent = level;
      find("#prompt").textContent =
        level === "Off"
          ? "Feedback is off. No style request is added to new chats."
          : suffix(level).trim();
      if (pressed && isNew) fly(pressed, level);
      stage.show(toneOf(level), pressed);
      pressed = undefined;
    })
    .catch(() => {
      analytics.disabled = true;
    });

analytics.onchange = () => consent(analytics);
radios.forEach((radio) => {
  radio.onchange = async () => {
    pressed = radio.parentElement!;
    place();
    if (!(await choose(radio.value as Level))) void sync();
  };
});
chrome.storage.onChanged.addListener(() => void sync());
void document.fonts
  .load("100px Lilita")
  .catch(() => [])
  .then(sync);
