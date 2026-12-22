// The test with real people, on our side: what the saved files must look like, and the totals of all of them.
// Only totals leave this module: no sentence, and no code of a person.

import { z } from "zod";
import { CODES } from "@/lib/types";

const share = z.number().min(0).max(1);

/** The part of a file that is counted (lib/study/export.ts writes more). The files come from outside, so nothing in them is taken on trust. */
export const studyFile = z.object({
  format: z.literal(1),
  code: z.string().regex(/^[0-9A-Z]{6}$/),
  trial: z.boolean(),
  commit: z.string().regex(/^([0-9a-f]{40}(-dirty)?|unknown)$/),
  savedAt: z.number(),
  finished: z.boolean(),
  seconds: z.number().min(0),
  guesses: z.array(z.object({ kind: z.enum(["A", "B"]), outcome: z.enum(["hit", "missed", "not decided", "not answered"]), p: share, chance: share })),
  answers: z.array(z.object({ correct: z.boolean(), explain: z.object({ source: z.string(), reasoningCorrect: z.boolean().nullable() }).optional() })),
  newTests: z.partialRecord(z.enum(CODES), z.enum(["passed", "still there", "not decided", "not retested"])),
});
export type StudyFile = z.infer<typeof studyFile>;

/** Real people only, each of them once: someone who saved twice counts with the later file. */
export const counted = (files: StudyFile[]): StudyFile[] => [
  ...new Map(files.filter((f) => !f.trial).sort((a, b) => a.savedAt - b.savedAt).map((f) => [f.code, f])).values(),
];

/** 95% interval for a share of k in n (Wilson's score method, which also holds for small n). */
export function wilson(k: number, n: number): [low: number, high: number] {
  const z = 1.96;
  const p = k / n;
  const middle = p + z ** 2 / (2 * n);
  const half = z * Math.sqrt((p * (1 - p)) / n + (z / (2 * n)) ** 2);
  const scale = 1 + z ** 2 / n;
  return [Math.max(0, (middle - half) / scale), Math.min(1, (middle + half) / scale)];
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function tally(guesses: StudyFile["guesses"]) {
  const count = (outcome: StudyFile["guesses"][number]["outcome"]) => guesses.filter((g) => g.outcome === outcome).length;
  const [cameTrue, missed] = [count("hit"), count("missed")];
  const n = cameTrue + missed;
  const [low, high] = n ? wilson(cameTrue, n) : [null, null];
  return { sealed: guesses.length, cameTrue, missed, notDecided: count("not decided"), notAnswered: count("not answered"), rate: n ? cameTrue / n : null, low, high };
}

/** The measures announced on /method, before anyone took part. */
export function summarise(files: StudyFile[]) {
  const guesses = files.flatMap((f) => f.guesses);
  const [picks, reasons] = (["A", "B"] as const).map((kind) => guesses.filter((g) => g.kind === kind));
  const decided = picks.filter((g) => g.outcome === "hit" || g.outcome === "missed");
  const right = files.flatMap((f) => f.answers).filter((a) => a.correct);
  const judged = right.filter((a) => a.explain?.source === "llm" && a.explain.reasoningCorrect !== null);
  const results = files.flatMap((f) => Object.values(f.newTests));
  const minutes = files.filter((f) => f.finished).map((f) => f.seconds / 60).sort((a, b) => a - b);
  const middle = (minutes.length - 1) / 2;
  return {
    participants: files.length,
    finished: minutes.length,
    commits: [...new Set(files.map((f) => f.commit))].sort(),
    guesses: {
      /** chance: a random pick; stated: what the lab had said. Both on the guesses that came true or missed. */
      fromPicks: { ...tally(picks), chance: mean(decided.map((g) => g.chance)), stated: mean(decided.map((g) => g.p)) },
      /** the AI coach has a say in these, so there is no random pick to set them against */
      fromReasons: tally(reasons),
    },
    /** right picks, those whose reason the AI coach could judge, and the wrong reasons among them */
    wrongReasons: { rightPicks: right.length, judged: judged.length, wrong: judged.filter((a) => !a.explain!.reasoningCorrect).length },
    newTests: {
      ...Object.fromEntries((["passed", "still there", "not decided", "not retested"] as const).map((x) => [x, results.filter((r) => r === x).length])),
      "not taken": guesses.filter((g) => g.outcome === "hit").length - results.length,
    },
    /** finished sessions only */
    minutes: minutes.length ? { median: (minutes[Math.floor(middle)] + minutes[Math.ceil(middle)]) / 2, shortest: minutes[0], longest: minutes[minutes.length - 1] } : null,
  };
}
