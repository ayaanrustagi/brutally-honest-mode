import { chromium, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const built = path.resolve("../extension");

/** Chrome with the built extension. `added` stands in for a site the person allowed. */
export async function launch(added?: string) {
  let folder = built;
  if (added) {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "honest-"));
    fs.cpSync(built, folder, { recursive: true });
    const file = path.join(folder, "manifest.json");
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    fs.writeFileSync(
      file,
      JSON.stringify({ ...manifest, host_permissions: [added] }),
    );
  }
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    viewport: { width: 1100, height: 720 },
    args: ["--disable-extensions-except=" + folder, "--load-extension=" + folder],
  });
  const worker =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const close = async () => {
    await ctx.close();
    if (folder !== built) fs.rmSync(folder, { recursive: true });
  };
  return { ctx, worker, close, base: "chrome-extension://" + worker.url().split("/")[2] };
}

/** The level picker on a page: what it says, and how a person changes it. */
export function picker(p: Page) {
  const who = p.getByRole("button", { name: /^Feedback level:/ });
  const is = (level: string) =>
    expect(who).toHaveAttribute("data-level", level);
  const choose = async (level: string) => {
    if ((await who.getAttribute("aria-expanded")) !== "true") await who.click();
    await p
      .getByRole("group", { name: "Feedback level" })
      .getByRole("button", { name: level, exact: true })
      .click();
    await is(level);
  };
  return { who, is, choose };
}
