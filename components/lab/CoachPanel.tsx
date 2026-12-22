"use client";

import { useId } from "react";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import { TAG_THRESHOLD } from "@/lib/coach/metrics";
import type { Code, ExplainResult } from "@/lib/types";

const MAX = 400;

/** One short free-text answer: the reason, or the reply to the coach's question. */
export function SentenceBox({
  prompt,
  note,
  placeholder,
  value,
  onChange,
  onEnter,
}: {
  prompt: string;
  note?: string;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  onEnter: () => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-semibold leading-snug text-ink">
        {prompt}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={MAX}
        rows={2}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onEnter();
          }
        }}
        placeholder={placeholder}
        aria-describedby={note ? `${id}-note` : undefined}
        className="mt-2 block w-full resize-none rounded-control border-2 border-ink bg-surface px-3 py-2.5 text-ink placeholder:text-ink-3"
      />
      <div className="mt-1.5 flex items-start justify-between gap-4 text-xs leading-relaxed text-ink-3">
        <p id={`${id}-note`}>{note}</p>
        <span className="font-mono">
          {value.length}/{MAX}
        </span>
      </div>
    </div>
  );
}

export function CoachThinking({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-card bg-surface-2 px-4 py-3" role="status">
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
    <div className="ml-auto w-fit max-w-[92%] rounded-card rounded-br-sm bg-you-wash px-4 py-2.5 text-[15px] text-ink">
      <span className="sr-only">You wrote: </span>
      {children}
    </div>
  );
}

export function CoachBubble({ children }: { children: React.ReactNode }) {
  return <div className="max-w-[92%] rounded-card rounded-bl-sm border-2 border-ink/10 bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink">{children}</div>;
}

export interface ProfileMove {
  code: Code;
  /** whole percent */
  from: number;
  to: number;
}

/** `open`: the intuitions the student may read about. The reply shows nothing about the others. */
export function CoachReply({ result, moves, open }: { result: ExplainResult; moves: ProfileMove[]; open: Code[] }) {
  const sourceLabel =
    result.source === "llm"
      ? `AI coach${result.model ? ` (${result.model})` : ""}`
      : result.source === "mock"
        ? "Preview coach: offline rules"
        : "Offline coach: simple rules, profile unchanged";
  const heard = result.tags.filter((t) => t.p >= TAG_THRESHOLD && open.includes(t.code));
  return (
    <CoachBubble>
      <p>{result.coachReply}</p>
      <p className="mt-3 font-display text-lg font-bold leading-snug text-ink">{result.followUp}</p>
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
        {heard.map((t) => (
          <span key={t.code} className="chip bg-surface-2 text-ink-2">
            heard: {MISCONCEPTIONS[t.code].name}
          </span>
        ))}
        {result.reasoningCorrect === true && <span className="chip bg-surface-2 text-ok">reasoning checks out</span>}
        {result.overlooked && <span className="chip bg-surface-2 text-ink-2">real physics, but check what is given</span>}
        <span className="ml-auto text-xs text-ink-3">{sourceLabel}</span>
      </div>
    </CoachBubble>
  );
}
