import { describe, expect, it } from "vitest";
import { ITEMS, RETEST_ITEMS, getItem } from "@/lib/data/items";
import { family } from "@/lib/engine";
import { CODES } from "@/lib/types";

describe("the new tests", () => {
  it("are one per scenario family, and together test every intuition once", () => {
    expect(RETEST_ITEMS.map(family).sort()).toEqual([...new Set(ITEMS.map(family))].sort());
    expect(RETEST_ITEMS.flatMap((i) => i.relevant).sort()).toEqual([...CODES].sort());
  });

  it("stay out of the lab's own twelve, and both can be looked up", () => {
    const ids = new Set([...ITEMS, ...RETEST_ITEMS].map((i) => i.id));
    expect(ids.size).toBe(18);
    for (const item of [...ITEMS, ...RETEST_ITEMS]) expect(getItem(item.id)).toBe(item);
  });

  it("are new: other words and other numbers than the scenario they are built like", () => {
    const texts = (list: typeof ITEMS) => list.flatMap((i) => [i.title, i.prompt, i.question, i.outcome, ...i.options.map((o) => o.label)]);
    const known = new Set(texts(ITEMS));
    expect(texts(RETEST_ITEMS).filter((x) => known.has(x))).toEqual([]);
    for (const item of RETEST_ITEMS) expect(item.sim.params, item.id).not.toEqual(getItem(item.scenario).sim.params);
  });

  it("have one right option, and it fits no intuition", () => {
    for (const item of RETEST_ITEMS) {
      expect(item.options.length).toBeGreaterThan(2);
      expect(item.options.find((o) => o.id === item.correctOptionId)!.signature, item.id).toEqual([]);
    }
  });

  it("say the numbers they are run with", () => {
    const said = (id: string) => JSON.stringify([getItem(id).prompt, getItem(id).brief.givens]);
    for (const [id, numbers] of Object.entries({
      fasterSpin: ["4.5 m/s", "4.50 m/s", "2.025 N"],
      lowStep: ["3.5 m/s", "0.5 m", "3.50 m/s", "0.50 m"],
      wallDrop: ["25 kg", "3 m", "3.0 m"],
      harderHit: ["3 m/s", "3.0 m/s", "10.2 N"],
      shortBurst: ["1000 N", "0.6 s", "2.00 m/s²"],
      heavyCar: ["4 m/s", "4.0 m/s", "4000 kg"],
    })) {
      for (const n of numbers) expect(said(id), id).toContain(n);
    }
  });
});
