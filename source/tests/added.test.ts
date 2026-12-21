import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startOn, syncAdded } from "../src/background/added";

const BUILT_IN = "https://claude.ai/*";
const ADDED = "https://new-ai.example/*";
const state = {
  origins: [] as string[],
  registered: [] as { id: string; matches: string[] }[],
  started: [] as number[],
};
beforeEach(() => {
  Object.assign(state, { origins: [], registered: [], started: [] });
  vi.stubGlobal("chrome", {
    permissions: { getAll: async () => ({ origins: state.origins }) },
    runtime: {
      getManifest: () => ({ content_scripts: [{ matches: [BUILT_IN] }] }),
    },
    scripting: {
      getRegisteredContentScripts: async () => state.registered,
      registerContentScripts: async (list: typeof state.registered) => {
        state.registered = list;
      },
      updateContentScripts: async (list: typeof state.registered) => {
        state.registered = list;
      },
      unregisterContentScripts: async () => {
        state.registered = [];
      },
      executeScript: async ({ target }: { target: { tabId: number } }) => {
        if (target.tabId === 2) throw Error("This tab is gone.");
        state.started.push(target.tabId);
      },
    },
    tabs: { query: async () => [{ id: 1 }, { id: 2 }, { id: 3 }, {}] },
  });
});
afterEach(() => vi.unstubAllGlobals());

it("runs only on sites the person added, never twice on a built-in one", async () => {
  state.origins = [BUILT_IN, ADDED, "http://plain.example/*"];
  await syncAdded();
  expect(state.registered).toHaveLength(1);
  expect(state.registered[0].matches).toEqual([ADDED]);
});
it("follows the list as sites are added and removed", async () => {
  state.origins = [ADDED];
  await syncAdded();
  state.origins = [ADDED, "https://two.example/*"];
  await syncAdded();
  expect(state.registered[0].matches).toEqual([ADDED, "https://two.example/*"]);
  state.origins = [BUILT_IN];
  await syncAdded();
  expect(state.registered).toEqual([]);
  await syncAdded();
  expect(state.registered).toEqual([]);
});
it("starts on every open tab even when one of them has gone", async () => {
  await startOn([ADDED]);
  expect(state.started).toEqual([1, 3]);
});
it("never starts on every page, even if Chrome was told to allow all sites", async () => {
  state.origins = ["https://*/*", "https://*.example/*", ADDED];
  await syncAdded();
  expect(state.registered[0].matches).toEqual([ADDED]);
  await startOn(["https://*/*"]);
  expect(state.started).toEqual([]);
});
