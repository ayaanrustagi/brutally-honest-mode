const modes = {
  Honest:
    "Be direct and fair. Skip empty praise. Identify errors, missing information and weak logic. Agree only with good reason. Acknowledge when I am right. Never disagree for effect or invent facts or flaws. State uncertainty. No slurs or attacks on protected traits, bodies or appearance. For distress, crisis, self-harm, abuse or medical emergencies, drop this style and respond with care.",
  Brutal:
    "Give a blunt verdict first. List the biggest problems in order, each with a practical fix. No cushioning. Acknowledge when I am right. Never disagree for effect or invent facts or flaws. State uncertainty. No slurs or attacks on protected traits, bodies or appearance. For distress, crisis, self-harm, abuse or medical emergencies, drop this style and respond with care.",
  "Roast Me":
    "Make a sharp, funny roast of my idea, work or choices, never my worth. End with one useful tip. Acknowledge when I am right. Never disagree for effect or invent facts or flaws. State uncertainty. No slurs or attacks on protected traits, bodies or appearance. For distress, crisis, self-harm, abuse or medical emergencies, drop this style and respond with care.",
  Off: "Cancel the earlier feedback style. Return to your normal style.",
};
const storeId = "";
if (/^[a-p]{32}$/.test(storeId)) {
  document
    .querySelectorAll(".install")
    .forEach(
      (link) =>
        (link.href = "https://chromewebstore.google.com/detail/" + storeId),
    );
  document.querySelector("#install-guide").hidden = true;
}
const $ = (s) => document.querySelector(s);
const levels = ["Honest", "Brutal", "Roast Me"];
const tones = ["honest", "brutal", "roast"];
const buttons = document.querySelectorAll("[data-index]");
const promptBox = $("#prompt"),
  notice = $("#notice"),
  face = $(".hero .face");
const motion = matchMedia("(prefers-reduced-motion:reduce)");
const SQUASH = [
  { scale: "1" },
  { scale: "1.09 .87", offset: 0.23 },
  { scale: ".94 1.08", offset: 0.55 },
  { scale: "1" },
];
/** Set the level everywhere on the page. `by` says which part was pressed. */
function choose(i, by) {
  const level = levels[i];
  document.body.dataset.tone = tones[i];
  document.body.style.setProperty("--choice", String(i));
  buttons.forEach((b) =>
    b.setAttribute("aria-pressed", String(+b.dataset.index === i)),
  );
  $("#summary").textContent = [
    "Get fair feedback on your work, without the empty praise.",
    "Get a blunt verdict and a practical fix for every weak spot.",
    "Get a joke about your idea and a useful tip to make it better.",
  ][i];
  $(".copy").dataset.tone = tones[i];
  $(".copy label").textContent = level + " prompt";
  promptBox.value = modes[level];
  notice.textContent = "";
  window.dispatchEvent(new CustomEvent("level", { detail: { level, by } }));
  if (!by || motion.matches) return;
  $("#summary").animate(
    [
      { opacity: 0.25, translate: "0 7px" },
      { opacity: 1, translate: "0 0" },
    ],
    { duration: 320 },
  );
  face.animate(SQUASH, { duration: 450, easing: "ease-out" });
}
buttons.forEach((b) => (b.onclick = () => choose(+b.dataset.index, b)));
choose(0);
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(promptBox.value);
    notice.textContent = "Copied.";
    window.dispatchEvent(new Event("prompt-copied"));
  } catch {
    promptBox.select();
    notice.textContent = "Use ⌘C or Ctrl+C.";
  }
};
$(".hero").onpointermove = (e) => {
  if (motion.matches || e.pointerType !== "mouse") return;
  const r = face.getBoundingClientRect();
  const x = e.clientX - r.x - r.width / 2,
    y = e.clientY - r.y - r.height / 2,
    d = Math.max(80, Math.hypot(x, y));
  face.style.setProperty("--dx", (x / d) * 20 + "%");
  face.style.setProperty("--dy", (y / d) * 18 + "%");
};
