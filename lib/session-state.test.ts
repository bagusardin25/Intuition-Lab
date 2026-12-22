import { describe, expect, it } from "vitest";
import { statuses } from "@/lib/guess";
import * as state from "@/lib/session-state";
import type { ExplainResult, Marginals, Session } from "@/lib/types";

const heard: ExplainResult = { tags: [{ code: "CF", p: 0.9 }], reasoningCorrect: false, coachReply: "r", followUp: "q?", source: "llm" };
/** What a reload does: the session goes through storage and back. */
const reload = (s: Session): Session => {
  const back: unknown = JSON.parse(JSON.stringify(s));
  if (!state.isSession(back)) throw new Error("not a session");
  return back;
};
const start = () => state.predict(state.newSession("s"), "brokenString", "A", 3, "centrifugal force");

describe("a reload in the middle of a scenario", () => {
  it("comes back to the run, the result and the explanation, with the reason the coach still has to read", () => {
    let s = reload(start());
    expect(s.open).toBe("brokenString");
    expect(s.responses[0]).toMatchObject({ step: "watch", optionId: "A", explanation: "centrifugal force" });
    expect(s.responses[0].explain).toBeUndefined();

    s = reload(state.explained(s, "brokenString", heard));
    expect(s.responses[0]).toMatchObject({ step: "watch", explain: { followUp: "q?" } }); // the screen does not move on by itself

    s = reload(state.goTo(s, "brokenString", "reveal"));
    s = reload(state.answered(s, "brokenString", "nothing", "Right."));
    expect(s.responses[0]).toMatchObject({ step: "reveal", answer: "nothing", closing: "Right." });

    s = reload(state.goTo(s, "brokenString", "explained"));
    expect(s.open).toBe("brokenString");
    expect(state.leave(s).open).toBeNull();
  });

  it("remembers when the explanation was opened, and nothing before that", () => {
    const now = Date.now();
    const result = state.goTo(start(), "brokenString", "reveal");
    expect(result.responses[0].explainedAt).toBeUndefined();
    const open = reload(state.goTo(result, "brokenString", "explained"));
    expect(open.responses[0].explainedAt).toBeGreaterThanOrEqual(now);
    expect(reload(state.leave(open)).responses[0].explainedAt).toBe(open.responses[0].explainedAt);
  });

  it("keeps the change each piece of evidence made", () => {
    const s = reload(state.explained(start(), "brokenString", heard));
    const [choice, reason] = s.profile.history;
    expect(state.profileBefore(s, "brokenString")).toEqual(choice.before);
    expect(reason.before).toEqual(choice.after);
    expect(reason.after).toEqual(s.profile.marginals);
    expect(reason.after.CF).toBeGreaterThan(choice.before.CF); // the right answer did not cancel the wrong reason
  });

  it("ignores a session stored before guesses were sealed", () => {
    expect(state.isSession(start())).toBe(true);
    expect(state.isSession({ ...start(), slips: undefined })).toBe(false);
  });
});

describe("what counts", () => {
  it("leaves the profile alone for the offline coach and for the answer to the coach's question", () => {
    const s = start();
    expect(state.explained(s, "brokenString", { ...heard, source: "fallback" }).profile).toBe(s.profile);
    expect(state.answered(s, "brokenString", "x", "y").profile).toBe(s.profile);
  });

  it("ignores a reply for a scenario that was never predicted", () => {
    const s = state.newSession("s");
    expect(state.explained(s, "brokenString", heard)).toBe(s);
  });

  it("does not change a locked answer, or count it twice", () => {
    const s = start();
    expect(state.predict(s, "brokenString", "B", 1)).toBe(s);
  });

  it("reads one reply per reason", () => {
    const s = state.explained(start(), "brokenString", heard);
    expect(state.explained(s, "brokenString", { ...heard, tags: [{ code: "I5", p: 0.9 }] })).toBe(s);
  });

  it("ignores a reply that comes after Next, so the scenario on screen cannot change", () => {
    const s = state.leave(start());
    expect(state.explained(s, "brokenString", heard)).toBe(s);
  });
});

describe("checkpoint", () => {
  const play = (n: number, s = state.newSession("s")) => {
    for (let i = 0; i < n; i++) s = state.leave(state.predict(s, state.nextItemId(s)!, "B", 2));
    return s;
  };

  it("comes after eight scenarios, with no guess left open", () => {
    expect(state.atCheckpoint(play(4))).toBe(false);
    const eight = play(8);
    expect(state.atCheckpoint(eight)).toBe(true);
    expect(eight.slips.length).toBeGreaterThan(0);
    expect(eight.slips.filter((x) => !state.answeredIds(eight).has(x.itemId))).toEqual([]);
  });

  it("opens the whole profile only when the last scenario is closed", () => {
    const seven = play(7);
    const eighth = state.predict(seven, state.nextItemId(seven)!, "B", 2);
    expect(state.atCheckpoint(eighth)).toBe(true);
    expect([null, seven, eighth, state.leave(eighth)].map(state.isReady)).toEqual([false, false, false, true]);
  });

  it("waits while the lab can still make a guess", () => {
    const five = ["brokenString", "dropRace", "tableEdge", "spaceProbe", "cartCrash"].reduce((s, id) => state.leave(state.predict(s, id, "A", 3)), state.newSession("s"));
    // A clear profile, and "force keeps it moving" was tested twice: without a guess to make, the lab stops here.
    const marginals = { I3: 0.05, I5: 0.05, CF: 0.05, G3: 0.05, G5: 0.05, AF2: 0.9, CI: 0.05, AR1: 0.05 };
    const clear: Session = { ...five, profile: { ...five.profile, marginals } };
    expect(state.atCheckpoint(clear)).toBe(false);
    expect(state.nextItemId(clear)).toBe("puckForces");
    const guessed: Session = { ...clear, slips: [{ itemId: "spaceProbe", code: "AF2", kind: "A", optionIds: ["D"], p: 0.7, chance: 0.25, sealedAt: 0 }] };
    expect(state.atCheckpoint(guessed)).toBe(true);
  });
});

describe("a guess sealed before the next scenario", () => {
  const reasoned = (result: ExplainResult) => state.explained(start(), "brokenString", result);

  it("is written down when the student presses Next, and a reload keeps it", () => {
    const now = Date.now();
    expect(reasoned(heard).slips).toEqual([]);
    const s = reload(state.leave(reasoned(heard)));
    expect(s.slips).toMatchObject([{ itemId: "curvedTube", code: "CF", kind: "B", optionIds: ["C"] }]);
    expect(s.slips[0].sealedAt).toBeGreaterThanOrEqual(now);
    expect(state.nextItemId(s)).toBe("curvedTube");
  });

  it("is written once when Next is pressed twice", () => {
    const two: ExplainResult = { ...heard, tags: [{ code: "CF", p: 0.9 }, { code: "I5", p: 0.9 }] };
    const once = state.leave(reasoned(two));
    expect(once.slips).toHaveLength(1);
    expect(state.leave(once).slips).toEqual(once.slips);
  });
});

describe("after a guess that came true", () => {
  const sound: ExplainResult = { ...heard, tags: [], reasoningCorrect: true };
  const step = (s: Session, to: Parameters<typeof state.goTo>[2], itemId = s.open!) => state.goTo(s, itemId, to);
  /** "Keeps curving" twice. The lab had guessed the second one, and its result is on screen. */
  const caught = () => {
    const one = state.leave(state.predict(state.newSession("s"), "brokenString", "B", 3));
    return step(state.predict(one, "curvedTube", "B", 3), "reveal");
  };
  const testing = () => step(step(caught(), "lesson"), "retest");

  it("a reload comes back to the challenge, the lesson and every step of the new test", () => {
    const at = (s: Session) => [state.onScreen(reload(s)).itemId, state.onScreen(reload(s)).response?.step];
    let s = caught();
    expect(at(s)).toEqual(["curvedTube", "reveal"]);
    s = step(s, "challenge");
    expect(at(s)).toEqual(["curvedTube", "challenge"]);
    s = step(state.tried(s, 2), "lesson");
    expect(at(s)).toEqual(["curvedTube", "lesson"]);
    expect(reload(s).responses[1].tried).toEqual([2]);
    s = step(s, "retest");
    expect(at(s)).toEqual(["fasterSpin", undefined]); // not answered yet
    s = state.predict(s, "fasterSpin", "A", 2, "nothing pulls on it");
    expect(at(s)).toEqual(["fasterSpin", "watch"]);
    s = step(state.explained(s, "fasterSpin", sound), "reveal", "fasterSpin");
    s = state.answered(s, "fasterSpin", "it goes slower", "Right.");
    expect(at(s)).toEqual(["fasterSpin", "reveal"]);
    expect(state.onScreen(reload(s)).response).toMatchObject({ explain: sound, answer: "it goes slower", closing: "Right." });
    s = step(s, "explained");
    expect(at(s)).toEqual(["curvedTube", "explained"]);
    expect(statuses(reload(s)).I5).toBe("cleared");
    expect(state.leave(s).open).toBeNull();
  });

  it("counts each slider value once, and only for a challenge that was opened", () => {
    const s = [2, 3, 2, 3.5].reduce(state.tried, step(caught(), "challenge"));
    expect(s.responses[1].tried).toEqual([2, 3, 3.5]);
    expect(state.tried(caught(), 2).responses[1].tried).toBeUndefined();
  });

  it("the new test moves no percentage, is no prediction, and does not change what comes next", () => {
    const before = testing();
    const answers: [string, ExplainResult][] = [["A", sound], ["B", { ...heard, tags: [{ code: "I5", p: 0.9 }] }], ["C", heard]];
    for (const [optionId, coach] of answers) {
      const after = state.explained(state.predict(before, "fasterSpin", optionId, 3, "because"), "fasterSpin", coach);
      expect(after.profile).toBe(before.profile);
      expect(after.responses).toHaveLength(2);
      expect(after.slips).toBe(before.slips);
      expect(state.answeredIds(after)).toEqual(state.answeredIds(before));
      expect(state.nextItemId(state.leave(after))).toBe(state.nextItemId(state.leave(before)));
    }
  });

  it("the new test is locked, and read by the coach, once", () => {
    const locked = state.predict(testing(), "fasterSpin", "A", 3, "because");
    expect(state.predict(locked, "fasterSpin", "B", 3)).toBe(locked);
    const read = state.explained(locked, "fasterSpin", sound);
    expect(state.explained(read, "fasterSpin", heard)).toBe(read);
    const left = state.leave(locked);
    expect(state.explained(left, "fasterSpin", sound)).toBe(left);
  });

  it("a new test needs a scenario it belongs to", () => {
    const s = start();
    expect(state.predict(state.leave(s), "fasterSpin", "A", 3).responses).toHaveLength(1);
    expect(state.explained(s, "fasterSpin", sound)).toBe(s);
  });

  it("a scenario that ran in a challenge is not asked any more, and the lab still ends", () => {
    // "Falls straight down" from the plane is what "force keeps it moving" says. Its challenge runs the puck and its forces.
    const plane = (): Session => {
      const sealed: Session = { ...state.newSession("s"), slips: [{ itemId: "planeDrop", code: "AF2", kind: "A", optionIds: ["B"], p: 0.7, chance: 0.3, sealedAt: 0 }] };
      return step(state.predict(sealed, "planeDrop", "B", 3), "reveal");
    };
    const low: Marginals = { I3: 0.05, I5: 0.05, CF: 0.05, G3: 0.05, G5: 0.05, AF2: 0.05, CI: 0.05, AR1: 0.05 };
    const suspicious = (s: Session): Session => {
      const two = state.leave(state.predict(state.leave(s), "icePuck", "A", 3));
      return { ...two, slips: s.slips, profile: { ...two.profile, marginals: { ...low, I3: 0.9 } } };
    };
    expect(state.nextItemId(suspicious(step(plane(), "explained")))).toBe("puckForces"); // skipped: nothing was shown
    expect(state.nextItemId(suspicious(step(step(plane(), "challenge"), "explained")))).toBe("spaceProbe");

    let s = state.leave(step(step(plane(), "challenge"), "explained"));
    while (!state.atCheckpoint(s)) s = state.leave(state.predict(s, state.nextItemId(s)!, "B", 2));
    expect(s.responses).toHaveLength(8);
    expect(state.answeredIds(s)).not.toContain("puckForces");
  });
});
