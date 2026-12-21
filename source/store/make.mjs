// Makes the store pictures and the big icons from the built extension itself.
// Usage: node store/make.mjs (after a build), or node store/make.mjs marquee for one picture.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const extension = path.resolve("../extension");
const only = process.argv[2];
const out = path.resolve("../store");
const parts = path.join(os.tmpdir(), "honest-parts");
const HOST = "https://claude.ai"; // any built-in site: the page itself is store/chat.html
const TYPES = {
  html: "text/html",
  css: "text/css",
  png: "image/png",
  webp: "image/webp",
  woff2: "font/woff2",
};
fs.mkdirSync(parts, { recursive: true });
fs.mkdirSync(out, { recursive: true });

const find = (name) =>
  [
    path.join("store", name),
    path.join(extension, name),
    path.join(extension, "art", name),
    path.join(parts, path.basename(name)),
  ].find((file) => fs.existsSync(file) && fs.statSync(file).isFile());
async function serve(ctx) {
  await ctx.route(/^https?:/, (route) => {
    const name =
      new URL(route.request().url()).pathname.slice(1) || "chat.html";
    const file = find(name);
    return file
      ? route.fulfill({ path: file, contentType: TYPES[file.split(".").pop()] })
      : route.abort();
  });
}
async function shootParts() {
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    deviceScaleFactor: 2.5,
    viewport: { width: 480, height: 600 },
    args: [
      "--disable-extensions-except=" + extension,
      "--load-extension=" + extension,
    ],
  });
  await serve(ctx);
  const worker =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const base = "chrome-extension://" + worker.url().split("/")[2];
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 360, height: 560 });
  await popup.goto(base + "/popup.html");
  for (const level of ["Honest", "Roast Me", "Brutal"]) {
    await popup.locator(".switch label", { hasText: level }).click();
    await popup.mouse.move(180, 270);
    await popup.waitForTimeout(1900);
    await popup.screenshot({
      path: parts + "/popup-" + level.split(" ")[0].toLowerCase() + ".png",
    });
  }
  const page = await ctx.newPage();
  await page.goto(HOST + "/chat.html");
  await page.getByRole("button", { name: "Feedback level: Brutal" }).waitFor();
  await page.locator("[contenteditable]").click();
  await page.keyboard.type("Is my essay any good?");
  await page.locator(".go").click();
  await page.getByRole("button", { name: "Be real" }).waitFor();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: /^Feedback level/ }).click();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(600);
  await page.screenshot({ path: parts + "/chat.png" });
  await page.getByRole("button", { name: "Share" }).click();
  const quote = page.getByLabel("Edit the excerpt");
  for (const [style, name, text] of [
    [
      "Mint",
      "honest",
      "Sample: The idea works. The plan does not. You need one date and one owner.",
    ],
    [
      "Gold",
      "brutal",
      "Sample: Verdict: six goals, zero first steps. Pick one.",
    ],
    ["Pink", "roast", "Sample: Your to-do list has a to-do list."],
  ]) {
    await quote.fill(text);
    await page.getByRole("button", { name: style }).click();
    await page.waitForTimeout(500);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).click();
    await (await download).saveAs(parts + "/card-" + name + ".png");
  }
  await ctx.close();
}
async function shootScenes() {
  const browser = await chromium.launch({ channel: "chromium" });
  const ctx = await browser.newContext({
    viewport: { width: 1400, height: 900 },
  });
  await serve(ctx);
  const page = await ctx.newPage();
  await page.goto("https://store.test/scenes.html");
  await page.evaluate(async () => {
    await document.fonts.load("100px Lilita");
    await document.fonts.load("800 30px Jakarta");
    await Promise.all([...document.images].map((image) => image.decode()));
  });
  await page.waitForTimeout(400);
  for (const [id, name] of [
    ["s01", "01"],
    ["s02", "02"],
    ["s03", "03"],
    ["s04", "04"],
    ["s05", "05"],
    ["tile", "tile"],
    ["marquee", "marquee"],
    ["og", "og"],
  ].filter(([, name]) => !only || name === only))
    await page
      .locator("#" + id)
      .screenshot({ path: out + "/" + name + ".png" });
  if (only) return browser.close();
  await page.evaluate(() => (document.body.style.background = "transparent"));
  for (const size of [48, 128]) {
    await page.evaluate(
      (zoom) => (document.querySelector("#icon").style.zoom = zoom),
      size / 512,
    );
    await page
      .locator("#icon")
      .screenshot({ path: "icons/" + size + ".png", omitBackground: true });
  }
  await browser.close();
}
if (!only || !fs.existsSync(path.join(parts, "chat.png"))) await shootParts();
await shootScenes();
