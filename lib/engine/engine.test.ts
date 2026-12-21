import { describe, expect, it } from "vitest";
import { DEMO_ITEM, ITEMS, getItem } from "@/lib/data/items";
import { priorMarginals } from "@/lib/data/misconceptions";
import {
  expectedInfoGain,
  family,
  likelihood,
  modelDriven,
  needsSecondLook,
  predictive,
  type Reading,
  selectNext,
  shouldStop,
  timesTested,
  updateWithExplanation,
  updateWithPrediction,
} from "@/lib/engine";
import { CODES, type Marginals } from "@/lib/types";

describe("response model", () => {
  it("is a probability distribution for every item, held set and confidence", () => {
    for (const item of ITEMS) {
      const sets = [new Set(), new Set(item.relevant), new Set(item.relevant.slice(0, 1))];
      for (const held of sets) {
        for (const conf of [1, 2, 3] as const) {
          const total = item.options.reduce((a, o) => a + likelihood(item, held as Set<never>, o.id, conf), 0);
          expect(total).toBeCloseTo(1, 8);
        }
      }
    }
  });

  it("puts most mass on the correct option when nothing is held", () => {
    const item = getItem("brokenString");
    const p = modelDriven(item, new Set());
    expect(p.A).toBeGreaterThan(0.85);
  });

  it("puts most mass on the matching option when a misconception is held", () => {
    const item = getItem("brokenString");
    const p = modelDriven(item, new Set(["I5"]));
    expect(p.B).toBeGreaterThan(0.85);
  });
});

describe("Bayesian update", () => {
  it("raises the matching misconception after a confident wrong prediction", () => {
    const m0 = priorMarginals();
    const m1 = updateWithPrediction(m0, getItem("brokenString"), "B", 3);
    expect(m1.I5).toBeGreaterThan(m0.I5 + 0.3);
    // CF option not chosen → CF goes down
    expect(m1.CF).toBeLessThan(m0.CF);
    // unrelated codes untouched
    expect(m1.G3).toBe(m0.G3);
  });

  it("lowers the item's misconceptions after a correct prediction", () => {
    const m0 = priorMarginals();
    const m1 = updateWithPrediction(m0, getItem("brokenString"), "A", 3);
    expect(m1.I5).toBeLessThan(m0.I5);
    expect(m1.CF).toBeLessThan(m0.CF);
  });

  it("treats an unsure answer as weaker evidence than a certain one", () => {
    const m0 = priorMarginals();
    const sure = updateWithPrediction(m0, getItem("dropRace"), "B", 3);
    const unsure = updateWithPrediction(m0, getItem("dropRace"), "B", 1);
    expect(sure.G3).toBeGreaterThan(unsure.G3);
    expect(unsure.G3).toBeGreaterThan(m0.G3);
  });

  it("keeps every marginal inside (0, 1)", () => {
    let m = priorMarginals();
    for (let i = 0; i < 20; i++) m = updateWithPrediction(m, getItem("icePuck"), "B", 3);
    for (const c of CODES) {
      expect(m[c]).toBeGreaterThan(0);
      expect(m[c]).toBeLessThan(1);
    }
  });

  it("applies explanation tags as soft evidence", () => {
    const m0 = priorMarginals();
    const m1 = updateWithExplanation(m0, getItem("brokenString"), { tags: [{ code: "I5", p: 0.9 }], reasoningCorrect: false }, false);
    expect(m1.I5).toBeGreaterThan(m0.I5);
    const m2 = updateWithExplanation(m0, getItem("brokenString"), { tags: [], reasoningCorrect: true }, true);
    expect(m2.I5).toBeLessThan(m0.I5);
  });
});

describe("right answer, wrong reason", () => {
  it("leaves the intuition above its starting value when the student states it", () => {
    const m0 = priorMarginals();
    const item = getItem("brokenString");
    const m1 = updateWithPrediction(m0, item, "A", 3);
    const m2 = updateWithExplanation(m1, item, { tags: [{ code: "CF", p: 0.9 }], reasoningCorrect: false }, true, m0);
    expect(m1.CF).toBeLessThan(m0.CF);
    expect(m2.CF).toBeGreaterThan(m0.CF);
    // the intuition that was not mentioned stays where the prediction left it
    expect(m2.I5).toBe(m1.I5);
  });
});

/** Answers one scenario and explains it, the way the lab does. */
function turn(m: Marginals, itemId: string, optionId: string, reading: Reading) {
  const item = getItem(itemId);
  const after = updateWithPrediction(m, item, optionId, 3);
  return updateWithExplanation(after, item, reading, optionId === item.correctOptionId, m);
}

describe("reasons", () => {
  const push: Reading = { tags: [{ code: "AF2", p: 0.9 }], reasoningCorrect: false };

  it("does not forget a wrong reason given behind three right answers", () => {
    let m = priorMarginals();
    for (const id of ["tableEdge", "planeDrop", "puckForces"]) m = turn(m, id, "A", push);
    expect(m.AF2).toBeGreaterThan(0.9);
  });

  it("lets one clear wrong reason show after a run of sound answers", () => {
    let m = priorMarginals();
    for (const id of ["tableEdge", "planeDrop", "spaceProbe"]) m = updateWithPrediction(m, getItem(id), "A", 3);
    expect(m.AF2).toBeLessThan(0.1);
    expect(turn(m, "puckForces", "A", push).AF2).toBeGreaterThan(0.3);
  });

  it("believes a student who overlooked a condition: naming friction does not count as 'motion runs out'", () => {
    const m0 = priorMarginals();
    const m1 = turn(m0, "icePuck", "B", { tags: [], reasoningCorrect: null, overlooked: true });
    expect(m1.I3).toBe(m0.I3);
    expect(turn(m0, "icePuck", "B", { tags: [], reasoningCorrect: null }).I3).toBeGreaterThan(m0.I3);
  });

  it("never claims more than 95% or less than 5%", () => {
    let m = priorMarginals();
    for (let i = 0; i < 10; i++) m = turn(m, "icePuck", "B", { tags: [{ code: "I3", p: 1 }], reasoningCorrect: false });
    expect(m.I3).toBe(0.95);
  });
});

describe("second look", () => {
  // everything right except the crash: the case where one click was the only evidence
  function play(untilStop: boolean) {
    let m = priorMarginals();
    const done = new Set<string>();
    let id = "brokenString";
    while (true) {
      const item = getItem(id);
      m = updateWithPrediction(m, item, id === "cartCrash" ? "B" : "A", 3);
      done.add(id);
      if (untilStop && shouldStop(m, ITEMS, done)) return { m, done };
      const next = selectNext(m, ITEMS, done, { lastFamily: family(item) });
      if (!next) return { m, done };
      id = next.id;
    }
  }

  it("tests an intuition again before the lab stops on it", () => {
    const { done } = play(true);
    expect(done.has("cartPush")).toBe(true);
    expect(timesTested(ITEMS, done).AR1).toBe(2);
    expect(done.size).toBeLessThanOrEqual(8);
  });

  it("does not stop while a likely intuition rests on one scenario", () => {
    const m = { ...priorMarginals(), ...Object.fromEntries(CODES.map((c) => [c, 0.05])), AR1: 0.9 } as Marginals;
    const five = new Set(["brokenString", "tableEdge", "spaceProbe", "cartCrash", "rollRace"]);
    expect(needsSecondLook(m, ITEMS, five)).toEqual(["AR1"]);
    expect(shouldStop(m, ITEMS, five)).toBe(false);
    expect(shouldStop({ ...m, AR1: 0.05 }, ITEMS, five)).toBe(true);
  });
});

describe("item selection", () => {
  it("gives every item with misconceptions a positive information gain at the prior", () => {
    const m0 = priorMarginals();
    for (const item of ITEMS) expect(expectedInfoGain(m0, item)).toBeGreaterThan(0);
  });

  it("predictive distribution sums to 1", () => {
    const m0 = priorMarginals();
    for (const item of ITEMS) {
      const p = predictive(m0, item);
      expect(Object.values(p).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 8);
    }
  });

  it("never re-selects an answered item and returns null when all are answered", () => {
    const m0 = priorMarginals();
    const answered = new Set(ITEMS.slice(0, 11).map((i) => i.id));
    expect(selectNext(m0, ITEMS, answered)?.id).toBe(ITEMS[11].id);
    answered.add(ITEMS[11].id);
    expect(selectNext(m0, ITEMS, answered)).toBeNull();
  });

  it("stops at the max budget and not before the minimum", () => {
    const m0 = priorMarginals();
    const first = (n: number) => new Set(ITEMS.slice(0, n).map((i) => i.id));
    expect(shouldStop(m0, ITEMS, first(2))).toBe(false);
    expect(shouldStop(m0, ITEMS, first(8))).toBe(true);
  });
});

describe("item bank", () => {
  it("does not contain the scenario the landing page gives away", () => {
    expect(ITEMS.map((i) => i.scenario)).not.toContain(DEMO_ITEM.scenario);
  });

  it("has 12 items, valid correct options, and every code tested by at least 2 items", () => {
    expect(ITEMS).toHaveLength(12);
    const count: Record<string, number> = {};
    for (const item of ITEMS) {
      expect(item.options.map((o) => o.id)).toContain(item.correctOptionId);
      const correct = item.options.find((o) => o.id === item.correctOptionId)!;
      expect(correct.signature).toHaveLength(0);
      for (const c of item.relevant) count[c] = (count[c] ?? 0) + 1;
    }
    for (const c of CODES) expect(count[c] ?? 0).toBeGreaterThanOrEqual(2);
  });

  it("produces finite positions over the whole duration for every option", () => {
    for (const item of ITEMS) {
      for (const o of item.options) {
        for (let k = 0; k <= 20; k++) {
          const t = (item.duration * k) / 20;
          for (const b of o.motion.bodies(t)) {
            expect(Number.isFinite(b.x)).toBe(true);
            expect(Number.isFinite(b.y)).toBe(true);
          }
        }
      }
    }
  });
});
