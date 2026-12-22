// What the lab may say about each intuition, and the guess it seals before the student sees the next scenario.
// Pure functions of the session: a status is worked out from what the student did and is never stored.
//
// - no sign → suspected: 60 % or more, or the AI coach heard the idea in a reason. A suspicion from a reason survives a
//   right answer that comes without a reason.
// - suspected → confirmed: the sealed guess about it came true.
// - suspected → cleared: a right answer with a right reason, in a scenario that tests it. If the idea shows up again,
//   in a pick or a reason, it is suspected as before.
// Confirmed and cleared count for more than the percentage. The offline coach never changes a status: it always
// answers, and it misreads too many sentences.

import { TAG_THRESHOLD } from "@/lib/coach/metrics";
import { ITEMS, getItem } from "@/lib/data/items";
import { DEFAULT_STOP, predictive } from "@/lib/engine";
import { CODES, type Code, type ExplainResult, type Response, type Session, type Slip } from "@/lib/types";

/** From this probability on, an intuition is suspected. */
export const SUSPECT_AT = 0.6;

export type Status = "no sign" | "suspected" | "confirmed" | "cleared";
export type Verdict = "hit" | "missed" | "not decided";
export type Guess = Omit<Slip, "sealedAt">;

/** The AI coach's reading of a reason, if there is one. */
const coachRead = (r: Response): ExplainResult | null => (r.explain?.source === "llm" ? r.explain : null);

/** The intuitions the AI coach heard in a reason. */
const heard = (r: Response): Code[] => coachRead(r)?.tags.filter((t) => t.p >= TAG_THRESHOLD).map((t) => t.code) ?? [];

/** Did the guess come true? null while the answer, or the coach's reading of a reason that could still decide it, is missing. */
export function verdict(slip: Slip, r: Response | undefined): Verdict | null {
  if (!r) return null;
  if (slip.optionIds.includes(r.optionId)) return "hit";
  if (slip.kind === "A") return "missed";
  if (heard(r).includes(slip.code)) return "hit";
  if (r.explanation && !r.explain) return null;
  return coachRead(r) ? "missed" : "not decided";
}

/**
 * The guesses the student has opened: the result of their scenario has been shown. An intuition no opened guess is about
 * stays unnamed, and without its percentage, until the whole profile is ready (isReady in lib/session-state.ts).
 */
export const opened = (s: Session): Slip[] => s.slips.filter((x) => s.responses.some((r) => r.itemId === x.itemId && r.step !== "watch"));

export function statuses(s: Session): Record<Code, Status> {
  const suspected = new Set<Code>(); // whatever the percentage: heard in a reason, or back after being cleared
  const cleared = new Set<Code>();
  const confirmed = new Set<Code>();
  for (const r of s.responses) {
    const item = getItem(r.itemId);
    const named = heard(r);
    const picked = item.options.find((o) => o.id === r.optionId)!.signature;
    for (const c of [...picked, ...named]) if (cleared.delete(c)) suspected.add(c);
    for (const c of named) suspected.add(c);

    if (r.optionId === item.correctOptionId && coachRead(r)?.reasoningCorrect) {
      const { before } = s.profile.history.find((h) => h.itemId === r.itemId)!;
      for (const c of item.relevant) {
        if (named.includes(c) || !(suspected.has(c) || before[c] >= SUSPECT_AT)) continue;
        suspected.delete(c);
        cleared.add(c);
      }
    }

    const slip = s.slips.find((x) => x.itemId === r.itemId);
    if (slip && verdict(slip, r) === "hit") confirmed.add(slip.code);
  }
  const status = (c: Code): Status =>
    confirmed.has(c) ? "confirmed" : cleared.has(c) ? "cleared" : suspected.has(c) || s.profile.marginals[c] >= SUSPECT_AT ? "suspected" : "no sign";
  return Object.fromEntries(CODES.map((c) => [c, status(c)])) as Record<Code, Status>;
}

/** Was a reason what raised the suspicion: heard while the picks had not yet made the idea likely? */
const raisedByReason = (s: Session, c: Code) =>
  s.responses.some((r) => heard(r).includes(c) && s.profile.history.find((h) => h.itemId === r.itemId && h.source === "explanation")!.before[c] < SUSPECT_AT);

/**
 * The guess the lab can make about the next scenario: the likeliest suspicion it has not guessed about yet, in the
 * unanswered scenario where one matching option is likeliest. null when there is none, or when the lab is over.
 */
export function nextGuess(s: Session): Guess | null {
  const answered = new Set(s.responses.map((r) => r.itemId));
  if (answered.size >= DEFAULT_STOP.maxItems) return null;
  const m = s.profile.marginals;
  const status = statuses(s);
  const suspects = CODES.filter((c) => status[c] === "suspected" && !s.slips.some((x) => x.code === c)).sort((a, b) => m[b] - m[a]);
  for (const code of suspects) {
    const [best] = ITEMS.filter((i) => !answered.has(i.id))
      .map((item) => {
        const optionIds = item.options.filter((o) => o.signature.includes(code)).map((o) => o.id);
        const p = predictive(m, item);
        return { item, optionIds, odds: optionIds.map((id) => p[id]) };
      })
      .filter((x) => x.optionIds.length > 0)
      .sort((a, b) => Math.max(...b.odds) - Math.max(...a.odds));
    if (best) {
      return {
        itemId: best.item.id,
        code,
        kind: raisedByReason(s, code) ? "B" : "A",
        optionIds: best.optionIds,
        p: best.odds.reduce((a, b) => a + b, 0),
        chance: best.optionIds.length / best.item.options.length,
      };
    }
  }
  return null;
}
