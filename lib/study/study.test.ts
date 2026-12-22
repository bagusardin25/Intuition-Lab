import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as state from "@/lib/session-state";
import { exportOf, fileName, invites, studyCode } from "@/lib/study/export";
import { counted, studyFile, summarise, wilson, type StudyFile } from "@/lib/study/summary";
import type { ExplainResult, Session, Step } from "@/lib/types";

const START = Date.UTC(2026, 11, 26, 3, 0);
const at = (minute: number) => vi.setSystemTime(START + minute * 60_000);
beforeEach(() => void vi.useFakeTimers({ now: START }));
afterEach(() => void vi.useRealTimers());

const coach = (change: Partial<ExplainResult> = {}): ExplainResult => ({ tags: [], reasoningCorrect: true, coachReply: "r", followUp: "q?", source: "llm", model: "m", ...change });
const agreed = (trial = false): Session => ({ ...state.newSession("7b1d2c3e-0000-4000-8000-0000003f9a1c"), study: { trial } });
const step = (s: Session, to: Step, itemId = s.open!) => state.goTo(s, itemId, to);
/** What the script gets: the file as text. */
const read = (s: Session) => studyFile.parse(JSON.parse(JSON.stringify(exportOf(s))));

/** "Keeps curving", its explanation opened after 2 minutes, "Next" after 3: the lab seals a guess from that pick. */
function first(explained = true) {
  at(0);
  let s = agreed();
  at(1);
  s = state.predict(s, "brokenString", "B", 3);
  at(2);
  if (explained) s = step(s, "explained");
  at(3);
  return state.leave(s);
}
/** The guess comes true after 4 minutes, the new test is passed after 6, and the explanation is opened after 7. */
function second() {
  const before = first();
  at(4);
  let s = state.predict(before, "curvedTube", "B", 3, "it keeps turning");
  s = step(state.explained(s, "curvedTube", coach({ tags: [{ code: "I5", p: 0.9 }], reasoningCorrect: false })), "retest");
  at(6);
  s = state.explained(state.predict(s, "fasterSpin", "A", 2, "nothing pulls on it"), "fasterSpin", coach());
  s = step(s, "reveal", "fasterSpin");
  at(7);
  return step(s, "explained");
}

describe("one person's file", () => {
  it("holds each guess with its kind, its time, both odds and what came of it", () => {
    const [guess] = exportOf(second()).guesses;
    expect(guess).toMatchObject({ itemId: "curvedTube", code: "I5", kind: "A", optionIds: ["B"], sealedAt: START + 3 * 60_000, outcome: "hit" });
    expect(guess.chance).toBeCloseTo(1 / 3);
    expect(guess.p).toBeGreaterThan(guess.chance);
  });

  it("says whether the explanation was open before the next guess was sealed", () => {
    expect(exportOf(first()).guesses.map((g) => g.explanationOpenedBefore)).toEqual([true]);
    expect(exportOf(first(false)).guesses.map((g) => g.explanationOpenedBefore)).toEqual([false]);
    expect(exportOf(second()).answers.map((a) => a.explainedAt)).toEqual([START + 2 * 60_000, START + 7 * 60_000]);
  });

  it("holds every answer, right or wrong, with the reason and the new test", () => {
    const { answers, newTests } = exportOf(second());
    expect(answers).toMatchObject([
      { itemId: "brokenString", optionId: "B", correct: false },
      { itemId: "curvedTube", optionId: "B", correct: false, explanation: "it keeps turning", retest: { itemId: "fasterSpin", optionId: "A", explanation: "nothing pulls on it" } },
    ]);
    expect(newTests).toEqual({ I5: "passed" });
  });

  it("marks a guess nobody answered, and one the coach could not decide", () => {
    expect(exportOf(state.finish(first())).guesses[0].outcome).toBe("not answered");
    const fromReason = state.leave(state.explained(state.predict(agreed(), "brokenString", "A", 3, "centrifugal"), "brokenString", coach({ tags: [{ code: "CF", p: 0.9 }], reasoningCorrect: false })));
    for (const reason of [undefined, "the coach has not replied yet"]) {
      expect(exportOf(state.predict(fromReason, "curvedTube", "A", 3, reason)).guesses).toMatchObject([{ kind: "B", outcome: "not decided" }]);
    }
  });

  it("says how long it took, up to the last thing that was opened", () => {
    const s = second();
    expect(exportOf(s).seconds).toBe(7 * 60);
    at(50); // saving the file later adds nothing
    expect(exportOf(s).seconds).toBe(7 * 60);
  });

  it("says whether the person went through to the end", () => {
    let s = agreed();
    while (!state.atCheckpoint(s)) s = state.leave(step(state.predict(s, state.nextItemId(s)!, "A", 2), "explained"));
    expect(exportOf(s).finished).toBe(true);
    expect(exportOf(state.finish(s)).finished).toBe(true);
    expect(exportOf(state.finish(second())).finished).toBe(false);
  });

  it("has a code instead of a name, and nothing about the person or the device", () => {
    const s = agreed();
    expect(studyCode(s)).toBe("3F9A1C");
    expect([fileName(s), fileName(agreed(true))]).toEqual(["study-3F9A1C.json", "trial-3F9A1C.json"]);
    expect(Object.keys(exportOf(s)).sort()).toEqual(["answers", "code", "commit", "finished", "format", "guesses", "newTests", "savedAt", "seconds", "startedAt", "trial"]);
    expect(JSON.stringify(exportOf(s))).not.toContain(s.id);
  });

  it("can be read back, a trial run marked as one", () => {
    expect(read(second())).toMatchObject({ code: "3F9A1C", trial: false, commit: "unknown", guesses: [{ kind: "A", outcome: "hit" }], newTests: { I5: "passed" } });
    expect(read({ ...second(), study: { trial: true } }).trial).toBe(true);
  });
});

describe("the link", () => {
  const [none, own, real, trial] = [null, state.newSession("s"), agreed(), agreed(true)];

  it("asks for consent first, also when a session of another kind is stored", () => {
    for (const s of [none, own, trial]) expect(invites("1", s)).toBe(true);
    for (const s of [none, own, real]) expect(invites("trial", s)).toBe(true);
  });

  it("comes back to the session it started, and does nothing without a known value", () => {
    expect([invites("1", real), invites("trial", trial)]).toEqual([false, false]);
    for (const s of [none, own, real, trial]) for (const link of [null, "", "0", "yes"]) expect(invites(link, s)).toBe(false);
  });
});

describe("the summary", () => {
  const file = (change: Partial<StudyFile> = {}): StudyFile => ({
    format: 1,
    code: "3F9A1C",
    trial: false,
    commit: "unknown",
    savedAt: 1,
    finished: true,
    seconds: 600,
    guesses: [],
    answers: [],
    newTests: {},
    ...change,
  });
  type Guess = StudyFile["guesses"][number];
  const guess = (kind: Guess["kind"], outcome: Guess["outcome"], p = 0.6, chance = 0.25): Guess => ({ kind, outcome, p, chance });

  it("counts guesses from picks and guesses from reasons apart", () => {
    const { fromPicks, fromReasons } = summarise([
      file({ guesses: [guess("A", "hit"), guess("A", "hit"), guess("B", "hit"), guess("B", "not decided")] }),
      file({ guesses: [guess("A", "hit"), guess("A", "missed"), guess("A", "not answered"), guess("B", "missed"), guess("B", "not decided")] }),
    ]).guesses;
    expect(fromPicks).toMatchObject({ sealed: 5, cameTrue: 3, missed: 1, notDecided: 0, notAnswered: 1, rate: 0.75 });
    expect(fromReasons).toMatchObject({ sealed: 4, cameTrue: 1, missed: 1, notDecided: 2, notAnswered: 0, rate: 0.5 });
  });

  it("sets them against a random pick, and what the lab had said, on the same guesses", () => {
    const { fromPicks } = summarise([file({ guesses: [guess("A", "hit", 0.7, 0.25), guess("A", "missed", 0.5, 0.5), guess("A", "not answered", 1, 1), guess("B", "hit", 1, 1)] })]).guesses;
    expect(fromPicks.chance).toBeCloseTo(0.375);
    expect(fromPicks.stated).toBeCloseTo(0.6);
  });

  // The worked examples of Newcombe (1998), Statistics in Medicine 17, 857-872, for the score method.
  it.each([
    [81, 263, 0.2553, 0.3662],
    [15, 148, 0.0624, 0.1605],
    [0, 20, 0, 0.1611],
    [1, 29, 0.0061, 0.1718],
  ])("gives the published interval for %i of %i", (k, n, low, high) => {
    const [a, b] = wilson(k, n);
    expect(a).toBeCloseTo(low, 4);
    expect(b).toBeCloseTo(high, 4);
  });

  it("puts that interval beside the share that came true", () => {
    const guesses = Array.from({ length: 29 }, (_, i) => guess("A", i === 0 ? "hit" : "missed"));
    const { fromPicks } = summarise([file({ guesses })]).guesses;
    expect([fromPicks.low, fromPicks.high]).toEqual(wilson(1, 29));
  });

  it("finds a wrong reason only behind a right pick, and only where the AI coach could judge it", () => {
    const answer = (correct: boolean, source?: string, reasoningCorrect: boolean | null = false) => ({ correct, ...(source && { explain: { source, reasoningCorrect } }) });
    const answers = [answer(true, "llm", false), answer(true, "llm", true), answer(true, "llm", null), answer(true, "fallback", false), answer(true), answer(false, "llm", false)];
    expect(summarise([file({ answers })]).wrongReasons).toEqual({ rightPicks: 5, judged: 2, wrong: 1 });
  });

  it("gives the new tests in the lab's four words, and says how many were not taken", () => {
    const hits = [guess("A", "hit"), guess("B", "hit")];
    const files = [file({ guesses: hits, newTests: { I5: "passed", CF: "still there" } }), file({ guesses: hits, newTests: { I5: "passed" } }), file({ guesses: hits, newTests: { G3: "not decided", AF2: "not retested" } })];
    expect(summarise(files).newTests).toEqual({ passed: 2, "still there": 1, "not decided": 1, "not retested": 1, "not taken": 1 });
  });

  it("takes the time from finished sessions only", () => {
    const stopped = file({ finished: false, seconds: 90 });
    const of = (...minutes: number[]) => summarise([stopped, ...minutes.map((m) => file({ seconds: m * 60 }))]);
    expect(of(60, 10, 20)).toMatchObject({ participants: 4, finished: 3, minutes: { median: 20, shortest: 10, longest: 60 } });
    expect(of(10, 20).minutes).toMatchObject({ median: 15 });
    expect(of().minutes).toBeNull();
  });

  it("leaves out trial runs, and counts a person who saved twice once, with the later file", () => {
    const files = [file({ savedAt: 5, seconds: 500 }), file({ savedAt: 2, seconds: 200 }), file({ code: "AAAAAA", trial: true }), file({ code: "BBBBBB" })];
    expect(counted(files).map((f) => [f.code, f.savedAt]).sort()).toEqual([["3F9A1C", 5], ["BBBBBB", 1]]);
  });

  it("holds no sentence and no code", () => {
    const summary = JSON.stringify(summarise([read(second())]));
    for (const secret of ["it keeps turning", "nothing pulls on it", "3F9A1C", "q?"]) expect(summary).not.toContain(secret);
  });

  it("works while nobody has taken part", () => {
    expect(summarise([])).toMatchObject({ participants: 0, finished: 0, commits: [], guesses: { fromPicks: { sealed: 0, rate: null, low: null, high: null, chance: null, stated: null } }, minutes: null });
  });

  it("names every version of the lab that was used", () => {
    const [a, b] = ["a".repeat(40), `${"b".repeat(40)}-dirty`];
    expect(summarise([file({ commit: b }), file({ commit: a }), file({ commit: b })]).commits).toEqual([a, b]);
  });

  it("refuses a file that is damaged or not ours", () => {
    const good = file({ guesses: [guess("A", "hit")] });
    expect(studyFile.safeParse(good).success).toBe(true);
    const bad = [{}, null, { ...good, format: 2 }, { ...good, code: "Budi S." }, { ...good, commit: "my name is Budi" }, { ...good, seconds: -1 }, { ...good, guesses: [{ ...good.guesses[0], kind: "C" }] }, { ...good, guesses: [{ ...good.guesses[0], chance: 25 }] }];
    for (const x of bad) expect(studyFile.safeParse(x).success, JSON.stringify(x)).toBe(false);
  });
});
