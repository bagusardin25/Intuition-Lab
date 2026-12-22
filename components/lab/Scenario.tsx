"use client";

import { Play } from "lucide-react";
import { useState, type ReactNode } from "react";
import { GuessSlip, SealedSlip } from "@/components/GuessSlip";
import { Challenge } from "@/components/lab/Challenge";
import { ConfidencePicker } from "@/components/lab/ConfidencePicker";
import { CoachBubble, CoachReply, CoachThinking, SentenceBox, StudentBubble, type ProfileMove } from "@/components/lab/CoachPanel";
import { PredictionOptions } from "@/components/lab/PredictionOptions";
import { ProfileCard } from "@/components/lab/ProfileRail";
import { ScenarioBrief } from "@/components/lab/ScenarioBrief";
import { testNote } from "@/components/profile/IntuitionRow";
import { Stage } from "@/components/sim/Stage";
import { BottomBar, Button, Card, TopBar } from "@/components/ui";
import { CHALLENGES, tally } from "@/lib/data/challenges";
import { getItem, isRetest } from "@/lib/data/items";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import { DEFAULT_STOP } from "@/lib/engine";
import { confirmedBy, newTest, opened, retestResult, statuses, verdict } from "@/lib/guess";
import { answerTo, atCheckpoint } from "@/lib/session-state";
import { CODES, type Code, type Confidence, type HistoryEntry, type Item, type Response, type Session, type Step } from "@/lib/types";

/** What the student has said so far. Nothing of it counts before the answer is locked. */
export interface Draft {
  choice: string | null;
  confidence: Confidence | null;
  reason: string;
  /** the second step is on screen */
  why: boolean;
}
export const EMPTY_DRAFT: Draft = { choice: null, confidence: null, reason: "", why: false };

/** What is on screen. "retest" is no view of its own: a new test has the views of any other scenario. */
type View = "predict" | "why" | Exclude<Step, "retest">;
const STEPS: [string, string, string, string] = ["Predict", "Why", "Watch", "Reveal"];
const STEP_OF: Record<View, number> = { predict: 1, why: 2, watch: 3, reveal: 4, challenge: 4, lesson: 4, explained: 4 };

export function viewOf(r: Response | undefined, draft: Draft): View {
  if (!r) return draft.why ? "why" : "predict";
  return r.step in STEP_OF ? (r.step as View) : "explained"; // sessions saved by older versions know other steps
}

const MIN_REASON = 8;

/** The biggest changes one piece of evidence made to these intuitions, in whole percent. */
const profileMoves = (h: HistoryEntry | undefined, codes: Code[]): ProfileMove[] =>
  CODES.filter((code) => h && codes.includes(code))
    .map((code) => ({ code, from: Math.round(h!.before[code] * 100), to: Math.round(h!.after[code] * 100) }))
    .filter((x) => Math.abs(x.to - x.from) >= 5)
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));

interface Props {
  item: Item;
  session: Session | null;
  draft: Draft;
  /** the run has been seen to its end */
  ran: boolean;
  restart: ReactNode;
  onDraft: (change: Partial<Draft>) => void;
  /** locks the answer; no reason means the student skipped it */
  onLock: (reason?: string) => void;
  onRan: () => void;
  onStep: (step: Step) => void;
  /** a value the slider of the challenge rested on */
  onTried: (value: number) => void;
  onAnswer: (text: string) => Promise<void> | void;
  onNext: () => void;
}

/**
 * One scenario in four steps: predict, say why, watch, reveal. On a phone each step is a screen of its own; on a wide
 * screen the plate stays on the left. Two things are held back: the explanation until the student asks for it, and the
 * lab's guess until the answer is locked. An intuition is named only after a guess about it has been opened.
 * After a guess that came true, the student may try to make the idea come true and take one new test before the
 * explanation opens. The new test is shown by this same component.
 */
export function Scenario({ item, session, draft, ran, restart, onDraft, onLock, onRan, onStep, onTried, onAnswer, onNext }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const [numbersOpen, setNumbersOpen] = useState(false);
  const response = session ? answerTo(session, item.id) : undefined;
  const view = viewOf(response, draft);
  const challenge = view === "challenge" && session && response ? confirmedBy(session, response) : null;
  const phase = !response ? "predict" : view === "watch" ? "run" : "reveal";
  const answered = session?.responses.length ?? 0;
  const choice = response?.optionId ?? draft.choice;
  const picked = item.options.find((o) => o.id === choice);

  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pt-2 max-lg:pb-36 sm:px-6 lg:pb-16 lg:pt-3">
      <TopBar
        caption={isRetest(item.id) ? "New test" : `Scenario ${response ? answered : answered + 1} of up to ${DEFAULT_STOP.maxItems}`}
        title={challenge ? "Try to make your idea come true" : item.title}
        titleId={view === "predict" || challenge ? "now" : undefined}
        steps={STEPS}
        step={STEP_OF[view]}
      >
        {restart}
      </TopBar>
      {challenge ? (
        <Challenge code={challenge} tried={response?.tried ?? []} onTried={onTried} onDone={() => onStep("lesson")} />
      ) : (
        <>
          <p className={`mt-2 max-w-4xl text-[15px] leading-snug text-ink-2 lg:mt-3 lg:text-base lg:leading-relaxed ${view === "predict" ? "" : "max-lg:hidden"}`}>{item.prompt}</p>

          <div className="mt-2 grid lg:mt-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_auto_auto_auto_1fr] lg:gap-x-8">
            <Stage
              key={`${item.id}-${phase}`}
              item={item}
              phase={phase}
              choice={choice}
              hover={view === "predict" ? hover : null}
              onRunDone={onRan}
              showPhysics={view === "explained"}
              wideOnly={view === "why"}
              numbersOpen={numbersOpen}
              onNumbers={setNumbersOpen}
            >
              <section
                id={view === "why" || view === "watch" || view === "reveal" ? "now" : undefined}
                tabIndex={-1}
                aria-label={!response ? "Your prediction" : view === "watch" ? "The run" : "Your result"}
                className="mt-2.5 min-w-0 focus:outline-none lg:col-start-2 lg:row-span-5 lg:row-start-1 lg:mt-0"
              >
                {view === "predict" && (
                  <>
                    <PredictionOptions item={item} value={choice} onChange={(id) => onDraft({ choice: id })} onHover={setHover} />
                    <div className="lg:mt-4">
                      <BottomBar>
                        <Button className="w-full" disabled={!choice} onClick={() => onDraft({ why: true })}>
                          Next: why?
                        </Button>
                      </BottomBar>
                    </div>
                  </>
                )}
                {view === "why" && picked && <Why picked={picked.label} draft={draft} onDraft={onDraft} onLock={onLock} />}
                {view === "watch" && session && response && <Watch item={item} session={session} response={response} ran={ran} onOpen={() => onStep("reveal")} />}
                {(view === "reveal" || view === "lesson" || view === "explained") && session && response && (
                  <Result item={item} session={session} response={response} view={view} onStep={onStep} onAnswer={onAnswer} onNext={onNext} />
                )}
              </section>
            </Stage>
            <div className="mt-3 min-w-0 lg:col-start-1 lg:row-start-4">
              <ScenarioBrief item={item} />
            </div>
            {/* its status can change with the answer that is being watched, so it stays away until the result is out */}
            {view !== "watch" && (
              <div className="mt-3 min-w-0 lg:col-start-1 lg:row-start-5">
                <ProfileCard session={session} />
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}

/** Step 2: how sure, and why. Either button locks the answer. */
function Why({ picked, draft, onDraft, onLock }: { picked: string } & Pick<Props, "draft" | "onDraft" | "onLock">) {
  const reason = draft.reason.trim();
  const ready = draft.confidence !== null && reason.length >= MIN_REASON;
  const run = () => ready && onLock(reason);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="leading-relaxed text-ink">
          You picked <mark className="marker">{picked}</mark>.
        </p>
        <Button variant="ghost" onClick={() => onDraft({ why: false })}>
          Change
        </Button>
      </div>
      <ConfidencePicker value={draft.confidence} onChange={(confidence) => onDraft({ confidence })} />
      <SentenceBox
        prompt="In one sentence: why will that happen?"
        placeholder="I think it… because…"
        note="An AI coach (Claude) reads this, in any language. Leave out names and personal details."
        value={draft.reason}
        onChange={(text) => onDraft({ reason: text })}
        onEnter={run}
      />
      <p className="text-sm text-ink-2">
        {draft.confidence === null ? "First say how sure you are. " : ""}Running the physics or skipping the reason locks your answer.
      </p>
      <BottomBar>
        <Button className="grow" disabled={!ready} onClick={run}>
          <Play className="size-4 fill-current max-sm:hidden" aria-hidden="true" />
          Run the real physics
        </Button>
        <Button variant="ghost" disabled={draft.confidence === null} onClick={() => onLock()}>
          Skip the reason
        </Button>
      </BottomBar>
    </div>
  );
}

/** Step 3: the run, beside the closed guess if there is one. The student moves on, not the page. */
function Watch({ item, session, response, ran, onOpen }: { item: Item; session: Session; response: Response; ran: boolean; onOpen: () => void }) {
  const slip = session.slips.find((x) => x.itemId === item.id);
  // Wait for the coach when only its reading can still decide the guess, and in a new test whenever there is a reason:
  // waiting only sometimes would tell the student whether the pick was right.
  const waiting = slip ? verdict(slip, response) === null : isRetest(item.id) && !!response.explanation && !response.explain;
  const paths = item.traced.length > 0 && !item.sim.forcesAreTheQuestion;
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink-2">{paths ? "White is what really happens" : "Blue is the real force"}, amber is your prediction.</p>
      {slip && <SealedSlip sealedAt={slip.sealedAt} answeredAt={response.ts} />}
      {ran && waiting && <CoachThinking>The coach is still reading your reason.</CoachThinking>}
      <BottomBar>
        <Button className="w-full" disabled={!ran || waiting} onClick={onOpen}>
          {slip ? "Open the slip" : "See the result"}
        </Button>
      </BottomBar>
    </div>
  );
}

/** What one new test said about the confirmed intuition, in words that claim no more than one test can. */
function TestResult({ session, response }: { session: Session; response: Response }) {
  const code = confirmedBy(session, response);
  const result = retestResult(session, response);
  if (!code || !result) return null;
  const test = response.retest;
  const matched = !!test && test.optionId === getItem(test.itemId).correctOptionId;
  const name = `“${MISCONCEPTIONS[code].name}”`;
  const why = {
    passed: `Your pick and your reason both fit what happened, so ${name} is cleared. One test is no proof: if the idea comes back, so does the stamp.`,
    "still there": `${matched ? "Your pick was right, but your reason did not hold up" : "Your pick did not match what happened"}, so ${name} stays confirmed.`,
    "not decided": `Your pick was right, but ${test?.explanation ? "the AI coach could not judge your reason" : "you skipped the reason"}, so ${name} stays confirmed.`,
    "not retested": `This session has already used its new test for this kind of scenario, so ${name} stays confirmed.`,
  }[result];
  return (
    <Card className="px-4 py-3">
      <p className="font-display text-lg font-bold leading-snug">{testNote(result, statuses(session)[code])}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink-2">{why}</p>
    </Card>
  );
}

/**
 * Step 4: did it match, what the lab had guessed, what the coach says, and last, on request, the explanation.
 * After a guess that came true, one sentence on why the idea fails and the result of the new test come in between.
 */
function Result({
  item,
  session,
  response,
  view,
  onStep,
  onAnswer,
  onNext,
}: {
  item: Item;
  session: Session;
  response: Response;
  view: View;
} & Pick<Props, "onStep" | "onAnswer" | "onNext">) {
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const label = (id: string) => item.options.find((o) => o.id === id)!.label;
  const correct = response.optionId === item.correctOptionId;
  const slip = session.slips.find((x) => x.itemId === item.id);
  const outcome = slip && verdict(slip, response);
  const code = confirmedBy(session, response);
  const tested = session.responses.find((r) => r.retest === response); // this is the new test about that scenario
  const [first, open] = [view === "reveal", view === "explained"];
  const reading = !!response.explanation && !response.explain;
  const named = opened(session).map((x) => x.code);
  const status = statuses(session);
  const counted = named.filter((c) => status[c] !== "cleared"); // "cleared" says more than a percentage that has not caught up
  const moves = (source: HistoryEntry["source"]) => profileMoves(session.profile.history.findLast((h) => h.itemId === item.id && h.source === source), counted);
  const fits = item.options.find((o) => o.id === response.optionId)!.signature.filter((c) => !correct && named.includes(c));
  const fromPick = moves("prediction");
  const last = atCheckpoint(session);
  const canTest = view === "lesson" && code !== null && newTest(session, code) !== null;

  const send = async () => {
    if (answer.trim().length < 2) return;
    setSending(true);
    await onAnswer(answer.trim());
    setSending(false);
  };

  return (
    <div className="space-y-4">
      <Card strong className="px-4 py-3">
        <p className="font-display text-xl font-extrabold leading-tight tracking-tight">{correct ? "Your prediction matched." : "Surprise: not what you predicted."}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink">
          You picked <mark className={`marker ${first ? "marker-draw" : ""}`}>{label(response.optionId)}</mark>.
          {!correct && <> What happened: {label(item.correctOptionId)}.</>}
        </p>
      </Card>

      {slip && (
        <div className={`space-y-2 ${first ? "enter" : ""}`}>
          <GuessSlip guess={slip} stamp={outcome === "hit" ? "confirmed" : (outcome ?? "sealed")} animate={first} />
          {outcome === "missed" && (
            <p className="px-1 text-sm leading-relaxed text-ink-2">
              Either the lab was wrong about you, or the last run you watched had already changed your mind. The lab cannot tell which.
            </p>
          )}
          {outcome === "not decided" && (
            <p className="px-1 text-sm leading-relaxed text-ink-2">
              Your pick does not show this idea, and {response.explanation ? "the AI coach could not read your reason" : "you skipped the reason"}, so the lab cannot tell.
            </p>
          )}
        </div>
      )}

      {tested && <TestResult session={session} response={tested} />}

      {response.explanation && (
        <div className="space-y-3">
          <StudentBubble>{response.explanation}</StudentBubble>
          {response.explain ? <CoachReply result={response.explain} moves={moves("explanation")} open={named} /> : <CoachThinking>Reading your reason…</CoachThinking>}
          {response.explain && !response.closing && !sending && first && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <SentenceBox prompt="Your answer, if you like" placeholder="Try it in one sentence…" value={answer} onChange={setAnswer} onEnter={send} />
              <Button type="submit" variant="secondary" className="mt-1" disabled={answer.trim().length < 2}>
                Answer the coach
              </Button>
            </form>
          )}
          {(sending || response.closing) && <StudentBubble>{response.answer ?? answer}</StudentBubble>}
          {sending && <CoachThinking>Reading your answer…</CoachThinking>}
          {response.closing && <CoachBubble>{response.closing}</CoachBubble>}
        </div>
      )}
      <p className="sr-only" role="status">
        {response.closing ? "The coach answered." : response.explain ? "The coach replied." : ""}
      </p>

      {code && !first && (
        <Card as="section" id={open ? undefined : "now"} tabIndex={-1} className="scroll-mb-12 p-4 focus:outline-none" aria-labelledby="lesson-title">
          <h2 id="lesson-title" className="eyebrow">
            Why your idea never comes true
          </h2>
          {response.tried && <p className="mt-2 font-semibold text-ink">{tally(code, response.tried)}</p>}
          <p className="mt-2 leading-relaxed text-ink">{CHALLENGES[code].why}</p>
        </Card>
      )}
      {!first && <TestResult session={session} response={response} />}

      {open && (
        <Card as="section" id="now" tabIndex={-1} className="scroll-mb-12 p-4 focus:outline-none" aria-labelledby="outcome-title">
          <h2 id="outcome-title" className="eyebrow">
            What happened, and why
          </h2>
          <p className="mt-2 leading-relaxed text-ink">{item.outcome}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-3">{item.brief.read}</p>
          {fits.length > 0 && (
            <p className="mt-3 text-sm text-ink-2">
              Your prediction fits the intuition <span className="font-medium text-you-text">{fits.map((c) => `“${MISCONCEPTIONS[c].name}”`).join(" and ")}</span>.
            </p>
          )}
          {fromPick.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-2">
              <li className="eyebrow self-center">From your prediction</li>
              {fromPick.map((x) => (
                <li key={x.code}>
                  {MISCONCEPTIONS[x.code].name}{" "}
                  <span className={`font-mono ${x.to > x.from ? "text-you-text" : "text-ink-3"}`}>
                    {x.from}% → {x.to}%
                  </span>
                </li>
              ))}
            </ul>
          )}
          {response.retest && (
            <p className="mt-3 border-t border-line pt-3 leading-relaxed text-ink">
              <span className="font-semibold">In the new test: </span>
              {getItem(response.retest.itemId).outcome}
            </p>
          )}
        </Card>
      )}
      {open && <p className="text-sm leading-snug text-ink-3">{last ? "That is enough for a first profile." : "The next scenario is chosen from your answers so far."}</p>}
      {canTest && <p className="text-sm leading-snug text-ink-3">One new scenario can show whether the idea is still there. It changes no percentage.</p>}
      <BottomBar>
        {open ? (
          <Button className="w-full" onClick={onNext}>
            {last ? "See what we found" : "Next scenario"}
          </Button>
        ) : code && first ? (
          <>
            <Button className="grow" disabled={reading} onClick={() => onStep("challenge")}>
              Try to make it come true
            </Button>
            <Button variant="ghost" disabled={reading} onClick={() => onStep("lesson")}>
              Skip
            </Button>
          </>
        ) : canTest ? (
          <>
            <Button className="grow" onClick={() => onStep("retest")}>
              Take one new test
            </Button>
            <Button variant="ghost" onClick={() => onStep("explained")}>
              Skip
            </Button>
          </>
        ) : (
          <Button className="w-full" disabled={reading} onClick={() => onStep("explained")}>
            Show the explanation
          </Button>
        )}
      </BottomBar>
    </div>
  );
}
