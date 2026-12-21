import { buildSync } from "esbuild";
import { expect, test, type BrowserContext } from "@playwright/test";
import { follow, noted, suffix } from "../src/core";
import sites from "../src/sites.json" with { type: "json" };
import { launch, picker } from "./helpers";

// These pages are local stand-ins on real editor libraries, not the real sites.
const lab = buildSync({
  entryPoints: ["tests/lab/editors.jsx"],
  bundle: true,
  minify: true,
  write: false,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
}).outputFiles[0].text;

/** Nobody types and presses send in the same instant. */
const HAND_MS = 90;

async function open(ctx: BrowserContext, url: string) {
  await ctx.route(/^https?:/, (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/lab.js")
      return route.fulfill({ body: lab, contentType: "text/javascript" });
    return route.request().resourceType() === "document"
      ? route.fulfill({ path: "tests/lab/lab.html", contentType: "text/html" })
      : route.abort();
  });
  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  const box = p.locator("#mount").locator("textarea,input,[contenteditable]");
  return {
    p,
    box,
    errors,
    pick: picker(p),
    sent: () => p.evaluate(() => Reflect.get(window, "sent") as string[]),
    left: () =>
      box.evaluate((e) => (e as HTMLInputElement).value ?? e.innerText.trim()),
    say: async (text: string, press?: string) => {
      const before = await p.evaluate(() => Reflect.get(window, "sent").length);
      await box.click();
      await p.keyboard.type(text);
      await p.waitForTimeout(HAND_MS);
      if (press) await p.keyboard.press(press);
      else await p.locator("[data-lab-send]").click();
      await expect
        .poll(() => p.evaluate(() => Reflect.get(window, "sent").length))
        .toBe(before + 1);
      await expect
        .poll(() => box.evaluate((e) => (e as HTMLInputElement).value ?? e.innerText.trim()))
        .toBe("");
    },
  };
}

const others = sites.filter(({ strict }) => !strict);
const pages = others.flatMap(({ name, url }) =>
  name === "Gemini"
    ? [{ name, url }, { name: "Gemini, older editor", url: url + "?old" }]
    : [{ name, url }],
);
for (const { name, url } of pages)
  test(name + ": note, cadence, levels, chip and buttons", async () => {
    const { ctx, close } = await launch();
    try {
      const { p, pick, sent, say, errors } = await open(ctx, url);
      const site = others.find((s) => url.startsWith(s.url))!;
      await pick.is("Honest");

      // The picker sits right above the box, level with its left edge.
      const [mine, card] = await Promise.all(
        [pick.who, p.locator("#card")].map((e) => e.boundingBox()),
      );
      expect(mine!.y + mine!.height).toBeLessThanOrEqual(card!.y + 2);
      expect(card!.y - mine!.y - mine!.height).toBeLessThan(40);
      expect(Math.abs(mine!.x - card!.x)).toBeLessThan(16);
      expect(card!.width).toBeGreaterThan(600);

      const press = url.includes("aistudio") ? undefined : "Enter";
      await say("First question", press);
      await say("Second question");
      await pick.choose("Brutal");
      await say("Third question");
      const messages = await sent();
      expect(messages.map(noted)).toEqual(["Honest", undefined, "Brutal"]);
      expect(messages[1]).toBe("Second question");
      expect(messages[2]).toBe("Third question" + suffix("Brutal"));

      const chips = p.locator("summary", { hasText: "Honest mode on" });
      // Even where we do not know how the site marks its messages.
      await expect(chips).toHaveCount(2);
      const first = p.locator(".original").first();
      await expect(first).toHaveText("First question");
      // It keeps the page's own lettering.
      const font = (e: Element) => getComputedStyle(e).fontFamily;
      expect(await first.evaluate(font)).toBe(
        await p.locator("body").evaluate(font),
      );
      const real = p.getByRole("button", { name: "Be real" });
      if ("assistant" in site) {
        await expect(real).toHaveCount(3, { timeout: 9000 });
        await real.last().click();
        await expect.poll(sent).toHaveLength(4);
        expect((await sent())[3]).toBe(follow(2, 3));
        await p.getByRole("button", { name: "Share" }).first().click();
        await expect(p.getByLabel("Edit the excerpt")).toHaveValue(
          "Sample answer number 1",
        );
      } else await expect(real).toHaveCount(0);
      expect(errors).toEqual([]);
    } finally {
      await close();
    }
  });

test("a new chat gets its own note, even right after the last one", async () => {
  const { ctx, close } = await launch();
  try {
    const { p, sent, say } = await open(ctx, "https://claude.ai/new");
    await picker(p).is("Honest");
    const go = async (path: string) => {
      await p.evaluate((to) => history.pushState({}, "", to), path);
      await p.waitForTimeout(1200);
    };
    await say("First chat");
    await go("/chat/0f0c4a5e-1111-4222-8333-444455556666");
    await say("Same chat, new address");
    // The old messages leave the page with the old chat.
    await p.evaluate(() => document.querySelector("#log")!.replaceChildren());
    await go("/new");
    await say("Second chat");
    await go("/chat/9a9b8c7d-1111-4222-8333-444455556666");
    await p.evaluate(() => document.querySelector("#log")!.replaceChildren());
    await go("/new");
    await say("Third chat");
    expect((await sent()).map(noted)).toEqual([
      "Honest",
      undefined,
      "Honest",
      "Honest",
    ]);
  } finally {
    await close();
  }
});

for (const [page, url] of [
  ["today's signed-in page", "https://chatgpt.com/"],
  ["the older signed-in page", "https://chatgpt.com/?older"],
])
test("ChatGPT keeps every line of a draft on " + page, async () => {
  const { ctx, close } = await launch();
  try {
    const { p, box, pick, sent, say, left, errors } = await open(ctx, url);
    await pick.is("Honest");
    const twoLines = async () => {
      await box.click();
      await p.keyboard.type("Line one");
      await p.keyboard.press("Shift+Enter");
      await p.keyboard.type("Line two");
    };
    const html = () => box.evaluate((e) => e.innerHTML);

    // The site refuses the message: only the note comes back out.
    await twoLines();
    const [text, shape] = [await left(), await html()];
    await p.evaluate(() => Reflect.set(window, "blocked", true));
    await p.keyboard.press("Enter");
    await expect.poll(left).toContain("Brutally Honest Mode / Honest");
    await expect.poll(left, { timeout: 4000 }).toBe(text);
    expect(await html()).toBe(shape);

    await p.evaluate(() => Reflect.set(window, "blocked", false));
    await p.keyboard.press("Enter");
    await expect.poll(sent).toHaveLength(1);
    expect((await sent())[0]).toBe("Line one\nLine two" + suffix("Honest"));
    await expect.poll(left).toBe("");
    await say("Second");
    expect((await sent())[1]).toBe("Second");
    await expect(
      p.locator("summary", { hasText: "Honest mode on" }),
    ).toHaveCount(1);

    // Be real will not touch a draft it might not be able to put back.
    const real = p.getByRole("button", { name: "Be real" });
    await expect(real).toHaveCount(2);
    await twoLines();
    await real.last().click();
    await p.waitForTimeout(600);
    expect(await html()).toBe(shape);
    expect(await sent()).toHaveLength(2);

    // A one-line draft steps aside and comes back.
    await box.click();
    await p.keyboard.press("ControlOrMeta+a");
    await p.keyboard.type("My draft");
    await real.last().click();
    await expect.poll(sent).toHaveLength(3);
    expect((await sent())[2]).toBe(follow(1, 2));
    await expect.poll(left).toBe("My draft");
    expect(errors).toEqual([]);
  } finally {
    await close();
  }
});

test("ChatGPT, signed in: editing an old message keeps one note", async () => {
  const { ctx, close } = await launch();
  try {
    const { p, pick, sent, say, errors } = await open(ctx, "https://chatgpt.com/");
    await pick.is("Honest");
    await say("First");
    await say("Second");
    await p.evaluate(() => Reflect.get(window, "edit")(0));
    await p.waitForTimeout(400);
    // The picker stays with the new-message box, not the old message being edited.
    const above = await pick.who.evaluate((e) => {
      const node = (e.getRootNode() as ShadowRoot).host;
      return node.nextElementSibling?.hasAttribute("data-chatgpt-composer");
    });
    expect(above).toBe(true);
    const old = p.getByLabel("Edit message");
    await old.click();
    await p.keyboard.press("ControlOrMeta+a");
    await p.keyboard.type("First, but better");
    await p.locator("[data-lab-unit] button[type=submit]").click();
    await expect.poll(sent).toHaveLength(3);
    expect((await sent())[2]).toBe("First, but better" + suffix("Honest"));
    await say("After the edit");
    expect((await sent())[3]).toBe("After the edit");
    expect(errors).toEqual([]);
  } finally {
    await close();
  }
});

test("Claude's bubble keeps its width when the words are tucked away", async () => {
  const { ctx, close } = await launch();
  try {
    const { p, say, errors } = await open(ctx, "https://claude.ai/new");
    await picker(p).choose("Roast Me");
    const short = "how is my plan to sell ice in winter?";
    await say(short);
    const bubble = p.locator(".cds-message-bubble").first(),
      height = async (selector: string) =>
        (await p.locator(selector).first().boundingBox())!.height;
    await expect(p.locator(".original").first()).toHaveText(short);
    await p.waitForTimeout(700);
    // One line of words, one line of tag, and nothing behind "Show more".
    expect(await height(".original")).toBeLessThan(34);
    expect(await height("summary")).toBeLessThan(34);
    await expect(p.locator("[data-cds-folded]")).toHaveCount(0);

    // A long message still stops where the page wants it to.
    await picker(p).choose("Brutal");
    await say("Is this a good idea for a small shop near a school? ".repeat(6));
    const long = p.locator(".cds-message-bubble").last();
    await expect(p.locator("summary")).toHaveCount(2);
    await p.waitForTimeout(700);
    const [a, b, row] = await Promise.all(
      [bubble, long, p.locator("[data-cds=UserMessage]").last()].map((e) =>
        e.boundingBox(),
      ),
    );
    expect(a!.width).toBeGreaterThan(230);
    expect(b!.width).toBeGreaterThan(a!.width);
    expect(b!.width).toBeLessThanOrEqual(row!.width * 0.85 + 1);

    // The page draws a message again while its bubble is still measured from nothing.
    await p.locator("[data-testid=user-message] p").first().evaluate((line) => {
      line.textContent += " ";
    });
    await p.waitForTimeout(700);
    expect(await height("summary")).toBeLessThan(34);
    expect(await height(".original")).toBeLessThan(34);

    // Claude measures again whenever the window changes size.
    for (const width of [560, 1100]) {
      await p.setViewportSize({ width, height: 720 });
      await p.waitForTimeout(500);
      expect(await height("summary")).toBeLessThan(34);
      expect(await height(".original")).toBeLessThan(34);
    }
    expect(errors.filter((e) => !e.includes("ResizeObserver"))).toEqual([]);
  } finally {
    await close();
  }
});

test("things only the real pages showed", async () => {
  const { ctx, close } = await launch();
  try {
    // Perplexity passes through a second address before the chat gets its own.
    const px = await open(ctx, "https://www.perplexity.ai/");
    await picker(px.p).is("Honest");
    await px.say("One");
    await px.p.evaluate(() => {
      document.querySelector("#log")!.replaceChildren();
      history.pushState({}, "", "/search/new/309bba44-5bc4-4fa8-9cc7-cb7c73621259");
    });
    await px.p.waitForTimeout(1200);
    await px.p.evaluate(() =>
      history.pushState({}, "", "/session/3124d268-e507-46af-91d1-2329c19880ac"),
    );
    await px.p.waitForTimeout(1200);
    await px.say("Two");
    expect((await px.sent()).map(noted)).toEqual(["Honest", undefined]);

    // Buttons line up with the words of the answer, not the edge of the page.
    const gpt = await open(ctx, "https://chatgpt.com/");
    await picker(gpt.p).is("Honest");
    await gpt.say("One");
    const real = gpt.p.getByRole("button", { name: "Be real" });
    await expect(real).toHaveCount(1);
    const words = gpt.p.locator("[data-markdown-text-style] p");
    await expect
      .poll(async () => {
        const [a, b] = await Promise.all([real, words].map((e) => e.boundingBox()));
        return Math.abs(a!.x - b!.x);
      })
      .toBeLessThan(6);

    // New chat hides the old chat instead of taking it out of the page.
    await gpt.p.evaluate(() => {
      const old = document.querySelector<HTMLElement>("#log")!;
      const fresh = document.createElement("div");
      old.style.setProperty("display", "none", "important");
      old.removeAttribute("id");
      fresh.id = "log";
      old.after(fresh);
    });
    await gpt.p.waitForTimeout(4500);
    await picker(gpt.p).is("Honest");

    // AI Studio's send button becomes a stop button with no label of its own.
    const studio = await open(ctx, "https://aistudio.google.com/prompts/new_chat");
    await picker(studio.p).is("Honest");
    await studio.box.click();
    await studio.p.keyboard.type("Typed while it answers");
    await studio.p.evaluate(() => {
      const button = document.querySelector<HTMLElement>("[data-lab-send]")!;
      button.textContent = "progress_activity Stop";
      button.onclick = null;
    });
    await studio.p.locator("[data-lab-send]").click();
    await studio.p.waitForTimeout(300);
    expect(await studio.left()).toBe("Typed while it answers");

    // Grok takes its box away when you have to sign up, and leaves a hidden one.
    const grok = await open(ctx, "https://grok.com/");
    await picker(grok.p).is("Honest");
    await grok.say("One");
    await grok.p.evaluate(() => {
      const spare = document.createElement("textarea");
      spare.setAttribute("aria-hidden", "true");
      spare.style.cssText = "position:absolute;width:600px;opacity:0";
      document.querySelector("#card")!.replaceWith(spare);
    });
    await expect(picker(grok.p).who).toHaveCount(0, { timeout: 7000 });
    await expect(grok.p.locator("summary")).toHaveText("Honest mode on · Honest");
    await expect(grok.p.locator(".original")).toHaveText("One");
    // The tag stays put. It used to blink here.
    const blinks = await grok.p.evaluate(async () => {
      let count = 0;
      const watch = new MutationObserver((list) => {
        count += list.filter(({ removedNodes }) => removedNodes.length).length;
      });
      watch.observe(document.querySelector("#log")!, {
        childList: true,
        subtree: true,
      });
      await new Promise((done) => setTimeout(done, 1500));
      watch.disconnect();
      return count;
    });
    expect(blinks).toBe(0);
  } finally {
    await close();
  }
});

test("ChatGPT, signed out: sends to the right place, with tags and buttons", async () => {
  const { ctx, close } = await launch();
  try {
    const posts: string[] = [];
    await ctx.route(/^https?:/, (route) => {
      const request = route.request();
      if (request.method() === "POST") {
        posts.push(request.url());
        return route.fulfill({ status: 400, body: "Bad Request" });
      }
      return request.resourceType() === "document"
        ? route.fulfill({ path: "tests/signed-out.html", contentType: "text/html" })
        : route.abort();
    });
    const p = await ctx.newPage();
    await p.goto("https://chatgpt.com/");
    const box = p.locator("textarea");
    const sent = () => p.evaluate(() => Reflect.get(window, "sent") as string[]);
    await picker(p).is("Honest");
    await expect(p.locator("form")).toHaveAttribute("action", /conversation/);
    // Its "Chat stopped unexpectedly" row is not a message. The pill stays, and so does the draft.
    await p.evaluate(() => Reflect.set(window, "isRefusing", true));
    await box.click();
    await p.keyboard.type("Zero");
    await p.keyboard.press("Enter");
    await p.waitForTimeout(4500);
    await picker(p).is("Honest");
    await expect(box).toHaveValue("Zero");
    await p.evaluate(() => Reflect.set(window, "isRefusing", false));
    await box.fill("");
    for (const [i, text] of ["One", "Two"].entries()) {
      await box.click();
      await p.keyboard.type(text);
      await p.keyboard.press("Enter");
      await expect(p.getByRole("button", { name: "Be real" })).toHaveCount(i + 1);
    }
    expect(posts).toEqual([]);
    expect(await sent()).toEqual(["One" + suffix("Honest"), "Two"]);
    await expect(p.locator("summary")).toHaveText("Honest mode on · Honest");
    await p.getByRole("button", { name: "Be real" }).last().click();
    await expect.poll(sent).toHaveLength(3);
    expect((await sent())[2]).toBe(follow(1, 2));
    await p.getByRole("button", { name: "Share" }).first().click();
    await expect(p.getByLabel("Edit the excerpt")).toHaveValue("Sample answer number 1");
  } finally {
    await close();
  }
});

const HOST = "https://other-ai.test/";
for (const kind of ["react", "tiptap", "quill", "lexical", "newline"])
  test("a site the person added, with a " + kind + " editor", async () => {
    const { ctx, worker, close } = await launch(HOST + "*");
    try {
      await worker.evaluate(async (origin) => {
        await chrome.scripting.registerContentScripts([
          { id: "test", matches: [origin], js: ["content.js"] },
        ]);
      }, HOST + "*");
      const { p, box, sent, say, left, errors } = await open(
        ctx,
        HOST + "?kind=" + kind,
      );
      const { who } = picker(p);
      await expect(who).toBeVisible();
      const isSendKey = kind !== "newline";
      if (!isSendKey) {
        // Enter only starts a line here. The note must not be left in the draft.
        await box.click();
        await p.keyboard.type("One");
        await p.keyboard.press("Enter");
        await expect.poll(left).toBe("One\n");
        await p.keyboard.type("Two");
        await p.keyboard.press("Enter");
        expect(await left()).toBe("One\nTwo\n");
        await say("Three");
        expect(noted((await sent())[0])).toBe("Honest");
      } else {
        await box.click();
        await p.keyboard.type("Line one");
        await p.keyboard.press("Shift+Enter");
        await say("line two", "Enter");
        expect((await sent())[0]).toBe(
          "Line one\nline two" + suffix("Honest"),
        );
      }
      await say("Next");
      expect((await sent())[1]).toBe("Next");

      // The site refuses the message: the draft comes back without the note.
      await picker(p).choose("Roast Me");
      await p.evaluate(() => Reflect.set(window, "blocked", true));
      await box.click();
      await p.keyboard.type("Not sent");
      await p.locator("[data-lab-send]").click();
      await expect.poll(left, { timeout: 4000 }).toBe("Not sent");
      expect(errors).toEqual([]);
    } finally {
      await close();
    }
  });
