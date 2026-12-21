"use client";

import { useId, useState } from "react";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import type { Code, ExplainResult } from "@/lib/types";

const MAX = 400;

/** One short free-text answer: the reason, or the reply to the coach's question. */
export function ExplainBox({
  prompt,
  note,
  placeholder,
  sendLabel,
  skipLabel,
  minLength,
  onSubmit,
  onSkip,
}: {
  prompt: string;
  note?: string;
  placeholder: string;
  sendLabel: string;
  skipLabel: string;
  minLength: number;
  onSubmit: (text: string) => void;
  onSkip: () => void;
}) {
  const [text, setText] = useState("");
  const id = useId();
  const tooShort = text.trim().length < minLength;
  const send = () => {
    if (!tooShort) onSubmit(text.trim());
  };
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label htmlFor={id} className="block text-[15px] font-semibold leading-snug text-ink">
        {prompt}
      </label>
      <textarea
        id={id}
        value={text}
        maxLength={MAX}
        rows={2}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={placeholder}
        aria-describedby={note ? `${id}-note` : undefined}
        className="block w-full resize-none rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2.5 text-[16px] text-ink placeholder:text-ink-3 focus:border-you focus:outline-none focus:ring-2 focus:ring-you/25"
      />
      <div className="flex items-center justify-end gap-2">
        <span className="mr-auto font-mono text-[11px] text-ink-3">
          {text.length}/{MAX}
        </span>
        <button type="button" className="btn-ghost h-9 px-3 text-sm" onClick={onSkip}>
          {skipLabel}
        </button>
        <button type="submit" className="btn-primary h-9 text-sm" disabled={tooShort}>
          {sendLabel}
        </button>
      </div>
      {note && (
        <p id={`${id}-note`} className="text-xs leading-relaxed text-ink-3">
          {note}
        </p>
      )}
    </form>
  );
}

export function CoachThinking({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface-2/60 px-4 py-3" role="status">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-pulse rounded-full bg-ink-3" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </span>
      <span className="text-sm text-ink-2">{children}</span>
    </div>
  );
}

export function StudentBubble({ children }: { children: string }) {
  return (
    <div className="ml-auto w-fit max-w-[92%] rounded-[var(--radius-card)] rounded-br-sm border border-you/30 bg-you-wash/50 px-4 py-2.5 text-[15px] text-ink">
      <span className="sr-only">You wrote: </span>
      {children}
    </div>
  );
}

export function CoachBubble({ children }: { children: React.ReactNode }) {
  return <div className="max-w-[92%] rounded-[var(--radius-card)] rounded-bl-sm border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink">{children}</div>;
}

export function CoachReply({
  result,
  moves,
}: {
  result: ExplainResult;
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
    <CoachBubble>
      <p>{result.coachReply}</p>
      <p className="mt-2.5 border-l-2 border-you pl-3 text-[16px] font-semibold leading-snug text-ink">{result.followUp}</p>
      {moves.length > 0 && (
        <p className="mt-3 text-xs text-ink-2">
          Your reason moved{" "}
          {moves.map((m, i) => (
            <span key={m.code}>
              {i > 0 && ", "}
              {MISCONCEPTIONS[m.code].name}{" "}
              <span className={`whitespace-nowrap font-mono ${m.to > m.from ? "text-you-text" : "text-ink-3"}`}>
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
          </span>
        ))}
        {result.reasoningCorrect === true && <span className="chip bg-surface-2 text-ok">reasoning checks out</span>}
        {result.overlooked && <span className="chip bg-surface-2 text-ink-2">real physics, but check what is given</span>}
        <span className="ml-auto font-mono text-[10px] text-ink-3">{sourceLabel}</span>
      </div>
    </CoachBubble>
  );
}
