"use client";

import { Play } from "lucide-react";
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
import { BottomBar, Button, Card, TopBar, type ButtonVariant } from "@/components/ui";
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

const STEPS: [string, string, string, string] = ["Predict", "Watch", "Explain", "Physics"];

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

  const restartButton = (label: string, variant: ButtonVariant) => (
    <ConfirmButton question={`Erase ${count(lab.count, "prediction")}?`} confirmLabel="Erase" onConfirm={restart} skip={lab.count === 0} variant={variant}>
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
          <section className="self-start rounded-card bg-stage p-6 text-flash sm:p-8">
            <p className="text-sm font-semibold text-stage-text">Profile ready after {count(lab.count, "prediction")}</p>
            <h1 ref={headingRef} tabIndex={-1} className="mt-2 font-display text-4xl font-extrabold leading-[1.05] tracking-tight focus:outline-none sm:text-5xl">
              Your intuitions have a shape.
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-stage-text">
              {uncertain === 0
                ? `${count(lab.count, "prediction")} gave a clear picture of every intuition.`
                : `After ${count(lab.count, "prediction")}, ${count(uncertain, "intuition")} ${uncertain > 1 ? "are" : "is"} still uncertain.`}
            </p>
            {flagged.length > 0 && (
              <div className="mt-6">
                <p className="text-sm font-semibold text-stage-text">Worth a closer look</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {flagged.map((c) => (
                    <li key={c} className={`chip border-2 border-you text-[13px] font-semibold ${tested[c] < 2 ? "text-you" : "bg-you text-ink"}`}>
                      {MISCONCEPTIONS[c].name}
                      <span className="font-mono text-xs">{Math.round(marginals[c] * 100)}%</span>
                      {tested[c] < 2 && <span className="text-xs font-medium">tested once</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                variant="flash"
                onClick={() => {
                  lab.finish();
                  router.push("/profile");
                }}
              >
                See my profile
              </Button>
              {restartButton("Start over", "ghost")}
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
    <Card strong className="px-4 py-3">
      <p className="font-display text-xl font-extrabold leading-tight tracking-tight">{correct ? "Your prediction matched." : "Surprise: not what you predicted."}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink">
        You picked <mark className="marker marker-draw">{chosen?.label}</mark>.
        {!correct && item.traced.length > 0 && !item.sim.forcesAreTheQuestion && <span className="text-ink-2"> Amber is your prediction, white is what happened.</span>}
      </p>
    </Card>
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
          <Card as="section" className="p-4" aria-labelledby="outcome-title">
            <h2 id="outcome-title" className="eyebrow">
              What happened, and why
            </h2>
            <p className="mt-2 leading-relaxed text-ink">{item.outcome}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-3">{item.brief.read}</p>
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
          </Card>
          <p className="text-sm leading-snug text-ink-3">{lab.checkpoint ? "That is enough for a first profile." : "The next scenario is chosen from your answers so far."}</p>
          <BottomBar>
            <Button className="w-full" onClick={goNext}>
              {lab.checkpoint ? "See what we found" : "Next scenario"}
            </Button>
          </BottomBar>
        </div>
      )}
    </div>
  );

  const profile = (
    <>
      <ProfileRail marginals={shown} previous={unveiled ? fromChoice?.before : null} answered={response && !unveiled ? lab.count - 1 : lab.count} tested={tested} />
      <p className="mt-3 px-1 text-sm text-ink-3">
        New here?{" "}
        <Link href="/method" className="underline underline-offset-2 hover:text-ink">
          How the lab decides what to ask next
        </Link>
        .
      </p>
    </>
  );

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pb-16 pt-4 sm:px-6 lg:pt-3">
      {lab.count === 0 && phase === "predict" && !introClosed && <LabIntro onClose={() => setIntroClosed(true)} />}

      <TopBar
        caption={`Scenario ${position} of up to ${DEFAULT_STOP.maxItems}`}
        title={item.title}
        titleRef={headingRef}
        steps={STEPS}
        step={phase === "predict" ? 1 : phase === "run" ? 2 : step === "physics" ? 4 : 3}
      >
        {restartButton("Restart", "ghost")}
      </TopBar>

      {/* what is being simulated */}
      <div className="mt-4 grid gap-4 lg:mt-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-start lg:gap-8">
        <div className="min-w-0">
          <p className="max-w-2xl leading-relaxed text-ink-2">{item.prompt}</p>
          <p className="mt-2 font-display text-xl font-bold leading-snug text-ink">{item.question}</p>
        </div>
        <ScenarioBrief item={item} />
      </div>

      {/* One column on a phone: plate, then choices or conversation, then readouts, numbers and profile. */}
      <div className="mt-5 grid lg:mt-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-8">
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
              <BottomBar>
                <Button className="w-full" disabled={!choice || !confidence} onClick={run}>
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Run the real physics
                </Button>
              </BottomBar>
              {(!choice || !confidence) && <p className="text-sm text-ink-3">Pick what happens next and how sure you are. The option you pick is drawn on the plate.</p>}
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
          <div className="h-4 w-40 animate-pulse rounded-full bg-surface-2" />
          <div className="h-10 w-72 animate-pulse rounded-control bg-surface-2" />
          <div className="aspect-[1.6] max-h-[430px] w-full animate-pulse rounded-card bg-stage" />
        </div>
        <div className="h-96 animate-pulse rounded-card bg-surface-2" />
      </div>
    </main>
  );
}
