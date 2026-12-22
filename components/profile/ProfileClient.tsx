"use client";

import Link from "next/link";
import { IntuitionRow, testNote } from "@/components/profile/IntuitionRow";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ButtonLink, Card } from "@/components/ui";
import { ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { timesTested } from "@/lib/engine";
import { opened, retests, statuses, type Status } from "@/lib/guess";
import { useHydrated, useLabSession } from "@/lib/session";
import { answeredIds, isReady } from "@/lib/session-state";
import { count } from "@/lib/text";
import type { Code, Session } from "@/lib/types";

const ORDER: Status[] = ["confirmed", "suspected", "no sign", "cleared"];

export function ProfileClient() {
  const hydrated = useHydrated();
  const { session, reset } = useLabSession();

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6" aria-busy="true">
        <div className="h-10 w-64 animate-pulse rounded-control bg-surface-2" />
        <div className="mt-6 h-96 animate-pulse rounded-card bg-surface-2" />
      </main>
    );
  }

  if (!session || session.responses.length === 0) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6">
        <p className="eyebrow">Your profile</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Nothing to show yet.</h1>
        <p className="mt-4 max-w-lg text-[17px] text-ink-2">
          Your profile is built from your predictions. Make a few in the lab first.
        </p>
        <ButtonLink href="/lab" className="mt-7">
          Start the lab
        </ButtonLink>
      </main>
    );
  }

  return <ProfileView session={session} onReset={reset} />;
}

/** Everything once the lab is over. Before that only the intuitions the student has already read about. */
export function ProfileView({ session, onReset }: { session: Session; onReset: () => void }) {
  const m = session.profile.marginals;
  const status = statuses(session);
  const newTests = retests(session);
  const answered = answeredIds(session);
  const tested = timesTested(ITEMS, answered);
  const ready = isReady(session);
  const known = new Set(opened(session).map((x) => x.code));
  const ranked = MISCONCEPTION_LIST.filter((mc) => ready || known.has(mc.code)).sort(
    (a, b) => ORDER.indexOf(status[a.code]) - ORDER.indexOf(status[b.code]) || m[b.code] - m[a.code],
  );
  const confirmed = ranked.filter((mc) => status[mc.code] === "confirmed");
  const suspected = ranked.filter((mc) => status[mc.code] === "suspected").length;
  const predictions = count(session.responses.length, "prediction");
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
      <p className="eyebrow">Your intuition profile after {predictions}</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
        {!ready ? (
          "Your profile opens after the last scenario."
        ) : confirmed.length > 0 ? (
          <>
            Worth upgrading: <mark className="marker marker-draw">{confirmed[0].name}</mark>
            {confirmed.length > 1 && <> and {confirmed.length - 1} more</>}.
          </>
        ) : suspected > 0 ? (
          `${count(suspected, "intuition")} suspected, not confirmed yet.`
        ) : (
          "Your intuitions look Newtonian so far."
        )}
      </h1>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
        {correctCount} of {predictions} matched what happened.{" "}
        {ready ? (
          <>
            The bars below are estimates of how likely you are to hold each intuition. They come from <em>which</em> paths you picked, how sure you were and
            the reasons you gave, not from a score.
          </>
        ) : (
          <>
            Reading the rest now could change your next answers.
            {ranked.length > 0 && " Below is what the lab has already told you."}
          </>
        )}
      </p>
      {ready && confirmed.length > 1 && (
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink">
          Start with the first one and ignore the rest for now. Open it below to see what physics says and which scenarios test it.
        </p>
      )}

      <ol className="mt-10 space-y-4">
        {ranked.map((mc) => {
          const s = status[mc.code];
          const t = trail(mc.code);
          const prac = practice(mc.code);
          return (
            <Card as="li" key={mc.code} className="px-4 py-2 sm:px-5">
              <IntuitionRow mc={mc} p={m[mc.code]} status={s} tested={tested[mc.code]} note={testNote(newTests[mc.code], s)} />
              <details className="group pb-1">
                <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-ink-2 hover:text-ink">
                  <span className="underline decoration-line-strong underline-offset-2">{t.length > 0 ? `${count(t.length, "piece")} of evidence` : "This is the assumed average"}</span>
                </summary>
                <div className="space-y-3 border-t border-line py-3">
                  {t.length > 0 && (
                    <ul className="space-y-1 text-sm text-ink-2">
                      {t.map((e, i) => (
                        <li key={i}>
                          {e.source === "prediction" ? "Prediction" : "Explanation"} in <span className="text-ink">{e.title}</span>
                          {s !== "cleared" && (
                            <>
                              :{" "}
                              <span className="whitespace-nowrap font-mono text-xs">
                                {e.before}% → {e.after}%
                              </span>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {(s === "confirmed" || s === "suspected") && (
                    <p className="text-sm leading-relaxed text-ink">
                      <span className="font-medium">What physics says: </span>
                      {mc.newtonian}
                    </p>
                  )}
                  {prac.length > 0 && <p className="text-sm text-ink-3">Not used in your session, but also about this: {prac.join(", ")}.</p>}
                  <p className="text-[13px] text-ink-3">{mc.fciRef}. Hestenes, Wells &amp; Swackhamer (1992), Table II</p>
                </div>
              </details>
            </Card>
          );
        })}
      </ol>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t-2 border-ink/10 pt-6">
        <ButtonLink href="/lab">Back to the lab</ButtonLink>
        {/* in the test with real people the file is saved, and the session erased, in the lab */}
        {!session.study && (
          <ConfirmButton question={`Erase ${predictions}?`} confirmLabel="Erase" onConfirm={onReset} variant="secondary">
            Start over
          </ConfirmButton>
        )}
        <p className="w-full text-sm text-ink-3 sm:ml-auto sm:w-auto">
          Estimates start from assumed averages and use a simple model:{" "}
          <Link href="/method#limits" className="underline underline-offset-2 hover:text-ink">
            see its limits
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
