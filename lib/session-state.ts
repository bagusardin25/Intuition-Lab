// What can happen to a lab session, as pure functions: no React and no storage (see lib/session.ts for those).
// Everything the lab shows after a prediction is derived from the session, so a reload returns to the same step.

import { FIRST_ITEM_ID, ITEMS, getItem } from "@/lib/data/items";
import { priorMarginals } from "@/lib/data/misconceptions";
import { family, selectNext, shouldStop, updateWithExplanation, updateWithPrediction } from "@/lib/engine";
import type { Confidence, ExplainResult, HistoryEntry, Marginals, Response, Session, Step } from "@/lib/types";

export function newSession(id: string): Session {
  return { id, startedAt: Date.now(), responses: [], profile: { marginals: priorMarginals(), history: [] }, done: false, open: null };
}

export function isSession(s: unknown): s is Session {
  if (!s || typeof s !== "object") return false;
  const x = s as Session;
  return Array.isArray(x.responses) && !!x.profile && Array.isArray(x.profile.history) && typeof x.profile.marginals === "object";
}

const edit = (s: Session, itemId: string, change: Partial<Response>): Response[] =>
  s.responses.map((r) => (r.itemId === itemId ? { ...r, ...change } : r));

const learn = (s: Session, entry: Omit<HistoryEntry, "before">): Session["profile"] => ({
  marginals: entry.after,
  history: [...s.profile.history, { ...entry, before: s.profile.marginals }],
});

export function predict(s: Session, itemId: string, optionId: string, confidence: Confidence): Session {
  const after = updateWithPrediction(s.profile.marginals, getItem(itemId), optionId, confidence);
  return {
    ...s,
    responses: [...s.responses.filter((r) => r.itemId !== itemId), { itemId, optionId, confidence, step: "reason", ts: Date.now() }],
    profile: learn(s, { itemId, source: "prediction", after }),
    open: itemId,
  };
}

/** The profile just before the prediction in this scenario. */
export function profileBefore(s: Session, itemId: string): Marginals | null {
  return s.profile.history.findLast((h) => h.itemId === itemId && h.source === "prediction")?.before ?? null;
}

export function explained(s: Session, itemId: string, explanation: string, result: ExplainResult): Session {
  const r = s.responses.find((x) => x.itemId === itemId);
  if (!r) return s;
  const next: Session = { ...s, responses: edit(s, itemId, { explanation, explain: result, step: "coach" }) };
  // Only the AI coach's reading counts as evidence. The offline rules misread too many sentences for that.
  if (result.source !== "llm") return next;
  const item = getItem(itemId);
  const start = profileBefore(s, itemId) ?? undefined;
  const after = updateWithExplanation(s.profile.marginals, item, result, r.optionId === item.correctOptionId, start);
  return { ...next, profile: learn(s, { itemId, source: "explanation", after }) };
}

/** The student's answer to the coach's question. It is kept, but it does not change the profile. */
export function answered(s: Session, itemId: string, answer: string, closing: string): Session {
  return { ...s, responses: edit(s, itemId, { answer, closing, step: "physics" }) };
}

export function goTo(s: Session, itemId: string, step: Step): Session {
  return { ...s, responses: edit(s, itemId, { step }) };
}

export const leave = (s: Session): Session => ({ ...s, open: null });
export const finish = (s: Session): Session => ({ ...s, open: null, done: true });
export const keepGoing = (s: Session): Session => ({ ...s, done: false, extended: true });

export const answeredIds = (s: Session | null) => new Set(s?.responses.map((r) => r.itemId) ?? []);

/** The scenario to predict next, or null when all are done. */
export function nextItemId(s: Session | null): string | null {
  const last = s?.responses.at(-1);
  if (!s || !last) return FIRST_ITEM_ID;
  return selectNext(s.profile.marginals, ITEMS, answeredIds(s), { lastFamily: family(getItem(last.itemId)) })?.id ?? null;
}

/** Has the lab seen enough? True at the end of the bank, or at the stopping rule unless the student chose to go on. */
export function atCheckpoint(s: Session | null): boolean {
  if (!s) return false;
  const ids = answeredIds(s);
  return s.done || ids.size >= ITEMS.length || (!s.extended && shouldStop(s.profile.marginals, ITEMS, ids));
}
