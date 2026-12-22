"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Checkpoint } from "@/components/lab/Checkpoint";
import { EMPTY_DRAFT, Scenario, viewOf, type Draft } from "@/components/lab/Scenario";
import { StudyConsent, StudyExport } from "@/components/lab/Study";
import { usePrefersReducedMotion } from "@/components/sim/canvas";
import { closeWith, explain } from "@/lib/api";
import { getItem } from "@/lib/data/items";
import { presentItem } from "@/lib/data/present";
import { useHydrated, useLabSession, useOrderSeed } from "@/lib/session";
import { invites } from "@/lib/study/export";
import { count } from "@/lib/text";

/** Runs the lab: which scenario and step are on screen, the calls to the coach, and where the focus goes. */
export function LabClient() {
  const hydrated = useHydrated();
  const lab = useLabSession();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const orderSeed = useOrderSeed();
  const link = useSearchParams().get("study");

  // Only what the session does not know yet lives here. Everything after the answer is locked is read from the session,
  // so a reload, or a visit to another page, comes back to the same step.
  const [saved, setSaved] = useState<{ itemId: string; draft: Draft } | null>(null);
  const [ran, setRan] = useState<string | null>(null);

  const { session } = lab;
  const study = session?.study;
  const invited = hydrated && invites(link, session);
  const { itemId: activeId, response } = lab.onScreen;
  const draft = saved && saved.itemId === activeId ? saved.draft : EMPTY_DRAFT;
  const view = viewOf(response, draft);
  const item = useMemo(() => (hydrated && activeId ? presentItem(getItem(activeId), orderSeed) : null), [hydrated, activeId, orderSeed]);

  // The coach reads the reason while the run plays: once per answer, and again after a reload if no reply was stored.
  const asked = useRef("");
  const { explained } = lab;
  useEffect(() => {
    if (!session || !item || !response?.explanation || response.explain) return;
    const key = `${session.id}:${item.id}`;
    if (asked.current === key) return;
    asked.current = key;
    explain({
      itemId: item.id,
      optionId: response.optionId,
      correctOptionId: item.correctOptionId,
      confidence: response.confidence,
      explanation: response.explanation,
    }).then((result) => explained(session.id, item.id, result));
  }, [session, item, response, explained]);

  // Every step is a screen of its own: start at its top, with the focus on it. The lesson and the explanation open under the result.
  const screen = !hydrated ? null : invited ? "consent" : lab.ready ? "ready" : `${activeId}:${view}`;
  const shown = useRef(screen);
  useEffect(() => {
    const first = shown.current === null;
    if (shown.current === screen) return;
    shown.current = screen;
    if (first) return;
    const now = document.getElementById("now");
    now?.focus({ preventScroll: true });
    if (view === "lesson" || view === "explained") now?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
    else window.scrollTo(0, 0);
  }, [screen, view, reduced]);

  const clear = () => {
    setSaved(null);
    setRan(null);
  };
  // Someone who takes part in the test cannot begin again: they know the answers by then. They can stop, and still save their file.
  const restart =
    lab.count > 0 &&
    (study && !lab.ready ? (
      <ConfirmButton question="Stop the test here?" confirmLabel="Stop" keepLabel="Go on" onConfirm={lab.finish} variant="ghost">
        Stop
      </ConfirmButton>
    ) : (
      <ConfirmButton
        question={`${study && !study.saved ? "The file is not saved yet. " : ""}Erase ${count(lab.count, "prediction")}?`}
        confirmLabel="Erase"
        onConfirm={() => {
          clear();
          lab.reset();
          if (study) router.replace(`/lab?study=${study.trial ? "trial" : "1"}`);
        }}
        variant="ghost"
      >
        {study ? "Next person" : lab.ready ? "Start over" : "Restart"}
      </ConfirmButton>
    ));

  if (invited) {
    const trial = link === "trial";
    return (
      <StudyConsent
        trial={trial}
        stored={lab.count}
        onAgree={() => {
          clear();
          lab.join(trial);
        }}
      />
    );
  }
  if (session && lab.ready) {
    return (
      <Checkpoint
        session={session}
        onFinish={() => {
          lab.finish();
          router.push("/profile");
        }}
        restart={restart}
        study={study && <StudyExport session={session} onSaved={lab.saved} />}
      />
    );
  }
  if (!item) return <LabSkeleton />;

  return (
    <Scenario
      key={item.id}
      item={item}
      session={session}
      draft={draft}
      ran={ran === item.id}
      restart={restart}
      onDraft={(change) => setSaved({ itemId: item.id, draft: { ...draft, ...change } })}
      onLock={(reason) => draft.choice && draft.confidence && lab.predict(item.id, draft.choice, draft.confidence, reason)}
      onRan={() => setRan(item.id)}
      // the result belongs to what is on screen, every later step to the scenario, also when its new test is on screen
      onStep={(step) => lab.goTo(step === "reveal" ? item.id : (session?.open ?? item.id), step)}
      onTried={lab.tried}
      onAnswer={async (answer) => {
        if (!session || !response?.explain || !response.explanation) return;
        const { reply } = await closeWith({
          itemId: item.id,
          optionId: response.optionId,
          explanation: response.explanation,
          question: response.explain.followUp,
          answer,
        });
        lab.answered(session.id, item.id, answer, reply);
      }}
      onNext={lab.next}
    />
  );
}

export function LabSkeleton() {
  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pt-2 sm:px-6 lg:pt-3" aria-busy="true">
      <div className="h-11 w-60 animate-pulse rounded-control bg-surface-2" />
      <div className="mt-24 grid gap-8 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="aspect-[1.6] max-h-[430px] w-full animate-pulse rounded-card bg-stage" />
        <div className="h-80 animate-pulse rounded-card bg-surface-2" />
      </div>
    </main>
  );
}
