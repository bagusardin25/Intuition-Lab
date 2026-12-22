import { describe, expect, it } from "vitest";
import { CONDITIONS, POLICIES, runCondition } from "@/lib/eval/simulate";
import { scoreTagger } from "@/lib/coach/metrics";
import { EXPLANATIONS } from "@/scripts/data/explanations";
import { getItem } from "@/lib/data/items";

describe("simulated learners", () => {
  const report = runCondition(CONDITIONS[0], 300, 1);

  it("gives the same numbers for the same seed", () => {
    expect(runCondition(CONDITIONS[0], 300, 1)).toEqual(report);
  });

  it("starts every order from the same point and learns something from the answers", () => {
    const start = report.accuracy.adaptive[0];
    for (const p of POLICIES) {
      expect(report.accuracy[p][0]).toBe(start);
      expect(report.accuracy[p][12]).toBeGreaterThan(start + 0.15);
      expect(report.brier[p][12]).toBeLessThan(report.brier[p][0]);
    }
  });

  it("labels far fewer learners who hold nothing once a sealed guess has to come true, and pays for it in recall", () => {
    const { before, after } = report.labels;
    expect(before.falseLabel).toBeGreaterThan(0.3);
    expect(after.falseLabel).toBeLessThan(0.2);
    expect(after.falseLabel).toBeGreaterThan(0.05);
    expect(after.precision).toBeGreaterThan(before.precision + 0.04);
    expect(after.recall).toBeLessThan(before.recall - 0.15);
  });

  it("guesses better than a random pick, and about as often as it says", () => {
    const { hit, chance, stated, perLearner } = report.guessesFromPicks;
    expect(hit).toBeGreaterThan(chance + 0.15);
    expect(Math.abs(hit - stated)).toBeLessThan(0.05);
    expect(chance).toBeGreaterThan(0.25); // one option of four at least
    expect(perLearner).toBeGreaterThan(1.5);
    expect(perLearner).toBeLessThan(4);
  });

  it("ends near the same place for every order once all twelve items are answered", () => {
    const ends = POLICIES.map((p) => report.accuracy[p][12]);
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(0.02);
  });
});

describe("labelled explanations", () => {
  it("refer to real options, and their labels match the scenario", () => {
    expect(EXPLANATIONS).toHaveLength(96);
    expect(new Set(EXPLANATIONS.map((e) => e.id)).size).toBe(96);
    for (const e of EXPLANATIONS) {
      const item = getItem(e.itemId);
      const option = item.options.find((o) => o.id === e.optionId);
      expect(option, e.id).toBeDefined();
      if (e.kind === "misconception") expect(option!.signature, e.id).toEqual(expect.arrayContaining(e.labels));
      if (e.kind === "rightAnswerWrongReason") expect(e.optionId, e.id).toBe(item.correctOptionId);
      for (const c of e.labels) expect(item.relevant, e.id).toContain(c);
    }
  });

  it("scores precision, recall and false alarms", () => {
    const m = scoreTagger([
      { labels: ["I5"], predicted: ["I5", "CF"], kind: "misconception" },
      { labels: ["G3"], predicted: [], kind: "rightAnswerWrongReason" },
      { labels: [], predicted: ["CF"], kind: "correct" },
      { labels: [], predicted: [], kind: "vague" },
    ]);
    expect(m).toMatchObject({ precision: 1 / 3, recall: 1 / 2, falseAlarms: 1, controls: 2, wrongReasonCaught: 0, wrongReasonTotal: 1 });
  });
});
