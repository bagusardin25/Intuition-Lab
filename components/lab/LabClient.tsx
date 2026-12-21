"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/components/sim/canvas";
import { Stage } from "@/components/sim/Stage";
import { ConfidencePicker } from "@/components/lab/ConfidencePicker";
import { LabIntro, ScenarioBrief } from "@/components/lab/ScenarioBrief";
import { CoachReply, CoachThinking, ExplainBox } from "@/components/lab/CoachPanel";
import { PredictionOptions } from "@/components/lab/PredictionOptions";
import { ProfileRail } from "@/components/lab/ProfileRail";
import { explain } from "@/lib/api";
import { FIRST_ITEM_ID, ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTIONS, priorMarginals } from "@/lib/data/misconceptions";
import { presentItem } from "@/lib/data/present";
import { DEFAULT_STOP, timesTested } from "@/lib/engine";
import { useHydrated, useLabSession, useOrderSeed } from "@/lib/session";
import type { Code, Confidence, ExplainResult, Marginals } from "@/lib/types";

type Phase = "predict" | "run" | "reveal";

interface CoachState {
  status: "idle" | "busy" | "done" | "skipped";
  explanation?: string;
  result?: ExplainResult;
  /** what the explanation changed in the profile */
  moves?: ProfileMove[];
}

interface ProfileMove {
  code: Code;
  from: number;
  to: number;
}

/** The biggest changes between two profiles, in whole percent. */
function profileMoves(before: Marginals, after: Marginals): ProfileMove[] {
  return (Object.keys(after) as Code[])
    .map((code) => ({ code, from: Math.round(before[code] * 100), to: Math.round(after[code] * 100) }))
    .filter((x) => Math.abs(x.to - x.from) >= 5)
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))
    .slice(0, 3);
}

export function LabClient() {
  const hydrated = useHydrated();
  const lab = useLabSession();
  const router = useRouter();

  const [currentId, setCurrentId] = useState<string | null>(null);
  const [checkpoint, setCheckpoint] = useState(false);
  const [keepGoing, setKeepGoing] = useState(false);
  const [phase, setPhase] = useState<Phase>("predict");
  const [choice, setChoice] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [itemStart, setItemStart] = useState<Marginals | null>(null);
  const [itemPredicted, setItemPredicted] = useState<Marginals | null>(null);
  const [coach, setCoach] = useState<CoachState>({ status: "idle" });
  const [introClosed, setIntroClosed] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  // Until the student acts, the item shown is derived from storage; run() freezes it in state.
  const resumeDone = currentId === null && !!lab.session?.done;
  const activeId = currentId ?? (hydrated && !resumeDone ? (lab.nextItemId ?? FIRST_ITEM_ID) : null);
  const showCheckpoint = checkpoint || (hydrated && resumeDone);

  const resetItemState = useCallback(() => {
    setPhase("predict");
    setChoice(null);
    setConfidence(null);
    setHover(null);
    setItemStart(null);
    setItemPredicted(null);
    setCoach({ status: "idle" });
  }, []);

  const orderSeed = useOrderSeed();
  const item = useMemo(() => (activeId ? presentItem(getItem(activeId), orderSeed) : null), [activeId, orderSeed]);
  const marginals = lab.session?.profile.marginals ?? priorMarginals();
  const shown = phase === "run" && itemStart ? itemStart : marginals;
  const answeredCount = lab.session?.responses.length ?? 0;
  const tested = useMemo(() => timesTested(ITEMS, lab.answered), [lab.answered]);
  const position = item ? (lab.answered.has(item.id) ? answeredCount : answeredCount + 1) : answeredCount;

  const run = () => {
    if (!item || !choice || !confidence) return;
    setCurrentId(item.id);
    const { before, after } = lab.recordPrediction(item.id, choice, confidence);
    setItemStart(before);
    setItemPredicted(after);
    setPhase("run");
  };

  const onRunDone = useCallback(() => {
    setPhase("reveal");
  }, []);

  // bring the outcome card into view without hiding the canvas more than needed
  useEffect(() => {
    if (phase !== "reveal") return;
    revealRef.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [phase, reduced]);

  const toTop = () => {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  };

  // what the prediction changed: shown in the outcome card and announced to screen readers
  const changes = useMemo(
    () => (phase === "reveal" && itemStart && itemPredicted ? profileMoves(itemStart, itemPredicted) : []),
    [phase, itemStart, itemPredicted],
  );
  const announce =
    phase !== "reveal"
      ? ""
      : changes.length
        ? `Profile updated. ${changes.map((x) => `${MISCONCEPTIONS[x.code].name}: ${x.from}% to ${x.to}%`).join(". ")}.`
        : "Profile updated.";

  const sendExplanation = async (text: string) => {
    if (!item || !choice || !confidence) return;
    setCoach({ status: "busy", explanation: text });
    const top = (Object.keys(marginals) as (keyof Marginals)[]).sort((a, b) => marginals[b] - marginals[a]).slice(0, 3);
    const result = await explain({
      itemId: item.id,
      optionId: choice,
      correctOptionId: item.correctOptionId,
      confidence,
      explanation: text,
      topHypotheses: top,
    });
    const change = lab.recordExplanation(item.id, text, result);
    setCoach({ status: "done", explanation: text, result, moves: change ? profileMoves(change.before, change.after) : [] });
  };

  const goNext = () => {
    const allDone = lab.answered.size >= ITEMS.length;
    if (allDone || (lab.stopSuggested && !keepGoing)) {
      setCheckpoint(true);
      return;
    }
    resetItemState();
    setCurrentId(lab.nextItemId);
    toTop();
  };

  const restart = () => {
    lab.reset();
    setKeepGoing(false);
    setCheckpoint(false);
    resetItemState();
    setCurrentId(FIRST_ITEM_ID);
    toTop();
  };

  if (!hydrated || (!item && !showCheckpoint)) {
    return <LabSkeleton />;
  }

  if (showCheckpoint || !item) {
    const remaining = ITEMS.length - lab.answered.size;
    const codes = Object.keys(marginals) as (keyof Marginals)[];
    const uncertain = codes.filter((c) => marginals[c] > 0.2 && marginals[c] < 0.8).length;
    const flagged = codes.filter((c) => marginals[c] >= 0.6).sort((x, y) => marginals[y] - marginals[x]);
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="self-start rounded-[var(--radius-card)] bg-stage p-6 text-flash sm:p-8">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-stage-text">Profile ready · {answeredCount} predictions</p>
            <h1 className="mt-3 font-display text-[44px] font-extrabold uppercase leading-[0.95] sm:text-[56px]">Your intuitions have a shape.</h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-stage-text">
              {uncertain === 0
                ? `After ${answeredCount} predictions the lab is fairly confident about every intuition.`
                : `After ${answeredCount} predictions, ${uncertain} intuition${uncertain > 1 ? "s are" : " is"} still uncertain — keep going to sharpen ${uncertain > 1 ? "them" : "it"}, or see what the lab found so far.`}
            </p>
            {flagged.length > 0 && (
              <div className="mt-6">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-stage-text">Worth a closer look</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {flagged.map((c) => (
                    <li key={c} className="chip h-7 bg-you px-2.5 text-[13px] font-semibold text-ink">
                      {MISCONCEPTIONS[c].name}
                      <span className="font-mono text-[11px]">{Math.round(marginals[c] * 100)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                className="btn-flash"
                onClick={() => {
                  lab.finish();
                  router.push("/profile");
                }}
              >
                See my profile
              </button>
              {remaining > 0 && (
                <button
                  className="btn border border-stage-line text-flash hover:border-flash"
                  onClick={() => {
                    lab.resume();
                    setKeepGoing(true);
                    setCheckpoint(false);
                    resetItemState();
                    setCurrentId(lab.nextItemId);
                  }}
                >
                  Keep going ({remaining} left)
                </button>
              )}
              <button className="btn text-stage-text hover:text-flash" onClick={restart}>
                Start over
              </button>
            </div>
          </section>
          <ProfileRail marginals={marginals} answered={answeredCount} tested={tested} />
        </div>
      </main>
    );
  }

  const chosen = item.options.find((o) => o.id === choice);
  const correct = choice === item.correctOptionId;
  const diagnosed = !correct && chosen ? chosen.signature.map((c) => MISCONCEPTIONS[c]) : [];
  const planned = position <= DEFAULT_STOP.maxItems ? DEFAULT_STOP.maxItems : ITEMS.length;

  const explained = coach.status === "done" || coach.status === "skipped";

  const outcome = phase === "reveal" && (
    <div className="space-y-5">
      <div ref={revealRef} className="card scroll-mb-6 scroll-mt-20 border-l-4 p-5" style={{ borderLeftColor: correct ? "var(--color-ink)" : "var(--color-you)" }}>
        <p className="font-display text-[22px] font-extrabold uppercase leading-tight tracking-tight">
          {correct ? "Your intuition matched what happened." : "Surprise — here’s what actually happened."}
        </p>
        <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">{item.outcome}</p>
        <p className="mt-2 text-[13.5px] text-ink-3">{item.brief.read}</p>
        {diagnosed.length > 0 && (
          <p className="mt-3 text-sm text-ink-2">
            Your prediction fits the intuition{" "}
            {diagnosed.map((d, i) => (
              <span key={d.code}>
                {i > 0 && " and "}
                <span className="font-medium text-you-text">“{d.name}”</span> <span className="font-mono text-[11px] text-ink-3">{d.fciRef}</span>
              </span>
            ))}
            .
          </p>
        )}
        {changes.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-2" aria-hidden="true">
            <li className="eyebrow self-center">Profile</li>
            {changes.map((x) => (
              <li key={x.code}>
                {MISCONCEPTIONS[x.code].name}{" "}
                <span className={`font-mono ${x.to > x.from ? "text-you-text" : "text-ink-3"}`}>
                  {x.from}% → {x.to}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {coach.status === "idle" && (
        <ExplainBox
          prompt={correct ? "Nice. In one sentence: why does it happen that way?" : `In one sentence: why did you expect “${chosen?.label.toLowerCase()}”?`}
          busy={false}
          onSubmit={sendExplanation}
          onSkip={() => setCoach({ status: "skipped" })}
        />
      )}
      {coach.status === "busy" && (
        <>
          <div className="ml-auto max-w-[92%] rounded-[var(--radius-card)] rounded-br-sm border border-ink/20 bg-you-wash px-4 py-2.5 text-[15px]">{coach.explanation}</div>
          <CoachThinking />
        </>
      )}
      {coach.status === "done" && coach.result && coach.explanation && <CoachReply result={coach.result} explanation={coach.explanation} moves={coach.moves ?? []} />}
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-5 sm:px-6 sm:pt-6">
      {answeredCount === 0 && phase === "predict" && !introClosed && <LabIntro onClose={() => setIntroClosed(true)} />}

      {/* top band: what is being simulated */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-start lg:gap-8">
        <section aria-labelledby="scenario-title" className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow">
              Scenario {position}
              <span className="text-ink-3/70"> / up to {planned}</span> · {item.view === "top" ? "top view" : "side view"}
            </p>
            <div className="flex items-center gap-2">
              <ol className="hidden items-center gap-1 sm:flex" aria-label="Progress">
                {Array.from({ length: planned }).map((_, i) => (
                  <li
                    key={i}
                    className={`h-1.5 w-5 rounded-[1px] ${i < position - (phase === "predict" ? 1 : 0) ? "bg-ink" : i === position - 1 ? "bg-you" : "bg-line-strong/40"}`}
                  />
                ))}
              </ol>
              <button className="btn-ghost h-8 px-2 text-xs" onClick={restart}>
                Restart
              </button>
            </div>
          </div>
          <h1 id="scenario-title" ref={headingRef} tabIndex={-1} className="mt-1.5 font-display text-[40px] font-extrabold uppercase leading-[0.95] tracking-tight focus:outline-none sm:text-[48px]">
            {item.title}
          </h1>
          <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-ink-2">{item.prompt}</p>
          <p className="mt-1.5 text-[16px] font-semibold text-ink">
            <span className="mr-2 inline-block rounded-[2px] bg-you px-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink align-[2px]">Predict</span>
            {item.question}
          </p>
        </section>
        <ScenarioBrief item={item} />
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <div className="min-w-0">
          <Stage
            key={`${item.id}-${phase}`}
            item={item}
            phase={phase}
            choice={choice}
            hover={phase === "predict" ? hover : null}
            onRunDone={onRunDone}
            showPhysics={explained}
          >
            {outcome}
          </Stage>

          {phase === "run" && (
            <p className="mt-4 font-mono text-[12px] uppercase tracking-[0.08em] text-ink-2" role="status">
              Running the real physics — watch the plate and the graph…
            </p>
          )}

          {phase === "reveal" && explained && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-ink-3">
                {coach.status === "done" ? "Think about the coach’s question — the next scenario tests a related idea." : "Explaining helps the idea stick, but skipping is fine."}
              </p>
              <button className="btn-primary" onClick={goNext} autoFocus>
                {lab.stopSuggested && !keepGoing ? "See what we found" : "Next scenario →"}
              </button>
            </div>
          )}
        </div>

        <aside className="min-w-0 space-y-5" aria-label={phase === "predict" ? "Your prediction" : "Your intuition profile"}>
          {phase === "predict" && (
            <div className="space-y-4 lg:sticky lg:top-[72px]">
              <PredictionOptions item={item} value={choice} onChange={setChoice} onHover={setHover} />
              <ConfidencePicker value={confidence} onChange={setConfidence} />
              <button className="btn-primary h-12 w-full text-[16px]" disabled={!choice || !confidence} onClick={run}>
                Run the real physics ▶
              </button>
              {(!choice || !confidence) && <p className="text-xs text-ink-3">Pick what happens next and how sure you are. The option you pick (or hover) is drawn on the plate.</p>}
            </div>
          )}
          <div className={phase === "predict" ? "hidden lg:block" : ""}>
            <ProfileRail marginals={shown} previous={phase === "reveal" ? itemStart : null} answered={answeredCount} tested={tested} />
            <p className="mt-3 px-1 text-xs text-ink-3">
              New here?{" "}
              <Link href="/method" className="underline underline-offset-2 hover:text-ink">
                How the lab decides what to ask next
              </Link>
              .
            </p>
          </div>
        </aside>
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </main>
  );
}

function LabSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6" aria-busy="true">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <div className="h-3 w-40 animate-pulse bg-surface-2" />
          <div className="h-10 w-72 animate-pulse bg-surface-2" />
          <div className="aspect-[1.6] max-h-[430px] w-full animate-pulse rounded-[var(--radius-card)] bg-stage" />
        </div>
        <div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />
      </div>
    </main>
  );
}
