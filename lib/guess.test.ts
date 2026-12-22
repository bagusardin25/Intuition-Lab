import { describe, expect, it } from "vitest";
import { getItem } from "@/lib/data/items";
import { newTest, nextGuess, opened, retestResult, retests, statuses, verdict, type Retest, type Status, type Verdict } from "@/lib/guess";
import * as state from "@/lib/session-state";
import { CODES, type Code, type Confidence, type ExplainResult, type Marginals, type Response, type Session, type Slip } from "@/lib/types";

/** What the coach makes of a reason. */
const reading = (change: Partial<ExplainResult>): ExplainResult => ({ tags: [], reasoningCorrect: null, coachReply: "r", followUp: "q?", source: "llm", ...change });
const wrong = (code: Code, p = 0.9) => reading({ tags: [{ code, p }], reasoningCorrect: false });
const sound = reading({ reasoningCorrect: true });

const fresh = () => state.newSession("s");

/** One scenario from the pick to "Next". No reason means the student skipped it. */
function play(s: Session, itemId: string, optionId: string, reason: ExplainResult | null, confidence: Confidence = 3): Session {
  const picked = state.predict(s, itemId, optionId, confidence, reason ? "because" : undefined);
  return state.leave(state.goTo(reason ? state.explained(picked, itemId, reason) : picked, itemId, "explained"));
}

/** The same session with other percentages. An intuition that is not named gets 5 %. */
const at = (s: Session, m: Partial<Marginals>): Session => ({
  ...s,
  profile: { ...s.profile, marginals: { I3: 0.05, I5: 0.05, CF: 0.05, G3: 0.05, G5: 0.05, AF2: 0.05, CI: 0.05, AR1: 0.05, ...m } },
});

describe("a right answer with a wrong reason, then the scenario the lab guesses about", () => {
  const pairs: [Code, string, string][] = [
    ["CF", "brokenString", "curvedTube"],
    ["G3", "dropRace", "rollRace"],
    ["AR1", "cartCrash", "cartPush"],
    ["G5", "tableEdge", "planeDrop"],
  ];
  const endings: [string, (code: Code) => ExplainResult | null, Status][] = [
    ["no reason", () => null, "suspected"],
    ["the same wrong reason", (code) => wrong(code), "confirmed"],
    ["a right reason", () => sound, "cleared"],
  ];
  for (const [code, first, second] of pairs) {
    for (const confidence of [1, 2, 3] as const) {
      for (const [name, reason, status] of endings) {
        it(`${code} at confidence ${confidence}: right again with ${name} means ${status}`, () => {
          const one = play(fresh(), first, "A", wrong(code), confidence);
          expect(statuses(one)[code]).toBe("suspected");
          expect(state.nextItemId(one)).toBe(second);
          expect(one.slips).toMatchObject([{ itemId: second, code, kind: "B" }]);
          expect(statuses(play(one, second, "A", reason(code), confidence))[code]).toBe(status);
        });
      }
    }
  }
});

describe("statuses", () => {
  it("suspects what a pick made likely, and nothing else", () => {
    const s = play(fresh(), "brokenString", "B", null);
    expect(statuses(s)).toEqual({ I3: "no sign", I5: "suspected", CF: "no sign", G3: "no sign", G5: "no sign", AF2: "no sign", CI: "no sign", AR1: "no sign" });
  });

  it("lets go of a suspicion from a pick when a right answer makes it unlikely", () => {
    const one = play(fresh(), "brokenString", "B", null);
    expect(statuses(one).I5).toBe("suspected");
    expect(statuses(play(one, "curvedTube", "A", null)).I5).toBe("no sign");
  });

  // Three right answers bring "force keeps it moving" below 10 %, so a tag alone does not lift it to 60 %.
  const unlikely = () => ["tableEdge", "planeDrop", "spaceProbe"].reduce((s, id) => play(s, id, "A", null), fresh());

  it("suspects an idea named in a reason even while its percentage is low", () => {
    const s = play(unlikely(), "puckForces", "A", wrong("AF2"));
    expect(s.profile.marginals.AF2).toBeLessThan(0.6);
    expect(statuses(s).AF2).toBe("suspected");
  });

  it("hears an idea from a probability of one half, and only from the AI coach", () => {
    const after = (r: ExplainResult) => statuses(play(unlikely(), "puckForces", "A", r)).AF2;
    expect(after(wrong("AF2", 0.5))).toBe("suspected");
    expect(after(wrong("AF2", 0.49))).toBe("no sign");
    expect(after({ ...wrong("AF2"), source: "fallback" })).toBe("no sign");
  });

  it("clears only what was suspected, and only in a scenario that tests it", () => {
    const one = play(fresh(), "icePuck", "A", wrong("I3"));
    const two = play(one, "dropRace", "A", sound);
    expect(statuses(two)).toMatchObject({ I3: "suspected", G3: "no sign" });
    expect(statuses(play(two, "puckForces", "A", sound))).toMatchObject({ I3: "cleared", AF2: "no sign" });
  });

  it("clears a suspicion that came from a pick too", () => {
    const one = play(fresh(), "brokenString", "B", null);
    expect(statuses(play(one, "curvedTube", "A", sound)).I5).toBe("cleared");
  });

  it("does not clear without both a right pick and a reason judged right", () => {
    const one = play(fresh(), "icePuck", "A", wrong("I3"));
    // judged right as a whole, but the idea is still in it
    expect(statuses(play(play(one, "dropRace", "A", null), "spaceProbe", "A", { ...wrong("I3"), reasoningCorrect: true })).I3).toBe("suspected");
    expect(statuses(play(one, "puckForces", "A", reading({ reasoningCorrect: null }))).I3).toBe("suspected");
    expect(statuses(play(one, "puckForces", "A", { ...sound, source: "fallback" })).I3).toBe("suspected");
    expect(statuses(play(one, "puckForces", "C", sound)).I3).toBe("suspected");
  });

  it("brings a cleared intuition back when it shows up again, even at a low percentage", () => {
    let s = play(fresh(), "tableEdge", "A", wrong("AF2"));
    s = play(s, "spaceProbe", "A", sound);
    s = play(s, "planeDrop", "A", null);
    expect(statuses(s).AF2).toBe("cleared");

    const picked = play(s, "puckForces", "C", null, 1);
    expect(picked.profile.marginals.AF2).toBeLessThan(0.6);
    expect(statuses(picked).AF2).toBe("suspected");
    expect(statuses(play(s, "puckForces", "A", wrong("AF2"))).AF2).toBe("suspected");
  });

  it("keeps a confirmed intuition confirmed after a right answer with a right reason", () => {
    let s = play(fresh(), "icePuck", "B", null);
    expect(s.slips).toMatchObject([{ itemId: "puckForces", code: "I3", kind: "A" }]);
    s = play(s, "puckForces", "B", null);
    expect(statuses(s).I3).toBe("confirmed");
    expect(statuses(play(s, "spaceProbe", "A", sound)).I3).toBe("confirmed");
  });
});

/** The lab guessed this intuition here, and the pick shows it. The result is on screen. */
function caught(s: Session, itemId: string, code: Code): Session {
  const optionIds = getItem(itemId).options.filter((o) => o.signature.includes(code)).map((o) => o.id);
  const sealed: Session = { ...s, slips: [...s.slips, { itemId, code, kind: "A", optionIds, p: 0.7, chance: 0.5, sealedAt: 0 }] };
  return state.goTo(state.predict(sealed, itemId, optionIds[0], 3), itemId, "reveal");
}

/** The new test, answered up to its result. */
function test(s: Session, itemId: string, optionId: string, reason: ExplainResult | null): Session {
  const locked = state.predict(state.goTo(s, s.open!, "retest"), itemId, optionId, 3, reason ? "because" : undefined);
  return state.goTo(reason ? state.explained(locked, itemId, reason) : locked, itemId, "reveal");
}

const result = (s: Session) => retestResult(s, s.responses.at(-1)!);

describe("the new test after a guess that came true", () => {
  const curves = () => caught(play(fresh(), "brokenString", "B", null), "curvedTube", "I5");

  const cases: [string, string, ExplainResult | null, Retest, Status][] = [
    ["a right pick with a right reason", "A", sound, "passed", "cleared"],
    ["a right pick, reason skipped", "A", null, "not decided", "confirmed"],
    ["a right pick with a reason the coach cannot judge", "A", reading({}), "not decided", "confirmed"],
    ["a right pick with a reason only the offline coach read", "A", { ...sound, source: "fallback" }, "not decided", "confirmed"],
    ["a right pick with the same wrong reason", "A", wrong("I5"), "still there", "confirmed"],
    ["a right pick with another wrong reason", "A", reading({ reasoningCorrect: false }), "still there", "confirmed"],
    ["a right pick with a reason judged right, but the idea is still in it", "A", { ...wrong("I5"), reasoningCorrect: true }, "still there", "confirmed"],
    ["the same idea in the pick", "B", null, "still there", "confirmed"],
    ["another wrong pick", "C", null, "still there", "confirmed"],
    ["a wrong pick, although the reason is right", "B", sound, "still there", "confirmed"],
  ];
  it.each(cases)("%s", (_, optionId, reason, expected, status) => {
    const s = test(curves(), "fasterSpin", optionId, reason);
    expect(result(s)).toBe(expected);
    expect(statuses(s).I5).toBe(status);
    expect(retests(s)).toEqual({ I5: expected });
  });

  it("is there for every intuition", () => {
    const from: Record<Code, string> = { I3: "puckForces", I5: "curvedTube", CF: "curvedTube", G3: "rollRace", G5: "planeDrop", AF2: "planeDrop", CI: "probeBurn", AR1: "cartPush" };
    const tests: Record<Code, string> = { I3: "harderHit", I5: "fasterSpin", CF: "fasterSpin", G3: "wallDrop", G5: "lowStep", AF2: "harderHit", CI: "shortBurst", AR1: "heavyCar" };
    for (const code of CODES) {
      const s = caught(fresh(), from[code], code);
      expect(newTest(s, code)?.id, code).toBe(tests[code]);
      expect(statuses(test(s, tests[code], "A", sound))[code], code).toBe("cleared");
    }
  });

  it("is not there twice in one session: the second intuition of that family is not retested", () => {
    const one = state.leave(test(caught(fresh(), "puckForces", "I3"), "harderHit", "A", sound));
    const two = caught(one, "planeDrop", "AF2");
    expect(newTest(two, "AF2")).toBeNull();
    expect(result(two)).toBe("not retested");
    expect(statuses(two)).toMatchObject({ I3: "cleared", AF2: "confirmed" });
    expect(retests(two)).toEqual({ I3: "passed", AF2: "not retested" });
  });

  it("says nothing before its result is out, and nothing when it is skipped", () => {
    const watching = state.predict(state.goTo(curves(), "curvedTube", "retest"), "fasterSpin", "A", 3);
    const skipped = state.leave(state.goTo(curves(), "curvedTube", "explained"));
    for (const s of [watching, skipped]) {
      expect(result(s)).toBeNull();
      expect(retests(s)).toEqual({});
      expect(statuses(s).I5).toBe("confirmed");
    }
  });

  it("is not there without a guess that came true", () => {
    expect(result(play(fresh(), "brokenString", "B", null))).toBeNull();
    expect(result(play(play(fresh(), "brokenString", "B", null), "curvedTube", "A", null))).toBeNull(); // missed
  });

  it("clears only until the idea shows up again, and then only another new test could", () => {
    const cleared = state.leave(test(curves(), "fasterSpin", "A", sound));
    const back = play(cleared, "dropRace", "A", wrong("I5"));
    expect(statuses(back).I5).toBe("confirmed");
    expect(statuses(play(cleared, "dropRace", "A", null)).I5).toBe("cleared");
  });

  it("speaks about the intuition it tests, and brings back another one that was cleared", () => {
    const glide = caught(fresh(), "icePuck", "I3");
    const moving = caught(play(play(fresh(), "tableEdge", "A", wrong("AF2")), "spaceProbe", "A", sound), "icePuck", "I3");
    expect(statuses(moving).AF2).toBe("cleared");
    // "stops at once" is what "force keeps it moving" says
    expect(statuses(test(glide, "harderHit", "C", null))).toMatchObject({ I3: "confirmed", AF2: "no sign" });
    expect(statuses(test(moving, "harderHit", "C", null))).toMatchObject({ I3: "confirmed", AF2: "suspected" });
    expect(statuses(test(moving, "harderHit", "A", sound))).toMatchObject({ I3: "cleared", AF2: "cleared" });
  });
});

describe("the guess about the next scenario", () => {
  it("names every option that fits the intuition, the lab's odds and those of a random pick", () => {
    const g = nextGuess(at(play(fresh(), "planeDrop", "A", null), { G5: 0.9 }));
    expect(g).toMatchObject({ itemId: "tableEdge", code: "G5", kind: "A", optionIds: ["B", "C"], chance: 0.5 });
    // By hand, with 80 % of answers from the student's ideas and 12 % slips: both options together get 0.804 if only G5
    // is held, 0.5693 if "force keeps it moving" is held too, and 0.164 without G5.
    expect(g?.p).toBeCloseTo(0.9 * (0.95 * 0.804 + 0.05 * 0.5693) + 0.1 * 0.164, 4);
  });

  it("goes to the scenario where a single matching option is likeliest", () => {
    // "Falls straight down" is one option there and two options in tableEdge, which comes first in the bank.
    expect(nextGuess(at(fresh(), { G5: 0.9 }))?.itemId).toBe("planeDrop");
    expect(nextGuess(at(play(fresh(), "spaceProbe", "A", null), { AF2: 0.9 }))?.itemId).toBe("tableEdge");
  });

  it("starts with the likeliest suspicion that still has a scenario to show up in", () => {
    const both = { AR1: 0.9, G3: 0.8 };
    expect(nextGuess(at(fresh(), both))?.code).toBe("AR1");
    const carsDone = play(play(fresh(), "cartCrash", "A", null), "cartPush", "A", null);
    expect(nextGuess(at(carsDone, both))?.code).toBe("G3");
  });

  it("is made once per intuition, even if the suspicion stays and other scenarios could test it", () => {
    let s = play(fresh(), "tableEdge", "A", wrong("AF2"));
    expect(s.slips).toMatchObject([{ itemId: "spaceProbe", code: "AF2" }]);
    s = play(s, "spaceProbe", "A", null);
    expect(statuses(s).AF2).toBe("suspected");
    expect(s.slips).toHaveLength(1);
  });

  it("is not made once the last of the eight scenarios is answered", () => {
    const seven = ["brokenString", "tableEdge", "dropRace", "icePuck", "spaceProbe", "curvedTube", "planeDrop"].reduce((s, id) => play(s, id, "A", null), fresh());
    expect(nextGuess(at(seven, { AR1: 0.9 }))?.itemId).toBe("cartCrash");
    expect(nextGuess(at(play(seven, "rollRace", "A", null), { AR1: 0.9 }))).toBeNull();
  });

  it("comes from the picks (A) if they had made the idea likely before a reason named it, else from the reason (B)", () => {
    const kind = (optionId: string, reason: ExplainResult | null, confidence: Confidence) => play(fresh(), "dropRace", optionId, reason, confidence).slips[0]?.kind;
    expect(kind("B", null, 3)).toBe("A"); // 80 %
    expect(kind("B", wrong("G3"), 3)).toBe("A");
    expect(kind("B", wrong("G3"), 1)).toBe("B"); // 59 % before the reason
    expect(kind("A", wrong("G3"), 3)).toBe("B");
  });
});

describe("the guesses a student has opened", () => {
  it("starts with the result of the scenario, not with the locked answer", () => {
    const sealed = play(fresh(), "brokenString", "B", null);
    const locked = state.predict(sealed, "curvedTube", "B", 2);
    const result = state.goTo(locked, "curvedTube", "reveal");
    const codes = (s: Session) => opened(s).map((x) => x.code);
    expect([sealed, locked, result, state.goTo(result, "curvedTube", "explained"), state.leave(result)].map(codes)).toEqual([[], [], ["I5"], ["I5"], ["I5"]]);
  });
});

describe("verdict", () => {
  const slip = (kind: Slip["kind"]): Slip => ({ itemId: "curvedTube", code: "I5", kind, optionIds: ["B"], p: 0.6, chance: 1 / 3, sealedAt: 0 });
  const answer = (optionId: string, explain?: ExplainResult, explanation = explain && "because"): Response => ({ itemId: "curvedTube", optionId, confidence: 2, explanation, explain, step: "watch", ts: 0 });

  const cases: [string, Slip["kind"], Response | undefined, Verdict | null][] = [
    ["from picks: a matching pick", "A", answer("B"), "hit"],
    ["from picks: another pick, although the reason names the idea", "A", answer("A", wrong("I5")), "missed"],
    ["from picks: another wrong pick", "A", answer("C"), "missed"],
    ["from a reason: a matching pick", "B", answer("B"), "hit"],
    ["from a reason: another pick with the same idea in the reason", "B", answer("A", wrong("I5")), "hit"],
    ["from a reason: another pick with another idea in the reason", "B", answer("A", wrong("CF")), "missed"],
    ["from a reason: another pick with a right reason", "B", answer("A", sound), "missed"],
    ["from a reason: another pick, reason skipped", "B", answer("A"), "not decided"],
    ["from a reason: another pick, reason read offline", "B", answer("A", { ...wrong("I5"), source: "fallback" }), "not decided"],
    ["no answer yet", "A", undefined, null],
    ["from a reason: the coach is still reading", "B", answer("A", undefined, "because"), null],
  ];
  it.each(cases)("%s", (_, kind, response, expected) => {
    expect(verdict(slip(kind), response)).toBe(expected);
  });
});
