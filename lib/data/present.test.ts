import { describe, expect, it } from "vitest";
import { ITEMS, RETEST_ITEMS, getItem } from "@/lib/data/items";
import { presentItem } from "@/lib/data/present";

describe("presentItem", () => {
  it("does not favour any position for the correct option", () => {
    const seeds = 1200;
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      const n = item.options.length;
      const count = Array.from({ length: n }, () => 0);
      for (let s = 0; s < seeds; s++) {
        count[presentItem(item, `session-${s}`).options.findIndex((o) => o.id === item.correctOptionId)]++;
      }
      for (const c of count) {
        expect(c / seeds, `${item.id} ${count.join("/")}`).toBeGreaterThan(1 / n - 0.06);
        expect(c / seeds, `${item.id} ${count.join("/")}`).toBeLessThan(1 / n + 0.06);
      }
    }
  });

  it("does not let 'always pick the same letter' score well within a session", () => {
    let hits = 0;
    const seeds = 400;
    for (let s = 0; s < seeds; s++) {
      for (const item of ITEMS) if (presentItem(item, `s${s}`).options[0].id === item.correctOptionId) hits++;
    }
    const expected = ITEMS.reduce((a, i) => a + 1 / i.options.length, 0) / ITEMS.length;
    expect(Math.abs(hits / (seeds * ITEMS.length) - expected)).toBeLessThan(0.03);
  });

  it("keeps the same order for the same seed and changes only order and letters", () => {
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      const a = presentItem(item, "abc");
      expect(a.options.map((o) => o.id)).toEqual(presentItem(item, "abc").options.map((o) => o.id));
      expect(a.options.map((o) => o.letter)).toEqual(["A", "B", "C", "D"].slice(0, item.options.length));
      expect(a.correctOptionId).toBe(item.correctOptionId);
      for (const o of a.options) {
        const original = item.options.find((x) => x.id === o.id)!;
        expect(o.label).toBe(original.label);
        expect(o.signature).toEqual(original.signature);
        expect(o.motion).toBe(original.motion);
      }
    }
  });

  it("shares the lazily built real run with the item bank", () => {
    const item = getItem("dropRace");
    const shown = presentItem(item, "x");
    expect(shown.real).toBe(item.real);
    expect(shown.duration).toBe(item.duration);
  });
});
