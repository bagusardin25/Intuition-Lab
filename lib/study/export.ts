// The test with real people (/lab?study=1), on the side of the person who takes part: the link, and the file they save
// and send at the end. The lab itself sends nothing. lib/study/summary.ts reads the files.

import { getItem } from "@/lib/data/items";
import { retests, verdict } from "@/lib/guess";
import { atCheckpoint } from "@/lib/session-state";
import type { Session } from "@/lib/types";

/** Does the link ask for a session that this browser does not hold yet? "trial" is for trying the tool, and never counts. */
export const invites = (link: string | null, s: Session | null) => (link === "1" || link === "trial") && s?.study?.trial !== (link === "trial");

/** Stands for the person. It comes from the random id of the session. */
export const studyCode = (s: Session) => s.id.slice(-6).toUpperCase();

export const fileName = (s: Session) => `${s.study?.trial ? "trial" : "study"}-${studyCode(s)}.json`;

/** Everything one file holds. Times are in milliseconds since 1970, as in the session. */
export function exportOf(s: Session) {
  const seen = s.responses.flatMap((r) => [r.ts, r.retest?.ts, r.explainedAt]).filter((t) => t !== undefined);
  return {
    format: 1,
    code: studyCode(s),
    trial: !!s.study?.trial,
    /** the version of the lab, see next.config.ts */
    commit: process.env.LAB_COMMIT ?? "unknown",
    startedAt: s.startedAt,
    savedAt: Date.now(),
    /** went on until the lab had enough, and did not stop earlier */
    finished: atCheckpoint({ ...s, done: false }),
    /** from agreeing to the last answer or explanation */
    seconds: Math.round((Math.max(s.startedAt, ...seen) - s.startedAt) / 1000),
    guesses: s.slips.map((slip) => {
      const answer = s.responses.find((r) => r.itemId === slip.itemId);
      const before = s.responses.findLast((r) => r.ts <= slip.sealedAt);
      return {
        ...slip,
        outcome: answer ? (verdict(slip, answer) ?? "not decided") : "not answered",
        /** the explanation of the scenario before it, which can change a mind and make the guess miss */
        explanationOpenedBefore: !!before?.explainedAt && before.explainedAt <= slip.sealedAt,
      };
    }),
    answers: s.responses.map((r) => ({ ...r, correct: r.optionId === getItem(r.itemId).correctOptionId })),
    newTests: retests(s),
  };
}
