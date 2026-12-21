import { levels, type Level } from "../core";
import { button, el, host } from "./elements";
import { miniFuzz } from "./mini";
import { play } from "./motion";
import { paintTone, toneOf } from "./tones";

const FOLD_AFTER_MS = 650; // long enough to see the slab arrive

/** The level picker above the message box. One press unfolds it, one press chooses. */
export function createPicker(onChoose: (level: Level) => void) {
  const { node, root } = host();
  const row = el("div", "", "row pill"),
    pick = el("div", "", "pick"),
    folds = el("div", "", "folds"),
    choices = el("div", "", "choices"),
    mark = el("span", "", "mark"),
    status = el("output"),
    name = el("span");
  let current: Level = "Honest",
    folding = 0;

  const who = button("", () => open(!pick.hasAttribute("data-open")), "who");
  const face = miniFuzz();
  who.append(face, name);
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", "Feedback level");
  choices.append(
    mark,
    ...levels.map((level) => {
      const choice = button(level, () => {
        onChoose(level);
        clearTimeout(folding);
        folding = window.setTimeout(() => open(false), FOLD_AFTER_MS);
      });
      choice.dataset.level = level;
      return choice;
    }),
  );
  folds.append(choices);
  pick.append(who, folds);
  row.append(pick, status);
  root.append(row);
  const buttons = [...choices.querySelectorAll<HTMLButtonElement>("button")];

  function open(isOpen: boolean) {
    clearTimeout(folding);
    if (!isOpen && folds.contains(root.activeElement)) who.focus();
    pick.toggleAttribute("data-open", isOpen);
    who.setAttribute("aria-expanded", String(isOpen));
  }
  function hop() {
    play(
      face,
      [
        { transform: "none" },
        { transform: "scale(1.15, .8)", offset: 0.2 },
        { transform: "translateY(-9px) rotate(-8deg) scale(.95, 1.08)", offset: 0.5 },
        { transform: "scale(1.1, .86)", offset: 0.78 },
        { transform: "none" },
      ],
      { duration: 460, easing: "ease-out" },
    );
  }
  function set(level: Level) {
    const isNew = level !== current;
    current = level;
    paintTone(pick, toneOf(level));
    name.textContent = level === "Off" ? "Mode off" : level;
    who.dataset.level = level;
    who.setAttribute("aria-label", "Feedback level: " + name.textContent);
    for (const choice of buttons)
      choice.setAttribute("aria-pressed", String(choice.dataset.level === level));
    place();
    if (isNew) hop();
  }
  function place() {
    const chosen = buttons.find((choice) => choice.dataset.level === current)!;
    mark.style.setProperty("--mark-x", chosen.offsetLeft + 2 + "px");
    mark.style.setProperty("--mark-w", chosen.offsetWidth - 4 + "px");
  }
  new ResizeObserver(place).observe(pick);
  // Pressing the picker must not take the cursor out of the message box.
  pick.addEventListener("mousedown", (e) => e.preventDefault());
  root.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key === "Escape") open(false);
  });
  document.addEventListener("pointerdown", (e) => {
    if (!e.composedPath().includes(node)) open(false);
  });
  open(false);
  set(current);
  return {
    node,
    set,
    hop,
    say: (text: string) => {
      status.textContent = text;
    },
  };
}
