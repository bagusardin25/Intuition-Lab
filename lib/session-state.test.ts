import { describe, expect, it } from "vitest";
import * as state from "@/lib/session-state";
import type { ExplainResult, Session } from "@/lib/types";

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
