import { it, expect, vi } from "vitest";
import {
  plan,
  levels,
  suffix,
  detect,
  clean,
  interval,
  transact,
  payload,
  limit,
  settings,
  save,
  follow,
  noted,
  same,
} from "../src/core/index";
it("starts on Honest, then refreshes on 9 and 17", () => {
  let history: string[] = [];
  expect(interval).toBe(8);
  for (let i = 1; i <= 17; i++) {
    const added = plan("Honest", history);
    expect(!!added).toBe([1, 9, 17].includes(i));
    history = [...history, "user" + added];
  }
});
it("changes immediately and resets Off once only", () => {
  const h = ["x" + suffix("Honest"), "y"];
  expect(plan("Honest", h)).toBe("");
  expect(plan("Off", [])).toBe("");
  expect(plan("Off", ["unrelated"])).toBe("");
  expect(plan("Brutal", h)).toBe(suffix("Brutal"));
  expect(plan("Off", h)).toBe(suffix("Off"));
  expect(plan("Off", [...h, "z" + suffix("Off")])).toBe("");
  expect(plan("Roast Me", [...h, "z" + suffix("Off")])).toBe(
    suffix("Roast Me"),
  );
});
it("uses exact, removable instructions under 90 words", () => {
  for (const l of levels) {
    let s = suffix(l);
    expect(s.trim().split(/\s+/).length).toBeLessThan(90);
    expect(detect("idea" + s)).toBe(l);
    expect(clean("idea" + s)).toBe("idea");
    expect(clean(s + "more")).toBe(s + "more");
  }
  expect(follow(0, 2)).toContain("first");
  expect(follow(1, 2)).toContain("last");
});
it("rolls back a partial or throwing write without resending", () => {
  for (const fail of [true, false]) {
    let draft = "α\n🙂";
    expect(
      transact(
        () => draft,
        (v) => {
          draft = v === "new" ? "n" : v;
          if (fail && v === "new") throw Error();
        },
        "new",
      ),
    ).toBe(false);
    expect(draft).toBe("α\n🙂");
    expect(
      transact(
        () => draft,
        (v) => {
          draft = v;
        },
        "ok",
      ),
    ).toBe(true);
  }
});
it("defaults closed on analytics and validates stored values", async () => {
  expect(settings({ level: "wrong", analytics: 1, uses: -1 })).toEqual({
    level: "Honest",
    last: "Honest",
    analytics: false,
    uses: 0,
  });
  const set = vi.fn();
  expect(await save({ set }, "Off", "Brutal")).toBe(true);
  expect(set).toHaveBeenCalledWith({ level: "Off", last: "Brutal" });
  set.mockRejectedValueOnce(Error());
  expect(await save({ set }, "Roast Me", "Honest")).toBe(false);
  expect(
    settings({ level: "Off", analytics: true, last: "Brutal", uses: 10 }),
  ).toEqual({ level: "Off", analytics: true, last: "Brutal", uses: 10 });
});
it("only accepts fixed event names and allowed data", () => {
  const secret = {
    email: "private",
    url: "secret",
    text: "hi",
    title: "name",
    level: "not valid",
    size: "unsafe",
  };
  expect(payload("secret", secret, "1")).toBeNull();
  expect(payload("honest_message_sent", secret, "1")).toEqual({
    name: "honest_message_sent",
    params: { extension_version: "1" },
  });
  expect(
    payload(
      "roast_card_created",
      { ...secret, level: "Brutal", size: "1080x1920" },
      "1",
    ),
  ).toEqual({
    name: "roast_card_created",
    params: {
      level: "Brutal",
      image_size: "1080x1920",
      extension_version: "1",
    },
  });
});
it("limits cards to 280 whole graphemes", () => {
  expect(limit("abc")).toBe("abc");
  expect(limit("x".repeat(279) + "👩🏽‍💻z")).toBe("x".repeat(279) + "👩🏽‍💻");
});
it("never consumes a draft character next to a lookalike label", () => {
  const pasted = "original" + suffix("Honest").trim();
  expect(clean(pasted)).toBe(pasted);
});

it("finds the note however the page laid the message out", () => {
  const spread = suffix("Brutal").replace(/ /g, "\n");
  expect(noted("Is this good?" + spread + " Edit Copy")).toBe("Brutal");
  expect(noted(suffix("Honest") + " then " + suffix("Off"))).toBe("Off");
  expect(noted("Tell me about Brutally Honest Mode")).toBeUndefined();
});
it("compares text without caring how an editor spaced it", () => {
  expect(same("One\n\nTwo\u00a0three", "One\nTwo three")).toBe(true);
  expect(same("One two", "One too")).toBe(false);
  let value = "Draft";
  const write = (s: string) => {
    value = s.replace(/\n/g, "\n\n");
  };
  expect(transact(() => value, write, "Draft\nnote", same)).toBe(true);
});
