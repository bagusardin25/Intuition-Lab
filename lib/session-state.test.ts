import { describe, expect, it } from "vitest";
import { ITEMS } from "@/lib/data/items";
import * as state from "@/lib/session-state";
import type { ExplainResult, Session } from "@/lib/types";

const heard: ExplainResult = { tags: [{ code: "CF", p: 0.9 }], reasoningCorrect: false, coachReply: "r", followUp: "q?", source: "llm" };
/** What a reload does: the session goes through storage and back. */
const reload = (s: Session): Session => {
  const back: unknown = JSON.parse(JSON.stringify(s));
  if (!state.isSession(back)) throw new Error("not a session");
  return back;
};
const start = () => state.predict(state.newSession("s"), "brokenString", "A", 3);

describe("a reload in the middle of a scenario", () => {
  it("comes back to the reason, the coach's question and the physics", () => {
    let s = reload(start());
    expect(s.open).toBe("brokenString");
    expect(s.responses[0]).toMatchObject({ step: "reason", optionId: "A" });

    s = reload(state.explained(s, "brokenString", "centrifugal force", heard));
    expect(s.open).toBe("brokenString");
    expect(s.responses[0]).toMatchObject({ step: "coach", explanation: "centrifugal force", explain: { followUp: "q?" } });

    s = reload(state.answered(s, "brokenString", "nothing", "Right."));
    expect(s.responses[0]).toMatchObject({ step: "physics", answer: "nothing", closing: "Right." });
    expect(state.leave(s).open).toBeNull();
  });

  it("keeps the change each piece of evidence made", () => {
    const s = reload(state.explained(start(), "brokenString", "centrifugal force", heard));
    const [choice, reason] = s.profile.history;
    expect(state.profileBefore(s, "brokenString")).toEqual(choice.before);
    expect(reason.before).toEqual(choice.after);
    expect(reason.after).toEqual(s.profile.marginals);
    expect(reason.after.CF).toBeGreaterThan(choice.before.CF); // the right answer did not cancel the wrong reason
  });

  it("reads sessions stored before steps existed", () => {
    const { open, ...old } = start();
    expect(open).toBe("brokenString");
    expect(state.isSession(old)).toBe(true);
    expect(state.nextItemId(old)).not.toBe("brokenString");
  });
});

describe("what counts", () => {
  it("leaves the profile alone for the offline coach and for the answer to the coach's question", () => {
    const s = start();
    expect(state.explained(s, "brokenString", "x", { ...heard, source: "fallback" }).profile).toBe(s.profile);
    expect(state.answered(s, "brokenString", "x", "y").profile).toBe(s.profile);
  });

  it("ignores a reply for a scenario that was never predicted", () => {
    const s = state.newSession("s");
    expect(state.explained(s, "brokenString", "x", heard)).toBe(s);
  });
});

describe("checkpoint", () => {
  const play = (n: number, s = state.newSession("s")) => {
    for (let i = 0; i < n; i++) s = state.leave(state.predict(s, state.nextItemId(s)!, "B", 2));
    return s;
  };

  it("comes after eight scenarios, can be passed, and returns after the last one", () => {
    expect(state.atCheckpoint(play(4))).toBe(false);
    const eight = play(8);
    expect(state.atCheckpoint(eight)).toBe(true);
    const on = state.keepGoing(eight);
    expect(state.atCheckpoint(on)).toBe(false);
    const all = play(ITEMS.length - 8, on);
    expect(state.nextItemId(all)).toBeNull();
    expect(state.atCheckpoint(all)).toBe(true);
  });
});
