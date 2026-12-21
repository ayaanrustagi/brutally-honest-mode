import { siteFor } from "../page/site";

type State = { unsupported: boolean; name: string };
const MIN_BOX_PX = 260;

const ask = (id: number): Promise<State | undefined> =>
  chrome.tabs.sendMessage(id, { type: "status" }).catch(() => undefined);

/** Runs in the page: is there somewhere wide to type? */
function hasChatBox(least: number) {
  return [
    ...document.querySelectorAll<HTMLElement>("textarea,[contenteditable=true]"),
  ].some((e) => e.offsetWidth >= least && e.getClientRects().length > 0);
}

export type Tab =
  | { kind: "none" }
  | { kind: "ready"; name: string; origin?: string }
  | { kind: "lost"; name: string }
  | { kind: "new"; host: string; origin: string };

/** What the popup can say about the tab in front. */
export async function look(): Promise<Tab> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return { kind: "none" };
  const { id } = tab;
  const url = tab.url?.startsWith("https://") ? new URL(tab.url) : undefined;
  const site = url && siteFor(url.hostname);
  const origin = url && url.origin + "/*";
  let state = await ask(id);
  if (!state && site) {
    // Open since before the install: start it now instead of asking for a reload.
    await chrome.scripting
      .executeScript({ target: { tabId: id }, files: ["content.js"] })
      .catch(() => []);
    state = await ask(id);
  }
  if (state)
    return state.unsupported
      ? { kind: "lost", name: state.name }
      : { kind: "ready", name: state.name, origin: site ? undefined : origin };
  if (!url || !origin || site) return { kind: "none" };
  const [found] = await chrome.scripting
    .executeScript({
      target: { tabId: id },
      func: hasChatBox,
      args: [MIN_BOX_PX],
    })
    .catch(() => []);
  return found?.result
    ? { kind: "new", host: url.hostname, origin }
    : { kind: "none" };
}
