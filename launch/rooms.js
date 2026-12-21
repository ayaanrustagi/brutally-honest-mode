/* Everything below the hero: the live popup, the AI blocks and the full screen rooms. */
(() => {
  const CURVE = "cubic-bezier(.21,.06,.15,.99)";
  const SPRING = "cubic-bezier(.34,1.56,.64,1)";
  const OPEN_MS = 530;
  const PAST_EDGES = "inset(-40px round 48px)";
  const replies = {
    Honest:
      "Almost. Your main point is clear and well argued. Page two repeats page one, though, and one claim has no source. Fix both, then turn it in.",
    Brutal:
      "Verdict: not yet. The intro takes six lines to say one thing. Paragraph three has no proof. The ending just stops. Fix them in that order.",
    "Roast Me":
      "Your intro is still stretching while the essay has already gone home. Tip: start with your second paragraph.",
    Off: "Great essay! It's clear and engaging. You could maybe tighten the intro a little.",
  };
  const harder =
    "Straight answer: I would not hand this in tonight. The ending has no point. Write your last paragraph first, then cut everything that doesn't lead to it.";
  const names = [
    ["ChatGPT", "Claude", "Gemini", "Grok", "Perplexity"],
    ["Copilot", "DeepSeek", "Meta AI", "Le Chat", "Qwen"],
    ["Kimi", "Poe", "Duck.ai", "Z.ai", "AI Studio", "Yours?"],
  ].flat();

  const room = $("#demo"),
    floor = $(".room__floor"),
    popup = $(".popup"),
    reply = $("#reply"),
    chip = $(".chip");
  const move = (element, frames, options) =>
    motion.matches
      ? undefined
      : element.animate(frames, {
          duration: 280,
          easing: CURVE,
          fill: "backwards",
          ...options,
        });
  const after = (animation, done) => {
    if (!animation) return done();
    animation.onfinish = animation.oncancel = done;
  };
  /** A clip that shows only `box`, measured inside `frame`. */
  const windowOver = (box, frame, corner) =>
    `inset(${box.top - frame.top}px ${frame.right - box.right}px ${frame.bottom - box.bottom}px ${box.left - frame.left}px round ${corner}px)`;

  /* The room behind the popup opens out of the popup itself. */
  function openRoom(tone) {
    const next = document.createElement("div");
    next.dataset.tone = tone;
    floor.append(next);
    room.dataset.tone = tone;
    after(
      move(
        next,
        [
          {
            clipPath: windowOver(
              popup.getBoundingClientRect(),
              floor.getBoundingClientRect(),
              34,
            ),
          },
          { clipPath: PAST_EDGES },
        ],
        { duration: OPEN_MS },
      ),
      () => {
        while (next.isConnected && next.previousSibling)
          next.previousSibling.remove();
      },
    );
  }
  function answer(text) {
    reply.replaceChildren(
      ...text.split(" ").flatMap((word, i) => {
        const span = document.createElement("span");
        span.textContent = word;
        move(
          span,
          [
            { opacity: 0, transform: "translateY(9px)" },
            { opacity: 1, transform: "none" },
          ],
          { delay: 170 + i * 17 },
        );
        return [span, " "];
      }),
    );
  }
  function show(level) {
    const isOff = level === "Off";
    $("#level").textContent = isOff ? "Honest mode off" : "Honest mode on · " + level;
    $("#example").textContent = "[Brutally Honest Mode / " + level + "] " + modes[level];
    answer(replies[level]);
    move(
      chip,
      [
        { transform: "scale(.5) rotate(-8deg)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 380, delay: 90, easing: SPRING },
    );
  }
  let current = "Honest";
  addEventListener("level", ({ detail: { level, by } }) => {
    if (level === current) return;
    current = level;
    if (by !== popup) popup.contentWindow?.postMessage({ honestLevel: level }, "*");
    openRoom(level.split(" ")[0].toLowerCase());
    show(level);
  });
  addEventListener("message", ({ source, data }) => {
    const level = data?.honestLevel;
    if (source !== popup.contentWindow || level === current) return;
    if (levels.includes(level)) choose(levels.indexOf(level), popup);
    if (level !== "Off") return;
    current = level;
    openRoom("off");
    show(level);
  });
  popup.addEventListener("load", () => {
    if (current !== "Honest")
      popup.contentWindow.postMessage({ honestLevel: current }, "*");
  });
  $("#real").onclick = () => answer(harder);
  openRoom("honest");
  show("Honest");

  /* The AI names drop in like candy and hop when touched. */
  const blocks = names.map((name, i) => {
    const block = document.createElement("li");
    block.textContent = name;
    block.style.setProperty("--tilt", (((i * 5) % 9) - 4) * 1.3 + "deg");
    block.onpointerenter = () =>
      move(
        block,
        [
          { transform: "none" },
          { transform: "scale(1.08,.86)", offset: 0.2 },
          { transform: "translateY(-24px) rotate(5deg) scale(.96,1.08)", offset: 0.5 },
          { transform: "scale(1.06,.92)", offset: 0.82 },
          { transform: "none" },
        ],
        { duration: 520, easing: "ease-in-out" },
      );
    return block;
  });
  $(".blocks").replaceChildren(...blocks);
  const drop = () =>
    blocks.forEach((block, i) => {
      const column = (i * 7) % names.length;
      move(
        block,
        [
          {
            transform: `translateY(-460px) rotate(${i % 2 ? 40 : -40}deg)`,
            opacity: 0,
            easing: "cubic-bezier(.5,0,.9,.6)",
          },
          { transform: "scale(1.12,.78)", opacity: 1, offset: 0.55, easing: "ease-out" },
          { transform: "translateY(-26px) rotate(3deg)", offset: 0.74, easing: "ease-in" },
          { transform: "scale(1.05,.93)", offset: 0.9, easing: "ease-out" },
          { transform: "none", opacity: 1 },
        ],
        { duration: 780, delay: column * 42, easing: "linear" },
      );
    });
  new IntersectionObserver(
    ([entry], watcher) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      drop();
    },
    { threshold: 0.35 },
  ).observe($(".blocks"));

  /* A tile grows until it is the whole screen, and shrinks back into place. */
  let from;
  const inside = (sheet) => [...sheet.querySelectorAll(".sheet__inside > *")];
  function open(sheet, tile) {
    from = tile;
    const start = tile.getBoundingClientRect();
    const head = tile.querySelector(".face")?.getBoundingClientRect();
    sheet.showModal();
    move(
      sheet,
      [
        { clipPath: windowOver(start, sheet.getBoundingClientRect(), 30) },
        { clipPath: PAST_EDGES },
      ],
      { duration: OPEN_MS },
    );
    inside(sheet).forEach((part, i) =>
      move(
        part,
        [
          { opacity: 0, transform: "translateY(46px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 450, delay: 250 + i * 60 },
      ),
    );
    const fuzz = sheet.querySelector(".sheet__fuzz");
    if (fuzz && head) {
      const end = fuzz.getBoundingClientRect();
      const [x, y] = [
        head.x + head.width / 2 - end.x - end.width / 2,
        head.y + head.height / 2 - end.y - end.height / 2,
      ];
      move(
        fuzz,
        [
          { translate: `${x}px ${y}px`, scale: String(head.width / end.width) },
          { translate: "0 0", scale: "1" },
        ],
        { duration: OPEN_MS + 90 },
      );
    }
    sheet.querySelectorAll(".sheet__cards img").forEach((card, i) =>
      move(
        card,
        [
          { translate: "0 90vh", rotate: (i - 1) * 40 + "deg" },
          { translate: "0 0", rotate: "0deg" },
        ],
        { duration: 720, delay: 160 + i * 80, easing: SPRING },
      ),
    );
  }
  function close(sheet) {
    if (!sheet.open || sheet.dataset.closing) return;
    sheet.dataset.closing = "yes";
    inside(sheet).forEach((part) =>
      move(part, [{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: "both" }),
    );
    const back = windowOver(
      from.getBoundingClientRect(),
      sheet.getBoundingClientRect(),
      30,
    );
    after(
      move(sheet, [{ clipPath: PAST_EDGES }, { clipPath: back }], {
        duration: 420,
        fill: "both",
      }),
      () => {
        sheet.close();
        delete sheet.dataset.closing;
        for (const animation of sheet.getAnimations({ subtree: true }))
          if (animation.effect.getTiming().fill === "both") animation.cancel();
        from.focus({ preventScroll: true });
      },
    );
  }
  document.querySelectorAll("[data-opens]").forEach((tile) => {
    tile.onclick = () => open(document.getElementById(tile.dataset.opens), tile);
  });
  document.querySelectorAll(".sheet").forEach((sheet) => {
    sheet.oncancel = (event) => {
      event.preventDefault();
      close(sheet);
    };
    sheet.querySelector("[data-close]").onclick = () => close(sheet);
  });
})();
