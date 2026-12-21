"use client";

// Lab session state: responses + Bayesian profile, persisted in localStorage (no personal data).

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { FIRST_ITEM_ID, ITEMS, getItem } from "@/lib/data/items";
import { priorMarginals } from "@/lib/data/misconceptions";
import { family, selectNext, shouldStop, updateWithExplanation, updateWithPrediction } from "@/lib/engine";
import type { Confidence, ExplainResult, Session } from "@/lib/types";

const KEY = "il:session:v1";

const makeId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));

// Id reserved for the session that starts with the student's first prediction, so the order of the options
// they are looking at does not change when that session is created.
let reservedId: string | null = null;

function newSession(): Session {
  const id = reservedId ?? makeId();
  reservedId = null;
  return {
    id,
    startedAt: Date.now(),
    responses: [],
    profile: { marginals: priorMarginals(), history: [] },
    done: false,
  };
}

function isValid(s: unknown): s is Session {
  if (!s || typeof s !== "object") return false;
  const x = s as Session;
  return Array.isArray(x.responses) && !!x.profile && typeof x.profile.marginals === "object";
}

// --- tiny external store so every component sees the same session -------------------------
let current: Session | null = null;
const listeners = new Set<() => void>();

function read(): Session | null {
  if (typeof window === "undefined") return null;
  if (current) return current;
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    current = isValid(parsed) ? parsed : null;
  } catch {
    current = null;
  }
  return current;
}

function write(s: Session | null) {
  current = s;
  try {
    if (s) window.localStorage.setItem(KEY, JSON.stringify(s));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage full or disabled: keep in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStoredSession(): Session | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

const readOrderSeed = () => read()?.id ?? (reservedId ??= makeId());

/** Seed for the order of the options: fixed within a session, new after "Start over". */
export function useOrderSeed(): string {
  return useSyncExternalStore(subscribe, readOrderSeed, () => "server");
}

const noopSubscribe = () => () => {};

/** false during SSR and the first client render, true once the browser (and localStorage) is available. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

// --- lab controller -----------------------------------------------------------------------

export function useLabSession() {
  const stored = useStoredSession();
  const session = stored ?? null;

  const answered = useMemo(() => new Set(session?.responses.map((r) => r.itemId) ?? []), [session]);

  const nextItemId = useMemo(() => {
    if (!session) return FIRST_ITEM_ID;
    if (session.done) return null;
    if (session.responses.length === 0) return FIRST_ITEM_ID;
    const last = session.responses[session.responses.length - 1];
    const next = selectNext(session.profile.marginals, ITEMS, answered, {
      lastFamily: family(getItem(last.itemId)),
    });
    return next?.id ?? null;
  }, [session, answered]);

  const start = useCallback(() => {
    const s = read() ?? newSession();
    write(s);
    return s;
  }, []);

  const reset = useCallback(() => write(newSession()), []);
  const clear = useCallback(() => write(null), []);

  const recordPrediction = useCallback((itemId: string, optionId: string, confidence: Confidence) => {
    const s = read() ?? newSession();
    const item = getItem(itemId);
    const before = s.profile.marginals;
    const after = updateWithPrediction(before, item, optionId, confidence);
    const next: Session = {
      ...s,
      responses: [...s.responses.filter((r) => r.itemId !== itemId), { itemId, optionId, confidence, ts: Date.now() }],
      profile: {
        marginals: after,
        history: [...s.profile.history, { itemId, source: "prediction", before, after }],
      },
    };
    write(next);
    return { before, after };
  }, []);

  const recordExplanation = useCallback((itemId: string, explanation: string, result: ExplainResult) => {
    const s = read();
    if (!s) return null;
    const item = getItem(itemId);
    const resp = s.responses.find((r) => r.itemId === itemId);
    if (!resp) return null;
    const responses = s.responses.map((r) => (r.itemId === itemId ? { ...r, explanation, explain: result } : r));
    // Only the AI coach's reading counts as evidence. The offline rules misread too many sentences for that.
    if (result.source !== "llm") {
      write({ ...s, responses });
      return null;
    }
    const before = s.profile.marginals;
    const after = updateWithExplanation(
      before,
      item,
      result,
      resp.optionId === item.correctOptionId,
      s.profile.history.findLast((h) => h.itemId === itemId && h.source === "prediction")?.before,
    );
    write({
      ...s,
      responses,
      profile: {
        marginals: after,
        history: [...s.profile.history, { itemId, source: "explanation", before, after }],
      },
    });
    return { before, after };
  }, []);

  const finish = useCallback(() => {
    const s = read();
    if (s) write({ ...s, done: true });
  }, []);

  const resume = useCallback(() => {
    const s = read();
    if (s) write({ ...s, done: false });
  }, []);

  const stopSuggested = session ? shouldStop(session.profile.marginals, ITEMS, answered) : false;

  return {
    session,
    answered,
    nextItemId,
    stopSuggested,
    remaining: ITEMS.length - answered.size,
    start,
    reset,
    clear,
    recordPrediction,
    recordExplanation,
    finish,
    resume,
  };
}
