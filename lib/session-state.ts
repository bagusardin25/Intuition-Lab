// What can happen to a lab session, as pure functions: no React and no storage (see lib/session.ts for those).
// Everything the lab shows after a prediction is derived from the session, so a reload returns to the same step.

import { FIRST_ITEM_ID, ITEMS, getItem } from "@/lib/data/items";
import { priorMarginals } from "@/lib/data/misconceptions";
import { family, selectNext, shouldStop, updateWithExplanation, updateWithPrediction } from "@/lib/engine";
import { nextGuess, type Guess } from "@/lib/guess";
import type { Confidence, ExplainResult, HistoryEntry, Marginals, Response, Session, Step } from "@/lib/types";

export function newSession(id: string): Session {
  return { id, startedAt: Date.now(), responses: [], profile: { marginals: priorMarginals(), history: [] }, done: false, open: null, slips: [] };
}

export function isSession(s: unknown): s is Session {
  if (!s || typeof s !== "object") return false;
  const x = s as Session;
  return Array.isArray(x.responses) && Array.isArray(x.slips) && !!x.profile && Array.isArray(x.profile.history) && typeof x.profile.marginals === "object";
}

const edit = (s: Session, itemId: string, change: Partial<Response>): Response[] =>
  s.responses.map((r) => (r.itemId === itemId ? { ...r, ...change } : r));

const learn = (s: Session, entry: Omit<HistoryEntry, "before">): Session["profile"] => ({
  marginals: entry.after,
  history: [...s.profile.history, { ...entry, before: s.profile.marginals }],
});

/** Locks the answer, with the reason if there is one. */
export function predict(s: Session, itemId: string, optionId: string, confidence: Confidence, explanation?: string): Session {
  if (s.responses.some((r) => r.itemId === itemId)) return s;
  const after = updateWithPrediction(s.profile.marginals, getItem(itemId), optionId, confidence);
  return {
    ...s,
    responses: [...s.responses, { itemId, optionId, confidence, explanation, step: "watch", ts: Date.now() }],
    profile: learn(s, { itemId, source: "prediction", after }),
    open: itemId,
  };
}

/** The profile just before the prediction in this scenario. */
export function profileBefore(s: Session, itemId: string): Marginals | null {
  return s.profile.history.findLast((h) => h.itemId === itemId && h.source === "prediction")?.before ?? null;
}

/** The coach's reply to the reason. A second one, or one for a scenario the student has left, changes nothing. */
export function explained(s: Session, itemId: string, result: ExplainResult): Session {
  const r = s.responses.find((x) => x.itemId === itemId);
  if (!r || r.explain || s.open !== itemId) return s;
  const next: Session = { ...s, responses: edit(s, itemId, { explain: result }) };
  // Only the AI coach's reading counts as evidence. The offline rules misread too many sentences for that.
  if (result.source !== "llm") return next;
  const item = getItem(itemId);
  const start = profileBefore(s, itemId) ?? undefined;
  const after = updateWithExplanation(s.profile.marginals, item, result, r.optionId === item.correctOptionId, start);
  return { ...next, profile: learn(s, { itemId, source: "explanation", after }) };
}

/** The student's answer to the coach's question. It is kept, but it does not change the profile. */
export function answered(s: Session, itemId: string, answer: string, closing: string): Session {
  return { ...s, responses: edit(s, itemId, { answer, closing }) };
}

export function goTo(s: Session, itemId: string, step: Step): Session {
  return { ...s, responses: edit(s, itemId, { step }) };
}

/** "Next": the lab seals its guess about the coming scenario before that scenario shows. */
export function leave(s: Session): Session {
  const guess = s.open ? nextGuess(s) : null; // a second press of "Next" seals nothing more
  return { ...s, open: null, slips: guess ? [...s.slips, { ...guess, sealedAt: Date.now() }] : s.slips };
}

export const finish = (s: Session): Session => ({ ...s, open: null, done: true });

export const answeredIds = (s: Session | null) => new Set(s?.responses.map((r) => r.itemId) ?? []);

/** The guess already sealed for a scenario that is not answered yet, or the one "Next" would seal. */
function upcoming(s: Session): Guess | null {
  const ids = answeredIds(s);
  return s.slips.find((x) => !ids.has(x.itemId)) ?? nextGuess(s);
}

/** The scenario to predict next, or null when all are done. A guess decides it when the lab can make one. */
export function nextItemId(s: Session | null): string | null {
  const last = s?.responses.at(-1);
  if (!s || !last) return FIRST_ITEM_ID;
  return upcoming(s)?.itemId ?? selectNext(s.profile.marginals, ITEMS, answeredIds(s), { lastFamily: family(getItem(last.itemId)) })?.id ?? null;
}

/** Is the lab over? At the full number of predictions, or earlier when the profile is clear and there is nothing left to guess. */
export function atCheckpoint(s: Session | null): boolean {
  if (!s) return false;
  return s.done || (shouldStop(s.profile.marginals, ITEMS, answeredIds(s)) && !upcoming(s));
}

/** May the student see the whole profile? Once the lab is over and the last scenario is closed. */
export const isReady = (s: Session | null): boolean => !s?.open && atCheckpoint(s);
