import { payload, valid, settings } from "../core";
import { startOn, syncAdded } from "./added";
declare const GA_MEASUREMENT_ID: string, GA_API_SECRET: string;
const local = chrome.storage.local;
const active = new Set<AbortController>();
async function track(data: Record<string, unknown>) {
  const entry = payload(
    String(data.name),
    data,
    chrome.runtime.getManifest().version,
  );
  if (!entry || !GA_MEASUREMENT_ID || !GA_API_SECRET) return;
  const { analytics, installId } = await local.get(["analytics", "installId"]);
  if (
    analytics !== true ||
    typeof installId !== "string" ||
    !/^[a-f0-9-]{36}$/.test(installId)
  )
    return;
  const controller = new AbortController();
  active.add(controller);
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const query = new URLSearchParams({
      measurement_id: GA_MEASUREMENT_ID,
      api_secret: GA_API_SECRET,
    });
    await fetch("https://www.google-analytics.com/mp/collect?" + query, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
      body: JSON.stringify({ client_id: installId, events: [entry] }),
    });
  } finally {
    clearTimeout(timeout);
    active.delete(controller);
  }
}
const CHUNK = 0x8000;
/** One of the extension's own files as text, so the page never needs access to it. */
async function packed(path: string) {
  const file = await fetch(chrome.runtime.getURL(path));
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += CHUNK)
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(text);
}
/** The picture and lettering for share cards. Only sent when a card is opened. */
async function art() {
  const [fuzz, word, text] = await Promise.all(
    ["icons/fuzz.webp", "art/lilita.woff2", "art/jakarta.woff2"].map(packed),
  );
  return { fuzz, word, text };
}
let queue = Promise.resolve();
function enqueue(fn: () => Promise<void>) {
  queue = queue.then(fn).catch(() => {});
  return queue;
}
chrome.permissions.onAdded.addListener(({ origins }) => {
  void enqueue(async () => {
    await syncAdded();
    await startOn(origins ?? []);
  });
});
chrome.permissions.onRemoved.addListener(() => {
  void enqueue(syncAdded);
});
chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Chrome forgets the added sites' scripts on an update, so set them up again.
  void enqueue(syncAdded);
  if (reason === "install")
    void enqueue(async () => {
      await local.set({ installId: crypto.randomUUID(), analytics: false });
      await chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
    });
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.analytics) return;
  if (!changes.analytics.newValue) {
    for (const c of active) c.abort();
    return;
  }
  void enqueue(async () => {
    const { registered } = await local.get("registered");
    if (!registered && GA_MEASUREMENT_ID) {
      await local.set({ registered: true });
      await track({ name: "extension_installed" });
    }
  });
});
chrome.runtime.onMessage.addListener((data, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !data || typeof data !== "object")
    return;
  if (data.type === "art") {
    void art()
      .then(reply)
      .catch(() => reply(null));
    return true;
  }
  enqueue(async () => {
    if (
      data.name === "honest_message_sent" &&
      valid(data.level) &&
      data.level !== "Off"
    ) {
      const { uses } = settings(await local.get("uses"));
      await local.set({ uses: uses + 1 });
      if (!uses)
        await track({ name: "first_honest_message", level: data.level }).catch(
          () => {},
        );
    }
    await track(data);
  }).then(() => reply(true));
  return true;
});
