"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfirmButton } from "@/components/ConfirmButton";
import { usePrefersReducedMotion } from "@/components/sim/canvas";
import { Stage } from "@/components/sim/Stage";
import { ConfidencePicker } from "@/components/lab/ConfidencePicker";
import { LabIntro, ScenarioBrief } from "@/components/lab/ScenarioBrief";
import { CoachBubble, CoachReply, CoachThinking, ExplainBox, StudentBubble } from "@/components/lab/CoachPanel";
import { PredictionOptions } from "@/components/lab/PredictionOptions";
import { ProfileRail } from "@/components/lab/ProfileRail";
import { closeWith, explain } from "@/lib/api";
import { ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTIONS, priorMarginals } from "@/lib/data/misconceptions";
import { presentItem } from "@/lib/data/present";
import { DEFAULT_STOP, timesTested } from "@/lib/engine";
import { useHydrated, useLabSession, useOrderSeed } from "@/lib/session";
import { answeredIds } from "@/lib/session-state";
import { count } from "@/lib/text";
import type { Code, Confidence, HistoryEntry, Marginals } from "@/lib/types";

interface ProfileMove {
  code: Code;
  from: number;
  to: number;
}

/** The biggest changes one piece of evidence made to the profile, in whole percent. */
function profileMoves(h: HistoryEntry | undefined): ProfileMove[] {
  if (!h) return [];
  return (Object.keys(h.after) as Code[])
    .map((code) => ({ code, from: Math.round(h.before[code] * 100), to: Math.round(h.after[code] * 100) }))
    .filter((x) => Math.abs(x.to - x.from) >= 5)
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))
    .slice(0, 3);
}

/** Sticky header plus a little air. */
const TOP = 68;

/** Scrolls only as far as needed. "top" puts the element under the header; "fit" just makes it visible. */
function bringIntoView(el: HTMLElement | null, how: "top" | "fit", behavior: ScrollBehavior) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const fits = r.height <= window.innerHeight - TOP - 12;
  if (how === "fit" && r.top >= TOP && r.bottom <= window.innerHeight - 12) return;
  window.scrollBy({ top: how === "top" || r.top < TOP || !fits ? r.top - TOP : r.bottom - window.innerHeight + 12, behavior });
}

/** How long the finished run stays untouched before the page may move to the question under it. */
const HOLD_MS = 1200;

export function LabClient() {
  const hydrated = useHydrated();
  const lab = useLabSession();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();

  // Only what the session does not know yet lives here. Everything after a prediction is read from the session, so a
  // reload, or a visit to another page, comes back to the same step.
  const [draft, setDraft] = useState<{ itemId: string; choice: string | null; confidence: Confidence | null } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<{ itemId: string; text: string } | null>(null);
  const [introClosed, setIntroClosed] = useState(false);

  const { session } = lab;
  const open = session?.open ?? null;
  const response = session?.responses.find((r) => r.itemId === open);
  const checkpoint = !response && lab.checkpoint;
  const activeId = response ? response.itemId : lab.nextItemId;
  const orderSeed = useOrderSeed();
  const item = useMemo(() => (hydrated && activeId ? presentItem(getItem(activeId), orderSeed) : null), [hydrated, activeId, orderSeed]);

  const phase = !response ? "predict" : running === response.itemId ? "run" : "reveal";
  const step = response?.step ?? "reason";
  const mine = draft && draft.itemId === activeId ? draft : null;
  const choice = response?.optionId ?? mine?.choice ?? null;
  const confidence = response?.confidence ?? mine?.confidence ?? null;

  const evidence = (source: HistoryEntry["source"]) => session?.profile.history.findLast((h) => h.itemId === open && h.source === source);
  const fromChoice = evidence("prediction");
  const fromReason = response?.explain ? evidence("explanation") : undefined;
  const marginals = session?.profile.marginals ?? priorMarginals();
  // The change stays hidden until the reason is in: naming the intuition would suggest what to write.
  const unveiled = phase === "reveal" && step !== "reason";
  const shown: Marginals = response && !unveiled && fromChoice ? fromChoice.before : marginals;
  const tested = useMemo(() => {
    const ids = answeredIds(session);
    if (open && !unveiled) ids.delete(open);
    return timesTested(ITEMS, ids);
  }, [session, open, unveiled]);

  // ---- where to look next
  const headingRef = useRef<HTMLHeadingElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const talkRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const goal = useRef<"plate" | "question" | "answer" | null>(null);
  useEffect(() => {
    const target = goal.current;
    if (target === "question" && phase === "run") return; // without animation the run ends before this render does
    goal.current = null;
    const behavior = reduced ? "auto" : "smooth";
    if (target === "plate") bringIntoView(plateRef.current, "top", behavior);
    if (target === "answer") {
      answerRef.current?.focus({ preventScroll: true });
      bringIntoView(answerRef.current, "fit", behavior);
    }
    if (target === "question") {
      if (reduced) bringIntoView(plateRef.current, "top", behavior);
      const timer = setTimeout(() => bringIntoView(talkRef.current, "fit", behavior), HOLD_MS);
      return () => clearTimeout(timer);
    }
  }, [phase, step, activeId, reduced]);

  const pick = (change: { choice?: string; confidence?: Confidence }) => {
    if (item) setDraft({ itemId: item.id, choice, confidence, ...change });
  };

  const run = () => {
    if (!item || !choice || !confidence) return;
    goal.current = "plate";
    lab.predict(item.id, choice, confidence);
    setHover(null);
    setRunning(item.id);
  };

  const onRunDone = useCallback(() => {
    goal.current = "question";
    setRunning(null);
  }, []);

  const sendReason = async (text: string) => {
    if (!item || !response || !session) return;
    setWaiting({ itemId: item.id, text });
    const top = (Object.keys(marginals) as Code[]).sort((a, b) => marginals[b] - marginals[a]).slice(0, 3);
    const result = await explain({
      itemId: item.id,
      optionId: response.optionId,
      correctOptionId: item.correctOptionId,
      confidence: response.confidence,
      explanation: text,
      topHypotheses: top,
    });
    goal.current = "answer";
    lab.explained(session.id, item.id, text, result);
    setWaiting(null);
  };

  const sendAnswer = async (text: string) => {
    if (!item || !response?.explain || !response.explanation || !session) return;
    setWaiting({ itemId: item.id, text });
    const { reply } = await closeWith({
      itemId: item.id,
      optionId: response.optionId,
      explanation: response.explanation,
      question: response.explain.followUp,
      answer: text,
    });
    goal.current = "answer";
    lab.answered(session.id, item.id, text, reply);
    setWaiting(null);
  };

  const showPhysics = () => {
    if (!item) return;
    goal.current = "answer";
    lab.showPhysics(item.id);
  };

  const toTop = () => {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  };

  const goNext = () => {
    lab.next();
    toTop();
  };

  const restart = () => {
    setDraft(null);
    setRunning(null);
    setWaiting(null);
    lab.reset();
    toTop();
  };

  const restartButton = (label: string, className: string) => (
    <ConfirmButton question={`Erase ${count(lab.count, "prediction")}?`} confirmLabel="Erase" onConfirm={restart} skip={lab.count === 0} className={className}>
      {label}
    </ConfirmButton>
  );

  if (!hydrated || (!item && !checkpoint)) {
    return <LabSkeleton />;
  }

  if (checkpoint || !item) {
    const codes = Object.keys(marginals) as Code[];
    const uncertain = codes.filter((c) => marginals[c] > DEFAULT_STOP.lo && marginals[c] < DEFAULT_STOP.hi).length;
    const flagged = codes.filter((c) => marginals[c] >= 0.6 && tested[c] > 0).sort((x, y) => marginals[y] - marginals[x]);
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="self-start rounded-[var(--radius-card)] bg-stage p-6 text-flash sm:p-8">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-stage-text">Profile ready · {count(lab.count, "prediction")}</p>
            <h1 ref={headingRef} tabIndex={-1} className="mt-3 font-display text-[44px] font-extrabold uppercase leading-[0.95] focus:outline-none sm:text-[56px]">
              Your intuitions have a shape.
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-stage-text">
              {uncertain === 0
                ? `${count(lab.count, "prediction")} gave a clear picture of every intuition.`
                : `After ${count(lab.count, "prediction")}, ${count(uncertain, "intuition")} ${uncertain > 1 ? "are" : "is"} still uncertain.`}{" "}
              {lab.remaining > 0 && `You can see your profile now, or do more of the ${ITEMS.length} scenarios to sharpen it.`}
            </p>
            {flagged.length > 0 && (
              <div className="mt-6">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-stage-text">Worth a closer look</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {flagged.map((c) => (
                    <li key={c} className={`chip h-7 px-2.5 text-[13px] font-semibold ${tested[c] < 2 ? "border border-you text-you" : "bg-you text-ink"}`}>
                      {MISCONCEPTIONS[c].name}
                      <span className="font-mono text-[11px]">{Math.round(marginals[c] * 100)}%</span>
                      {tested[c] < 2 && <span className="text-[11px] font-medium">tested once</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                className="btn-flash"
                onClick={() => {
                  lab.finish();
                  router.push("/profile");
                }}
              >
                See my profile
              </button>
              {lab.remaining > 0 && (
                <button
                  className="btn border border-stage-line text-flash hover:border-flash"
                  onClick={() => {
                    lab.keepGoing();
                    toTop();
                  }}
                >
                  Keep going ({count(lab.remaining, "more scenario")})
                </button>
              )}
              {restartButton("Start over", "btn text-stage-text hover:text-flash")}
            </div>
          </section>
          <ProfileRail marginals={marginals} answered={lab.count} tested={tested} />
        </div>
      </main>
    );
  }

  const chosen = item.options.find((o) => o.id === choice);
  const correct = choice === item.correctOptionId;
  const diagnosed = !correct && chosen ? chosen.signature.map((c) => MISCONCEPTIONS[c].name) : [];
  const position = response ? lab.count : lab.count + 1;
  const planned = position <= DEFAULT_STOP.maxItems ? DEFAULT_STOP.maxItems : ITEMS.length;
  const choiceMoves = profileMoves(fromChoice);
  const reasonMoves = profileMoves(fromReason);
  const busy = waiting?.itemId === item.id ? waiting : null;

  const announce =
    phase !== "reveal"
      ? ""
      : step === "reason"
        ? `The run is finished. Your prediction ${correct ? "matched" : "did not match"} what happened.`
        : step === "physics" && choiceMoves.length > 0
          ? `Profile updated. ${choiceMoves.map((x) => `${MISCONCEPTIONS[x.code].name}: ${x.from}% to ${x.to}%`).join(". ")}.`
          : "";

  const verdictLine = (
    <div className="card border-l-4 px-4 py-3" style={{ borderLeftColor: correct ? "var(--color-ink)" : "var(--color-you)" }}>
      <p className="font-display text-[22px] font-extrabold uppercase leading-tight tracking-tight">{correct ? "Your prediction matched." : "Surprise: not what you predicted."}</p>
      <p className="mt-1 text-[13.5px] leading-snug text-ink-2">
        You picked “{chosen?.label}”.{!correct && item.traced.length > 0 && !item.sim.forcesAreTheQuestion && " Amber is your prediction, white is what happened."}
      </p>
    </div>
  );

  const conversation = phase === "reveal" && (
    <div className="space-y-4">
      {step === "reason" && (
        <div ref={talkRef} className="space-y-4">
          {verdictLine}
          {!busy && (
            <ExplainBox
              key="reason"
              prompt={correct ? "In one sentence: why does it happen that way?" : "In one sentence: why did you expect that?"}
              placeholder="I think it… because…"
              note="An AI coach (Claude) reads this, in any language. Leave out names and personal details."
              sendLabel="Ask the coach"
              skipLabel="Skip"
              minLength={8}
              onSubmit={sendReason}
              onSkip={showPhysics}
            />
          )}
          {busy && (
            <>
              <StudentBubble>{busy.text}</StudentBubble>
              <CoachThinking>Reading your reasoning…</CoachThinking>
            </>
          )}
        </div>
      )}

      {step !== "reason" && (
        <>
          {verdictLine}
          {response?.explain && response.explanation && (
            <div ref={step === "coach" ? answerRef : undefined} tabIndex={-1} className="space-y-3 focus:outline-none">
              <StudentBubble>{response.explanation}</StudentBubble>
              <CoachReply result={response.explain} moves={reasonMoves} />
              {step === "coach" && !busy && (
                <ExplainBox
                  key="answer"
                  prompt="Your answer"
                  placeholder="Try it in one sentence…"
                  sendLabel="Answer"
                  skipLabel="Show the physics"
                  minLength={2}
                  onSubmit={sendAnswer}
                  onSkip={showPhysics}
                />
              )}
              {step === "coach" && busy && (
                <>
                  <StudentBubble>{busy.text}</StudentBubble>
                  <CoachThinking>Reading your answer…</CoachThinking>
                </>
              )}
            </div>
          )}
        </>
      )}

      {step === "physics" && (
        <div ref={answerRef} tabIndex={-1} className="space-y-4 focus:outline-none">
          {response?.answer && response.closing && (
            <div className="space-y-3">
              <StudentBubble>{response.answer}</StudentBubble>
              <CoachBubble>{response.closing}</CoachBubble>
            </div>
          )}
          <section className="card p-4" aria-labelledby="outcome-title">
            <h2 id="outcome-title" className="eyebrow">
              What happened, and why
            </h2>
            <p className="mt-2 text-[15.5px] leading-relaxed text-ink">{item.outcome}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-3">{item.brief.read}</p>
            {diagnosed.length > 0 && (
              <p className="mt-3 text-sm text-ink-2">
                Your prediction fits the intuition{" "}
                {diagnosed.map((name, i) => (
                  <span key={name}>
                    {i > 0 && " and "}
                    <span className="font-medium text-you-text">“{name}”</span>
                  </span>
                ))}
                .
              </p>
            )}
            {choiceMoves.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-2" aria-hidden="true">
                <li className="eyebrow self-center">From your prediction</li>
                {choiceMoves.map((x) => (
                  <li key={x.code}>
                    {MISCONCEPTIONS[x.code].name}{" "}
                    <span className={`font-mono ${x.to > x.from ? "text-you-text" : "text-ink-3"}`}>
                      {x.from}% → {x.to}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 text-sm leading-snug text-ink-3">{lab.checkpoint ? "That is enough for a first profile." : "The next scenario is chosen from your answers so far."}</p>
            <button className="btn-primary" onClick={goNext}>
              {lab.checkpoint ? "See what we found" : "Next scenario →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const profile = (
    <>
      <ProfileRail marginals={shown} previous={unveiled ? fromChoice?.before : null} answered={response && !unveiled ? lab.count - 1 : lab.count} tested={tested} />
      <p className="mt-3 px-1 text-xs text-ink-3">
        New here?{" "}
        <Link href="/method" className="underline underline-offset-2 hover:text-ink">
          How the lab decides what to ask next
        </Link>
        .
      </p>
    </>
  );

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-5 sm:px-6 sm:pt-6">
      {lab.count === 0 && phase === "predict" && !introClosed && <LabIntro onClose={() => setIntroClosed(true)} />}

      {/* top band: what is being simulated */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-start lg:gap-8">
        <section aria-labelledby="scenario-title" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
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
              {restartButton("Restart", "btn-ghost h-8 px-2 text-xs")}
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

      {/* One column on a phone: plate, then choices or conversation, then readouts, numbers and profile. */}
      <div className="mt-5 grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-8">
        <Stage
          key={`${item.id}-${phase}`}
          item={item}
          phase={phase}
          choice={choice}
          hover={phase === "predict" ? hover : null}
          onRunDone={onRunDone}
          showPhysics={step === "physics"}
          plateRef={plateRef}
        />

        <aside
          className={`order-2 min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 ${phase === "run" ? "" : "mt-5"}`}
          aria-label={phase === "predict" ? "Your prediction" : "Your result"}
        >
          {phase === "predict" && (
            <div className="space-y-4">
              <PredictionOptions item={item} value={choice} onChange={(id) => pick({ choice: id })} onHover={setHover} />
              <ConfidencePicker value={confidence} onChange={(v) => pick({ confidence: v })} />
              <button className="btn-primary h-12 w-full text-[16px]" disabled={!choice || !confidence} onClick={run}>
                Run the real physics ▶
              </button>
              {(!choice || !confidence) && <p className="text-xs text-ink-3">Pick what happens next and how sure you are. The option you pick is drawn on the plate.</p>}
            </div>
          )}
          {conversation}
          <div className={`hidden lg:block ${phase === "run" ? "" : "mt-6"}`}>{profile}</div>
        </aside>

        <div className="order-5 mt-6 min-w-0 lg:hidden">{profile}</div>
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
