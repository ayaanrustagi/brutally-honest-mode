import { it, vi, expect } from "vitest";
it("exercises the configured worker and records only sanitized GA requests, including consent withdrawal", async () => {
  const local: Record<string, unknown> = {
    analytics: false,
    installId: crypto.randomUUID(),
  };
  const calls: RequestInit[] = [];
  let receive: Function, changed: Function;
  const chrome = {
    storage: {
      local: {
        get: async () => ({ ...local }),
        set: async (d: object) => Object.assign(local, d),
      },
      onChanged: { addListener: (f: Function) => (changed = f) },
    },
    permissions: {
      onAdded: { addListener: () => {} },
      onRemoved: { addListener: () => {} },
    },
    runtime: {
      id: "test",
      getManifest: () => ({ version: "1.0.1" }),
      onInstalled: { addListener: () => {} },
      onMessage: { addListener: (f: Function) => (receive = f) },
    },
  };
  vi.stubGlobal("chrome", chrome);
  vi.stubGlobal("GA_MEASUREMENT_ID", "G-TEST");
  vi.stubGlobal("GA_API_SECRET", "test-only");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(url).toBe(
      "https://www.google-analytics.com/mp/collect?measurement_id=G-TEST&api_secret=test-only",
    );
    calls.push(init);
  });
  try {
    await import("../src/background/worker");
    const msg = (name: string) =>
      new Promise((resolve) =>
        receive(
          {
            name,
            level: "Honest",
            text: "PRIVATE",
            url: "PRIVATE",
            answer: "PRIVATE",
            size: "PRIVATE",
            email: "PRIVATE",
          },
          { id: "test" },
          resolve,
        ),
      );
    await msg("level_changed");
    expect(calls).toHaveLength(0);
    local.analytics = true;
    changed!({ analytics: { newValue: true } }, "local");
    await msg("honest_message_sent");
    await msg("unsafe");
    expect(
      calls.map((c) => JSON.parse(c.body as string).events[0].name),
    ).toEqual([
      "extension_installed",
      "first_honest_message",
      "honest_message_sent",
    ]);
    for (const call of calls) {
      expect(JSON.stringify(call)).not.toContain("PRIVATE");
      expect(call.credentials).toBe("omit");
      expect(call.referrerPolicy).toBe("no-referrer");
      expect(JSON.parse(call.body as string).client_id).toBe(local.installId);
    }
    local.analytics = false;
    changed!({ analytics: { newValue: false } }, "local");
    await msg("be_real_clicked");
    expect(calls).toHaveLength(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
