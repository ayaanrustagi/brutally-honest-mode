import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { suffix } from "../src/core";
import { launch, picker } from "./helpers";
async function setup(route = "") {
  const { ctx, worker, base } = await launch();
  const traffic: string[] = [],
    errors: string[] = [];
  await ctx.route(/^https?:/, async (r) => {
    const req = r.request();
    if (
      req.url().startsWith("https://chatgpt.com/") &&
      req.resourceType() === "document"
    )
      return r.fulfill({ path: "tests/chat.html", contentType: "text/html" });
    traffic.push(req.url());
    await r.abort();
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("https://chatgpt.com/" + route);
  const pick = picker(p),
    box = p.locator("#mobile-composer-prompt,#prompt-textarea");
  await pick.is("Honest");
  const sent = () => p.evaluate(() => Reflect.get(window, "sent") as string[]);
  const submit = async (s: string, click = false) => {
    const i = (await sent()).length;
    await box.fill(s);
    if (click) await p.getByLabel("Send message").click();
    else await box.press("Enter");
    await expect(p.getByRole("button", { name: "Be real" })).toHaveCount(i + 1);
  };
  return { p, pick, box, sent, submit, ctx, worker, base, traffic, errors };
}
test("install, typing, cadence, switches, edits, routes, review gate and network", async () => {
  const { p, pick, box, submit, ctx, worker, sent, base, traffic, errors } =
    await setup();
  try {
    const greeting = () =>
      ctx.pages().find((p) => p.url().endsWith("/welcome.html"));
    await expect.poll(() => !!greeting()).toBe(true);
    const welcome = greeting()!;
    await expect(
      welcome.getByRole("link", { name: "Open ChatGPT" }),
    ).toHaveAttribute("href", "https://chatgpt.com/");
    await welcome.locator(".setting").click();
    await expect(welcome.getByRole("switch")).toBeChecked();
    await welcome.screenshot({ path: test.info().outputPath("welcome.png") });
    const popup = await ctx.newPage();
    await popup.goto(base + "/popup.html");
    await expect(popup.locator("#review")).toBeHidden();
    await popup.getByRole("button", { name: "Settings" }).click();
    await popup.locator(".setting").click();
    await expect(popup.locator("#analytics")).not.toBeChecked();
    await popup.getByRole("button", { name: "Done" }).click();
    await expect(popup.locator("#sheet")).toBeHidden();
    const power = popup.locator(".power").first();
    await power.click();
    await pick.is("Off");
    await expect(popup.locator("body")).toHaveAttribute("data-tone", "off");
    await power.click();
    await pick.is("Honest");
    await popup.screenshot({
      path: test.info().outputPath("popup.png"),
      clip: { x: 0, y: 0, width: 360, height: 560 },
    });
    await p.bringToFront();
    await box.press("Enter");
    await box.fill("Private sample");
    await box.dispatchEvent("keydown", { key: "Enter", isComposing: true });
    await box.press("Shift+Enter");
    expect(await sent()).toHaveLength(0);
    await box.pressSequentially("Second");
    await box.press("Enter");
    await expect(p.getByText("Be real")).toHaveCount(0);
    await expect(p.getByText("Be real")).toHaveCount(1);
    expect((await sent())[0]).toBe("Private sample\nSecond" + suffix("Honest"));
    await p.locator("summary").first().click();
    await expect(p.locator("details").first()).toContainText("Be direct");
    for (let i = 2; i <= 9; i++) await submit("message " + i, i % 2 === 0);
    expect((await sent()).map((s) => s.includes("Brutally Honest"))).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    await expect(popup.locator("#review")).toHaveAttribute("hidden", "");
    await pick.choose("Brutal");
    await expect(popup.locator("body")).toHaveAttribute("data-tone", "brutal");
    await submit("ten", true);
    expect((await sent())[9]).toBe("ten" + suffix("Brutal"));
    await expect(popup.locator("#review")).not.toHaveAttribute("hidden", "");
    await pick.choose("Off");
    await submit("eleven");
    await submit("twelve");
    expect((await sent()).slice(-2)).toEqual([
      "eleven" + suffix("Off"),
      "twelve",
    ]);
    await pick.choose("Roast Me");
    await submit("thirteen");
    expect((await sent()).at(-1)).toBe("thirteen" + suffix("Roast Me"));
    await p.evaluate(() => Reflect.get(window, "edit")());
    await p.locator("article textarea").fill("Edited");
    await p.getByText("Send edit").click();
    await expect(p.locator("article").first()).toContainText("Edited");
    await p.evaluate(() => {
      history.pushState({}, "", "/c/second");
      document.querySelector("main")!.replaceChildren();
      Reflect.set(window, "sent", []);
    });
    await submit("new chat");
    expect((await sent())[0]).toBe("new chat" + suffix("Roast Me"));
    await p.reload();
    await pick.is("Roast Me");
    expect(
      await worker.evaluate(async () =>
        Object.keys(await chrome.storage.local.get(null)),
      ),
    ).not.toContain("draft");
    expect(traffic).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await ctx.close();
  }
});
for (const mode of ["", "?rich"]) {
  test(
    "draft, attachments, cards, cancellation and fallback " + mode,
    async () => {
      const { p, box, ctx, submit, sent, errors, pick } = await setup(mode);
      try {
        await submit("Hello 👋");
        expect((await sent())[0]).toBe("Hello 👋" + suffix("Honest"));
        const draft = "Keep this draft\nTwo lines";
        await box.fill(draft);
        await p.getByText("Be real").click();
        await expect(p.getByText("Be real")).toHaveCount(2);
        expect((await sent())[1]).toContain("without flattery");
        const read = () =>
          box.evaluate((e) => (e as HTMLTextAreaElement).value ?? e.innerText);
        await expect.poll(read).toBe(draft);
        await p.getByText("Share", { exact: true }).first().click();
        const quote = p.getByLabel("Edit the excerpt");
        await quote.fill("a".repeat(300));
        await expect(quote).toHaveValue("a".repeat(280));
        for (const h of [1920, 1080]) {
          await p
            .getByRole("button", { name: h === 1920 ? "Story" : "Square" })
            .click();
          const download = p.waitForEvent("download");
          await p.getByText("Download", { exact: true }).click();
          const bytes = fs.readFileSync(await (await download).path());
          expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
            1080,
            h,
          ]);
        }
        await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {
          origin: "https://chatgpt.com",
        });
        await p.getByText("Copy", { exact: true }).click();
        await expect(p.getByText("Copied image.")).toBeVisible();
        await p.getByRole("button", { name: "Close" }).click();
        await p.evaluate(() => {
          const b = document.createElement("button");
          b.dataset.testid = "attachment";
          document.querySelector("form")!.append(b);
        });
        await p.getByText("Be real").last().click();
        expect((await sent()).length).toBe(2);
        expect(await read()).toBe(draft);
        await pick.choose("Brutal");
        await p.evaluate(() => Reflect.set(window, "cancelled", true));
        await box.press("Enter");
        await expect.poll(read).toBe(draft);
        await p.evaluate(() => Reflect.set(window, "cancelled", false));
        await submit("Attached", true);
        expect((await sent()).at(-1)).toBe("Attached" + suffix("Brutal"));
        await box.evaluate((e) => e.remove());
        await expect(pick.who).toHaveCount(0, { timeout: 7000 });
        expect(errors).toEqual([]);
      } finally {
        await ctx.close();
      }
    },
  );
}
test("native send survives a rejected change and Update needed is reported", async () => {
  const { p, box, ctx, pick, sent, worker } = await setup("?rich");
  try {
    // A browser editing event cancelled by the page leaves the input intact.
    await box.fill("Untouched draft");
    await box.evaluate((e) =>
      e.addEventListener("input", () => {
        if (e.textContent?.includes("Brutally Honest Mode"))
          e.textContent = "Untouched draft";
      }),
    );
    await box.press("Enter");
    await expect.poll(sent).toEqual(["Untouched draft"]);
    await expect(pick.who).toHaveCount(0);
    const state = await worker.evaluate(async () => {
      const tabs = await chrome.tabs.query({});
      for (const t of tabs)
        try {
          const s = await chrome.tabs.sendMessage(t.id!, { type: "status" });
          if (s) return s;
        } catch {}
    });
    expect(state.unsupported).toBe(true);
  } finally {
    await ctx.close();
  }
});
test("clipboard paste, page theme, new conversation and a changed transcript", async () => {
  const { p, pick, box, sent, ctx } = await setup();
  try {
    await p.bringToFront();
    await ctx.grantPermissions(["clipboard-write", "clipboard-read"], {
      origin: "https://chatgpt.com",
    });
    await p.evaluate(async () => {
      document.documentElement.classList.add("dark");
      await navigator.clipboard.writeText("Paste Ω\nLine 2");
    });
    await box.focus();
    await p.keyboard.press("ControlOrMeta+v");
    await expect(box).toHaveValue("Paste Ω\nLine 2");
    await expect(p.locator("[data-bhm]").first()).toHaveAttribute(
      "data-dark",
      "",
    );
    await box.press("Enter");
    expect(await sent()).toEqual(["Paste Ω\nLine 2" + suffix("Honest")]);
    await p.evaluate(() => {
      const li = document.createElement("li"),
        ol = document.createElement("ol");
      ol.setAttribute("aria-label", "Conversation");
      ol.append(li);
      document.querySelector("main")!.replaceChildren(ol);
    });
    await expect(pick.who).toHaveCount(0, { timeout: 7000 });
    await box.fill("Unchanged");
    await box.press("Enter");
    expect((await sent()).at(-1)).toBe("Unchanged");
  } finally {
    await ctx.close();
  }
});
test("Share honors a selection and a changed-level follow-up preserves the draft", async () => {
  const { p, box, ctx, submit, pick, sent } = await setup();
  try {
    await submit("Test selection");
    await p
      .locator("[data-turn=assistant] [data-message-content]")
      .evaluate((e) => {
        const range = document.createRange();
        range.setStart(e.firstChild!, 0);
        range.setEnd(e.firstChild!, 8);
        const s = getSelection()!;
        s.removeAllRanges();
        s.addRange(range);
      });
    await p.getByRole("button", { name: "Share" }).click();
    await expect(p.getByLabel("Edit the excerpt")).toHaveValue("Feedback");
    await p.getByRole("button", { name: "Close" }).click();
    await pick.choose("Roast Me");
    await box.fill("Unsaved text");
    await p.getByText("Be real").click();
    await expect(p.getByText("Be real")).toHaveCount(2);
    expect((await sent())[1].endsWith(suffix("Roast Me"))).toBeTruthy();
    await expect(box).toHaveValue("Unsaved text");
  } finally {
    await ctx.close();
  }
});
