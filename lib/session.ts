"use client";

// Lab session state: responses + Bayesian profile, persisted in localStorage (no personal data).

import { useMemo, useSyncExternalStore } from "react";
import * as state from "@/lib/session-state";
import type { Confidence, ExplainResult, Session, Step } from "@/lib/types";

const KEY = "il:session:v2";
/** Sessions from before guesses were sealed. Never read, only removed, because they hold what a student wrote. */
const OLD_KEY = "il:session:v1";

const makeId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));

// Id reserved for the session that starts with the student's first prediction, so the order of the options
// they are looking at does not change when that session is created.
let reservedId: string | null = null;

function newSession(): Session {
  const id = reservedId ?? makeId();
  reservedId = null;
  return state.newSession(id);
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
    current = state.isSession(parsed) ? parsed : null;
  } catch {
    current = null;
  }
  return current;
}

function write(s: Session | null) {
  current = s;
  try {
    window.localStorage.removeItem(OLD_KEY);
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

/** Applies one change to the stored session. With an id: only if that session is still the current one. */
function change(f: (s: Session) => Session, id?: string) {
  const s = read();
  if (s && (id === undefined || s.id === id)) write(f(s));
}

const actions = {
  reset: () => write(newSession()),
  /** the test with real people starts with a session of its own, and remembers when its file has been saved */
  join: (trial: boolean) => write({ ...newSession(), study: { trial } }),
  saved: () => change((s) => ({ ...s, study: s.study && { ...s.study, saved: true } })),
  predict: (itemId: string, optionId: string, confidence: Confidence, explanation?: string) =>
    write(state.predict(read() ?? newSession(), itemId, optionId, confidence, explanation)),
  // `id`: the session the text was sent from, so a late reply cannot land in a session started since
  explained: (id: string, itemId: string, result: ExplainResult) => change((s) => state.explained(s, itemId, result), id),
  answered: (id: string, itemId: string, answer: string, closing: string) => change((s) => state.answered(s, itemId, answer, closing), id),
  goTo: (itemId: string, step: Step) => change((s) => state.goTo(s, itemId, step)),
  tried: (value: number) => change((s) => state.tried(s, value)),
  next: () => change(state.leave),
  finish: () => change(state.finish),
};

export function useLabSession() {
  const session = useStoredSession();
  return useMemo(() => {
    const count = session?.responses.length ?? 0;
    return {
      session,
      count,
      onScreen: state.onScreen(session),
      checkpoint: state.atCheckpoint(session),
      ready: state.isReady(session),
      ...actions,
    };
  }, [session]);
}
