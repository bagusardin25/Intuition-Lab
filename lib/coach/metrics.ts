// Scores a tagger against labelled explanations. Pure functions, shared by scripts/tagger-eval.ts and its test.

import type { Code } from "@/lib/types";

/** Tags below this probability are ignored by the engine, so the evaluation ignores them too. */
export const TAG_THRESHOLD = 0.5;

export interface Scored {
  labels: Code[];
  predicted: Code[];
  kind: string;
}

export interface TaggerMetrics {
  n: number;
  /** of the misconceptions reported, how many were really there */
  precision: number | null;
  /** of the misconceptions that were there, how many were reported */
  recall: number | null;
  f1: number | null;
  /** explanations without a misconception that were wrongly given one */
  falseAlarms: number;
  controls: number;
  /** correct predictions with a wrong reason that were caught */
  wrongReasonCaught: number;
  wrongReasonTotal: number;
}

const ratio = (a: number, b: number) => (b === 0 ? null : a / b);

export function scoreTagger(rows: Scored[]): TaggerMetrics {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let falseAlarms = 0;
  let controls = 0;
  let wrongReasonCaught = 0;
  let wrongReasonTotal = 0;
  for (const r of rows) {
    const hit = r.predicted.filter((c) => r.labels.includes(c)).length;
    tp += hit;
    fp += r.predicted.length - hit;
    fn += r.labels.length - hit;
    if (r.labels.length === 0) {
      controls++;
      if (r.predicted.length > 0) falseAlarms++;
    }
    if (r.kind === "rightAnswerWrongReason") {
      wrongReasonTotal++;
      if (hit > 0) wrongReasonCaught++;
    }
  }
  const precision = ratio(tp, tp + fp);
  const recall = ratio(tp, tp + fn);
  const f1 = precision === null || recall === null || precision + recall === 0 ? null : (2 * precision * recall) / (precision + recall);
  return { n: rows.length, precision, recall, f1, falseAlarms, controls, wrongReasonCaught, wrongReasonTotal };
}
