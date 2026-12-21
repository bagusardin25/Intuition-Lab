"use client";

import Link from "next/link";
import { IntuitionRow, verdict } from "@/components/profile/IntuitionRow";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { timesTested } from "@/lib/engine";
import { useHydrated, useLabSession } from "@/lib/session";
import { count } from "@/lib/text";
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
          Your profile is built from your predictions. Make a few in the lab first.
        </p>
        <Link href="/lab" className="btn-primary mt-8 h-11 px-5">
          Start the lab
        </Link>
      </main>
    );
  }

  const m = session.profile.marginals;
  const answered = new Set(session.responses.map((r) => r.itemId));
  const tested = timesTested(ITEMS, answered);
  // one scenario can be a slip: only intuitions tested at least twice are named as worth upgrading
  const isFirm = (code: Code) => m[code] >= 0.6 && tested[code] >= 2;
  const ranked = [...MISCONCEPTION_LIST].sort((a, b) => Number(isFirm(b.code)) - Number(isFirm(a.code)) || m[b.code] - m[a.code]);
  const flagged = ranked.filter((mc) => m[mc.code] >= 0.6 && tested[mc.code] > 0);
  const firm = flagged.filter((mc) => isFirm(mc.code));
  const lead = firm.length > 0 ? firm : flagged;
  const correctCount = session.responses.filter((r) => getItem(r.itemId).correctOptionId === r.optionId).length;

  const trail = (code: Code) =>
    session.profile.history
      .map((h) => ({
        title: getItem(h.itemId).title,
        source: h.source,
        before: Math.round(h.before[code] * 100),
        after: Math.round(h.after[code] * 100),
        about: getItem(h.itemId).relevant.includes(code),
      }))
      // every scenario that tests it, and anything else that moved it, so the last number is the one in the bar
      .filter((e) => e.before !== e.after || (e.about && e.source === "prediction"));

  const practice = (code: Code) => ITEMS.filter((i) => i.relevant.includes(code) && !answered.has(i.id)).map((i) => i.title);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="eyebrow">Your intuition profile · {count(session.responses.length, "prediction")}</p>
      <h1 className="mt-3 font-display text-[40px] font-extrabold uppercase leading-[1.15] sm:text-[56px]">
        {lead.length === 0 ? (
          <>Your intuitions look Newtonian so far.</>
        ) : (
          <>
            {firm.length > 0 ? "Worth upgrading" : "Worth another test"}: <mark className="bg-you px-1.5 text-ink [box-decoration-break:clone]">{lead[0].name}</mark>
            {lead.length > 1 && <> and {lead.length - 1} more</>}.
          </>
        )}
      </h1>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
        {correctCount} of {count(session.responses.length, "prediction")} matched what happened. The bars below are
        estimates of how likely you are to hold each intuition. They come from <em>which</em> paths you picked, how sure
        you were and the reasons you gave, not from a score.
      </p>
      {lead.length > 1 && (
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink">
          Start with the first one and ignore the rest for now. Open it below to see what physics says and which scenarios test it.
        </p>
      )}

      <ol className="mt-10 space-y-4">
        {ranked.map((mc, idx) => {
          const p = m[mc.code];
          const t = trail(mc.code);
          const prac = practice(mc.code);
          return (
            <li key={mc.code} className="card px-5 py-2">
              <div className="flex items-start gap-4">
                <span className={`mt-4 font-mono text-xs ${p >= 0.6 && tested[mc.code] > 0 ? "text-you-text" : "text-ink-3"}`}>{String(idx + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <IntuitionRow mc={mc} p={p} tested={tested[mc.code]} />
                  <details className="group pb-3">
                    <summary className="cursor-pointer list-none text-sm text-ink-2 hover:text-ink">
                      <span className="underline decoration-line-strong underline-offset-2">
                        {verdict(p, tested[mc.code])}
                        {t.length > 0 ? ` · ${count(t.length, "piece")} of evidence` : " · this is the assumed average"}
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
        <ConfirmButton question={`Erase ${count(session.responses.length, "prediction")}?`} confirmLabel="Erase" onConfirm={reset} className="btn-secondary">
          Start over
        </ConfirmButton>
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
