"use client";

import { useId, useState } from "react";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import type { Code, ExplainResult } from "@/lib/types";

const MAX = 400;

export function ExplainBox({
  prompt,
  onSubmit,
  onSkip,
  busy,
}: {
  prompt: string;
  onSubmit: (text: string) => void;
  onSkip: () => void;
  busy: boolean;
}) {
  const [text, setText] = useState("");
  const id = useId();
  const tooShort = text.trim().length < 8;
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooShort && !busy) onSubmit(text.trim());
      }}
    >
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {prompt}
      </label>
      <textarea
        id={id}
        value={text}
        maxLength={MAX}
        rows={2}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (!tooShort && !busy) onSubmit(text.trim());
          }
        }}
        placeholder="I think it… because…"
        className="block w-full resize-none rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-3 focus:border-you focus:outline-none focus:ring-2 focus:ring-you/25 disabled:opacity-60"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] text-ink-3" aria-live="polite">
          {text.length}/{MAX}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-ghost h-9 px-3 text-sm" onClick={onSkip} disabled={busy}>
            Skip
          </button>
          <button type="submit" className="btn-primary h-9 text-sm" disabled={tooShort || busy}>
            {busy ? "Sending…" : "Ask the coach"}
          </button>
        </div>
      </div>
    </form>
  );
}

export function CoachThinking() {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface-2/60 px-4 py-3" role="status">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-pulse rounded-full bg-ink-3" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </span>
      <span className="text-sm text-ink-2">Reading your reasoning…</span>
    </div>
  );
}

export function CoachReply({
  result,
  explanation,
  moves,
}: {
  result: ExplainResult;
  explanation: string;
  moves: { code: Code; from: number; to: number }[];
}) {
  const sourceLabel =
    result.source === "llm"
      ? `AI coach${result.model ? ` · ${result.model}` : ""}`
      : result.source === "mock"
        ? "Preview coach · offline rules"
        : "Offline coach · simple rules, profile unchanged";
  const strong = result.tags.filter((t) => t.p >= 0.5);
  return (
    <div className="space-y-3">
      <div className="ml-auto max-w-[92%] rounded-[var(--radius-card)] rounded-br-sm border border-you/30 bg-you-wash/50 px-4 py-2.5 text-[15px] text-ink">
        <span className="sr-only">You wrote: </span>
        {explanation}
      </div>
      <div className="max-w-[92%] rounded-[var(--radius-card)] rounded-bl-sm border border-line bg-surface px-4 py-3">
        <p className="text-[15px] leading-relaxed text-ink">{result.coachReply}</p>
        <p className="mt-2.5 border-l-2 border-you pl-3 text-[16px] font-semibold leading-snug text-ink">{result.followUp}</p>
        {moves.length > 0 && (
          <p className="mt-3 text-xs text-ink-2">
            Your reason moved{" "}
            {moves.map((m, i) => (
              <span key={m.code}>
                {i > 0 && ", "}
                {MISCONCEPTIONS[m.code].name}{" "}
                <span className={`font-mono ${m.to > m.from ? "text-you-text" : "text-ink-3"}`}>
                  {m.from}% → {m.to}%
                </span>
              </span>
            ))}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
          {strong.map((t) => (
            <span key={t.code} className="chip bg-surface-2 text-ink-2">
              heard: {MISCONCEPTIONS[t.code].name}
              <span className="font-mono text-[10px] text-ink-3">{t.code}</span>
            </span>
          ))}
          {result.reasoningCorrect === true && <span className="chip bg-surface-2 text-ok">reasoning checks out</span>}
          <span className="ml-auto font-mono text-[10px] text-ink-3">{sourceLabel}</span>
        </div>
      </div>
    </div>
  );
}
