import { prefs, choose, consent } from "../shared";
import { type Level } from "../core";
import { BIG_MS, after, play } from "../ui/motion";
import { followChoice } from "../ui/slab";
import { createStage } from "../ui/stage";
import { toneOf } from "../ui/tones";
import { look, type Tab } from "./tab";

const get = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const radios = [
  ...document.querySelectorAll<HTMLInputElement>("[name=level]"),
];
const analytics = get<HTMLInputElement>("analytics"),
  enabled = get<HTMLInputElement>("enabled"),
  alertBox = get("alert"),
  sheet = get<HTMLDialogElement>("sheet");
const store =
  "https://chromewebstore.google.com/detail/" + chrome.runtime.id + "/";
get<HTMLAnchorElement>("feedback").href = store + "support";
get<HTMLAnchorElement>("review").href = store + "reviews";

const stage = createStage(document.body);
const chosen = () => radios.find((radio) => radio.checked)?.parentElement;
const place = followChoice(
  document.querySelector<HTMLElement>(".switch")!,
  chosen,
);
let last: Level = "Honest",
  pressed: Element | undefined;

async function update() {
  const state = await prefs();
  enabled.checked = state.level !== "Off";
  analytics.checked = state.analytics;
  last = state.last;
  get("current").textContent = state.level;
  get("review").hidden = state.uses < 10;
  radios.forEach((radio) => (radio.checked = radio.value === state.level));
  place();
  stage.show(toneOf(state.level), pressed);
}
function fail() {
  alertBox.hidden = false;
  alertBox.textContent = "Could not save settings.";
}
async function change(value: Level, from: Element) {
  pressed = from;
  if (!(await choose(value))) {
    fail();
    void update().catch(fail);
  }
}
radios.forEach((radio) => {
  radio.onchange = () => {
    place();
    void change(radio.value as Level, radio.parentElement!);
  };
});
enabled.onchange = () =>
  change(enabled.checked ? last : "Off", enabled.parentElement!);
analytics.onchange = () => consent(analytics);

// Settings rise from the bottom edge and sink back into it.
get("more").onclick = () => {
  sheet.showModal();
  play(
    sheet,
    [{ transform: "translateY(100%)" }, { transform: "none" }],
    { duration: BIG_MS },
  );
};
function lower() {
  if (!sheet.open) return;
  after(
    play(
      sheet,
      [{ transform: "none" }, { transform: "translateY(100%)" }],
      { duration: 240, fill: "both" },
    ),
    () => {
      sheet.close();
      for (const move of sheet.getAnimations()) move.cancel();
    },
  );
}
get("done").onclick = lower;
sheet.oncancel = (e) => {
  e.preventDefault();
  lower();
};
sheet.onclick = (e) => {
  if (e.target === sheet) lower();
};

async function start() {
  await document.fonts.load("100px Lilita").catch(() => []);
  await update();
}
chrome.storage.onChanged.addListener(() => void update().catch(fail));
void start().catch(fail);

const dot = (host: string) => host.replace(/^www\./u, "");
/** Say what the tab in front can do, and offer to add it when it is new. */
function showTab(tab: Tab) {
  get("go").hidden = tab.kind === "ready" || tab.kind === "new";
  get("ready").hidden = tab.kind !== "ready";
  get("add").hidden = tab.kind !== "new";
  alertBox.hidden = tab.kind !== "lost";
  if (tab.kind === "ready") {
    get("ready").textContent =
      tab.name === "This site" ? "Ready on this site" : "Ready in " + tab.name;
    get("forget").hidden = !tab.origin;
    get("forget").onclick = async () => {
      if (await chrome.permissions.remove({ origins: [tab.origin!] })) lower();
    };
  }
  if (tab.kind === "lost")
    alertBox.textContent = "Can't find the message box here yet.";
  if (tab.kind === "new") {
    get("add").textContent = "Use on " + dot(tab.host);
    get("add").onclick = async () => {
      if (!(await chrome.permissions.request({ origins: [tab.origin] }))) return;
      showTab({ kind: "ready", name: "This site", origin: tab.origin });
    };
  }
}
void look()
  .then(showTab)
  .catch(() => {});
