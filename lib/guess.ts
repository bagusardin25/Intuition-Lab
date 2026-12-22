// What the lab may say about each intuition, and the guess it seals before the student sees the next scenario.
// Pure functions of the session: a status is worked out from what the student did and is never stored.
//
// - no sign → suspected: 60 % or more, or the AI coach heard the idea in a reason. A suspicion from a reason survives a
//   right answer that comes without a reason.
// - suspected → confirmed: the sealed guess about it came true. From then on only a new test changes it.
// - suspected → cleared: a right answer with a right reason, in a scenario that tests it.
// - confirmed → cleared: the same, in the new test about it.
// - cleared → what it was before: the idea shows up again, in a pick or a reason.
// Confirmed and cleared count for more than the percentage. The offline coach never changes a status: it always
// answers, and it misreads too many sentences.

import { TAG_THRESHOLD } from "@/lib/coach/metrics";
import { CHALLENGES } from "@/lib/data/challenges";
import { ITEMS, RETEST_ITEMS, getItem } from "@/lib/data/items";
import { DEFAULT_STOP, predictive } from "@/lib/engine";
import { CODES, type Code, type ExplainResult, type Item, type Response, type Session, type Slip } from "@/lib/types";

/** From this probability on, an intuition is suspected. */
export const SUSPECT_AT = 0.6;

export type Status = "no sign" | "suspected" | "confirmed" | "cleared";
export type Verdict = "hit" | "missed" | "not decided";
export type Guess = Omit<Slip, "sealedAt">;
/** What a new test said about a confirmed intuition. One test is no proof, so "passed" never means "fixed". */
export type Retest = "passed" | "still there" | "not decided" | "not retested";

/** The AI coach's reading of a reason, if there is one. */
const coachRead = (r: Response): ExplainResult | null => (r.explain?.source === "llm" ? r.explain : null);

/** The intuitions the AI coach heard in a reason. */
const heard = (r: Response): Code[] => coachRead(r)?.tags.filter((t) => t.p >= TAG_THRESHOLD).map((t) => t.code) ?? [];

/** The intuitions an answer shows, in its pick or in its reason. */
const shownIn = (r: Response): Code[] => [...getItem(r.itemId).options.find((o) => o.id === r.optionId)!.signature, ...heard(r)];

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

/** The intuition the lab had guessed right in this scenario. */
export function confirmedBy(s: Session, r: Response): Code | null {
  const slip = s.slips.find((x) => x.itemId === r.itemId);
  return slip && verdict(slip, r) === "hit" ? slip.code : null;
}

/** The new test for an intuition, or null once this session has used it: each family of scenarios has one. */
export const newTest = (s: Session, code: Code): Item | null =>
  RETEST_ITEMS.find((i) => i.relevant.includes(code) && !s.responses.some((r) => r.retest?.itemId === i.id)) ?? null;

/** What the new test after this scenario said. null: no guess came true here, or the test is skipped or still running. */
export function retestResult(s: Session, r: Response): Retest | null {
  const code = confirmedBy(s, r);
  if (!code) return null;
  const t = r.retest;
  if (!t) return newTest(s, code) ? null : "not retested";
  if (t.step === "watch") return null;
  if (t.optionId !== getItem(t.itemId).correctOptionId || heard(t).includes(code)) return "still there";
  const right = coachRead(t)?.reasoningCorrect;
  return right ? "passed" : right === false ? "still there" : "not decided";
}

/** The results of the new tests so far. */
export const retests = (s: Session): Partial<Record<Code, Retest>> =>
  Object.fromEntries(s.responses.map((r) => [confirmedBy(s, r), retestResult(s, r)]).filter(([, result]) => result));

export function statuses(s: Session): Record<Code, Status> {
  const suspected = new Set<Code>(); // whatever the percentage: heard in a reason, or cleared since
  const confirmed = new Set<Code>();
  const cleared = new Set<Code>(); // covers the other two, so an idea that shows up again falls back to them
  for (const r of s.responses) {
    const item = getItem(r.itemId);
    const named = heard(r);
    for (const c of shownIn(r)) cleared.delete(c);
    for (const c of named) suspected.add(c);

    if (r.optionId === item.correctOptionId && coachRead(r)?.reasoningCorrect) {
      const { before } = s.profile.history.find((h) => h.itemId === r.itemId)!;
      for (const c of item.relevant) {
        if (confirmed.has(c) || named.includes(c) || !(suspected.has(c) || before[c] >= SUSPECT_AT)) continue;
        suspected.add(c);
        cleared.add(c);
      }
    }

    const code = confirmedBy(s, r);
    if (code) confirmed.add(code);
    if (r.retest) for (const c of shownIn(r.retest)) cleared.delete(c);
    if (code && retestResult(s, r) === "passed") cleared.add(code);
  }
  const status = (c: Code): Status =>
    cleared.has(c) ? "cleared" : confirmed.has(c) ? "confirmed" : suspected.has(c) || s.profile.marginals[c] >= SUSPECT_AT ? "suspected" : "no sign";
  return Object.fromEntries(CODES.map((c) => [c, status(c)])) as Record<Code, Status>;
}

/** Was a reason what raised the suspicion: heard while the picks had not yet made the idea likely? */
const raisedByReason = (s: Session, c: Code) =>
  s.responses.some((r) => heard(r).includes(c) && s.profile.history.find((h) => h.itemId === r.itemId && h.source === "explanation")!.before[c] < SUSPECT_AT);

/** The item bank without the scenarios a challenge has run: after that, their answer is no prediction any more. */
export function askable(s: Session): Item[] {
  const ran = s.responses.flatMap((r) => (r.tried ? [CHALLENGES[confirmedBy(s, r)!].itemId] : []));
  return ITEMS.filter((i) => !ran.includes(i.id) || s.responses.some((r) => r.itemId === i.id));
}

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
    const [best] = askable(s)
      .filter((i) => !answered.has(i.id))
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
