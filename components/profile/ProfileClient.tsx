"use client";

import Link from "next/link";
import { IntuitionRow, verdict } from "@/components/profile/IntuitionRow";
import { ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { useHydrated, useLabSession } from "@/lib/session";
import type { Code } from "@/lib/types";

export function ProfileClient() {
  const hydrated = useHydrated();
  const { session, reset } = useLabSession();

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6" aria-busy="true">
        <div className="h-10 w-64 animate-pulse bg-surface-2" />
        <div className="mt-6 h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
      </main>
    );
  }

  if (!session || session.responses.length === 0) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6">
        <p className="eyebrow">Your profile</p>
        <h1 className="mt-3 font-display text-[44px] font-extrabold uppercase leading-none sm:text-[56px]">Nothing to show yet.</h1>
        <p className="mt-4 max-w-lg text-[17px] text-ink-2">
          Your profile is built from your predictions. Make a few in the lab — it takes about five minutes.
        </p>
        <Link href="/lab" className="btn-primary mt-8 h-11 px-5">
          Start the lab
        </Link>
      </main>
    );
  }

  const m = session.profile.marginals;
  const ranked = [...MISCONCEPTION_LIST].sort((a, b) => m[b.code] - m[a.code]);
  const likely = ranked.filter((mc) => m[mc.code] >= 0.6);
  const answered = new Set(session.responses.map((r) => r.itemId));
  const correctCount = session.responses.filter((r) => getItem(r.itemId).correctOptionId === r.optionId).length;

  const trail = (code: Code) =>
    session.profile.history
      .filter((h) => Math.abs(h.after[code] - h.before[code]) >= 0.03)
      .map((h) => ({
        title: getItem(h.itemId).title,
        source: h.source,
        before: Math.round(h.before[code] * 100),
        after: Math.round(h.after[code] * 100),
      }));

  const practice = (code: Code) => ITEMS.filter((i) => i.relevant.includes(code) && !answered.has(i.id)).map((i) => i.title);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="eyebrow">Your intuition profile · {session.responses.length} predictions</p>
      <h1 className="mt-3 font-display text-[40px] font-extrabold uppercase leading-[0.95] sm:text-[56px]">
        {likely.length === 0 ? (
          <>Your intuitions look Newtonian so far.</>
        ) : (
          <>
            Worth upgrading: <mark className="bg-you px-1.5 text-ink [box-decoration-break:clone]">{likely[0].name}</mark>
            {likely.length > 1 && <> and {likely.length - 1} more</>}.
          </>
        )}
      </h1>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
        {correctCount} of {session.responses.length} predictions matched what happened. The bars below are
        estimates of how likely you are to hold each intuition — they come from <em>which</em> wrong paths you
        picked and how sure you were, not from a score.
      </p>

      <ol className="mt-10 space-y-4">
        {ranked.map((mc, idx) => {
          const p = m[mc.code];
          const t = trail(mc.code);
          const prac = practice(mc.code);
          return (
            <li key={mc.code} className="card px-5 py-2">
              <div className="flex items-start gap-4">
                <span className={`mt-4 font-mono text-xs ${p >= 0.6 ? "text-you-text" : "text-ink-3"}`}>{String(idx + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <IntuitionRow mc={mc} p={p} />
                  <details className="group pb-3">
                    <summary className="cursor-pointer list-none text-sm text-ink-2 hover:text-ink">
                      <span className="underline decoration-line-strong underline-offset-2">
                        {verdict(p)} · {t.length > 0 ? `${t.length} piece${t.length > 1 ? "s" : ""} of evidence` : "no direct evidence yet"}
                      </span>
                    </summary>
                    <div className="mt-3 space-y-3 border-l-2 border-line pl-4">
                      {t.length > 0 && (
                        <ul className="space-y-1 text-sm text-ink-2">
                          {t.map((e, i) => (
                            <li key={i}>
                              {e.source === "prediction" ? "Prediction" : "Explanation"} in <span className="text-ink">{e.title}</span>:{" "}
                              <span className="font-mono">
                                {e.before}% → {e.after}%
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {p >= 0.5 && (
                        <p className="text-sm leading-relaxed text-ink">
                          <span className="font-medium">What physics says: </span>
                          {mc.newtonian}
                        </p>
                      )}
                      {prac.length > 0 && (
                        <p className="text-sm text-ink-3">Scenarios that test it next: {prac.join(", ")}.</p>
                      )}
                      <p className="font-mono text-[11px] text-ink-3">{mc.fciRef} — Hestenes, Wells &amp; Swackhamer (1992), Table II</p>
                    </div>
                  </details>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <Link href="/lab" className="btn-primary">
          {answered.size < ITEMS.length ? "Keep practising" : "Back to the lab"}
        </Link>
        <button className="btn-secondary" onClick={() => reset()}>
          Start over
        </button>
        <p className="w-full text-xs text-ink-3 sm:ml-auto sm:w-auto">
          Estimates start from assumed averages and use a simple model — see{" "}
          <Link href="/method#limits" className="underline underline-offset-2">
            limits
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
