import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Checkpoint } from "@/components/lab/Checkpoint";
import { EMPTY_DRAFT, Scenario } from "@/components/lab/Scenario";
import { StudyConsent, StudyExport } from "@/components/lab/Study";
import { ProfileView } from "@/components/profile/ProfileClient";
import { CHALLENGES } from "@/lib/data/challenges";
import { ITEMS, RETEST_ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import * as state from "@/lib/session-state";
import { CODES, type Code, type ExplainResult, type Session, type Slip, type Step } from "@/lib/types";

// ---- what a person can read or hear

const plain = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** The text on screen and the labels a screen reader says. */
const say = (html: string) =>
  plain([html.replace(/<[^>]*>/g, " "), ...[...html.matchAll(/ (?:aria-label|aria-valuetext|alt|title|placeholder)="([^"]*)"/g)].map((m) => m[1])].join(" ")).replace(/\s+/g, " ");
/** Every intuition named anywhere in the page, attributes included. */
const named = (html: string) => CODES.filter((c) => [MISCONCEPTIONS[c].name, MISCONCEPTIONS[c].studentPhrase].some((s) => plain(html).includes(s)));
const elements = (html: string, tag: string) => html.match(new RegExp(`<${tag}\\b[^]*?</${tag}>`, "g")) ?? [];
const button = (html: string, label: string) => elements(html, "button").find((b) => plain(b).includes(label));
const isOff = (html: string, label: string) => {
  const b = button(html, label);
  if (!b) throw new Error(`no button "${label}"`);
  return b.includes(' disabled=""');
};

// ---- the way through one scenario

const nothing = () => {};
type Props = ComponentProps<typeof Scenario>;

function screen(session: Session | null, change: Partial<Props> = {}) {
  const item = getItem(state.onScreen(session).itemId!);
  return renderToStaticMarkup(
    <Scenario
      item={item}
      session={session}
      draft={EMPTY_DRAFT}
      ran={false}
      restart={null}
      onDraft={nothing}
      onLock={nothing}
      onRan={nothing}
      onStep={nothing}
      onTried={nothing}
      onAnswer={nothing}
      onNext={nothing}
      {...change}
    />,
  );
}

/** The AI coach heard these intuitions. Its own words name none of them. */
const heard = (codes: Code[], change: Partial<ExplainResult> = {}): ExplainResult => ({
  tags: codes.map((code) => ({ code, p: 0.9 })),
  reasoningCorrect: codes.length === 0,
  coachReply: "So that is your idea.",
  followUp: "What would you test next?",
  source: "llm",
  ...change,
});

const fresh = () => state.newSession("s");
const to = (s: Session, step: Step) => state.goTo(s, s.open!, step);
/** Locks an answer in the scenario the lab shows next. */
const lock = (s: Session, optionId: string, reason?: string) => state.predict(s, state.nextItemId(s)!, optionId, 3, reason);
const reply = (s: Session, result: ExplainResult) => state.explained(s, s.open!, result);
const play = (s: Session, optionId: string, result?: ExplainResult) => {
  const locked = lock(s, optionId, result && "because");
  return state.leave(to(result ? reply(locked, result) : locked, "explained"));
};

/** "Keeps curving" in the first scenario: the lab seals a guess about the second one, from a pick. */
const guessed = () => play(fresh(), "B");
/** A right answer with "pushed outward" as the reason: the guess comes from a reason. */
const guessedFromReason = () => play(fresh(), "A", heard(["CF"]));

/** Every screen of one scenario up to the explanation, for an answer given with a reason. */
function screensBefore(s: Session | null, itemId: string, optionId: string) {
  const picked = { ...EMPTY_DRAFT, choice: optionId };
  const locked = state.predict(s ?? fresh(), itemId, optionId, 3, "because it is so");
  const read = state.explained(locked, itemId, heard([...CODES]));
  const item = getItem(itemId);
  return {
    predict: screen(s, { item, draft: picked }),
    why: screen(s, { item, draft: { ...picked, why: true, reason: "because it is so" } }),
    watch: screen(locked),
    "watch, run finished": screen(read, { ran: true }),
    "reveal, coach reading": screen(to(locked, "reveal")),
    reveal: screen(to(read, "reveal")),
  };
}

describe("the explanation", () => {
  const cases = ITEMS.flatMap((item) => item.options.map((o) => [item.title, o.label, item, o.id] as const));

  it.each(cases)("%s, “%s”: stays closed until the student asks for it", (_, __, item, optionId) => {
    const law = item.sim.law(item.real, item.sim.params);
    const parts = [item.outcome, item.brief.read, law.equation, ...law.numbers];
    for (const [name, html] of Object.entries(screensBefore(null, item.id, optionId))) {
      expect(parts.filter((x) => plain(html).includes(x)), name).toEqual([]);
    }
    const locked = state.predict(fresh(), item.id, optionId, 3);
    const open = plain(screen(to(locked, "explained")));
    expect(parts.filter((x) => !open.includes(x))).toEqual([]);
  });

  it("comes after the coach, not before", () => {
    const s = to(lock(fresh(), "B", "it was turning"), "reveal");
    expect(isOff(screen(s), "Show the explanation")).toBe(true);
    expect(isOff(screen(reply(s, heard(["I5"]))), "Show the explanation")).toBe(false);
    expect(isOff(screen(to(lock(fresh(), "B"), "reveal")), "Show the explanation")).toBe(false);
  });
});

describe("the names of the intuitions", () => {
  it.each(ITEMS.map((i) => [i.title, i] as const))("%s: none, and no percentage, while no guess has been opened", (_, item) => {
    for (const o of item.options) {
      const locked = state.explained(state.predict(fresh(), item.id, o.id, 3, "because"), item.id, heard([...CODES]));
      const all = { ...screensBefore(null, item.id, o.id), explained: screen(to(locked, "explained")) };
      for (const [name, html] of Object.entries(all)) {
        expect(named(html), `${name}, option ${o.id}`).toEqual([]);
        expect(say(html), `${name}, option ${o.id}`).not.toMatch(/\d%/);
      }
    }
  });

  it("only the one the guess is about, once its slip is open", () => {
    const { predict, why, watch, ...later } = screensBefore(guessed(), "curvedTube", "B");
    expect([predict, why, watch, later["watch, run finished"]].map(named)).toEqual([[], [], [], []]);
    expect(named(later.reveal)).toEqual(["I5"]);
  });

  it("stay open in later scenarios, and no other one joins them", () => {
    const after = play(guessed(), "B");
    const [slip] = after.slips.filter((x) => x.code !== "I5");
    expect(slip).toBeUndefined(); // the next scenario has no slip
    const all = screensBefore(after, state.nextItemId(after)!, "A");
    expect(named(all.predict)).toEqual(["I5"]); // on the profile card
    expect(named(all.reveal)).toEqual(["I5"]); // "heard", and on the card
    expect(say(all.reveal)).toMatch(/heard: Curves keep curving/);
  });

  it("come without a percentage once the idea is cleared", () => {
    const right = lock(guessed(), "A", "nothing pushes it sideways any more");
    const cleared = screen(to(reply(right, heard([])), "explained"));
    expect(named(cleared)).toEqual(["I5"]);
    expect(say(cleared)).not.toMatch(/\d+% → \d+%/);
    const back = screen(to(reply(right, heard(["I5"])), "explained")); // right pick, but the idea is still in the reason
    expect(say(back)).toMatch(/moved Curves keep curving \d+% → \d+%/);
  });
});

describe("a sealed guess", () => {
  it("is a secret until the answer is locked", () => {
    for (const s of [guessed(), guessedFromReason()]) {
      const { predict, why } = screensBefore(s, "curvedTube", "A");
      for (const html of [predict, why]) expect(say(html)).not.toMatch(/guess|seal|slip/i);
    }
  });

  it("shows closed while the run plays, with its time", () => {
    const watch = screen(lock(guessed(), "B"));
    expect(say(watch)).toContain("The lab had already sealed a guess about you");
    expect(elements(watch, "span").filter((x) => x.includes("stamp") && x.includes("sealed"))).toHaveLength(1);
    expect(say(watch)).toMatch(/Sealed at \d\d:\d\d:\d\d/);
    expect(say(watch)).not.toMatch(/You will|by chance/);
  });

  it("is not mentioned when there is none", () => {
    const s = lock(fresh(), "B");
    expect(say(screen(s, { ran: true })) + say(screen(to(s, "reveal")))).not.toMatch(/seal|slip/i);
  });

  it("opens with the guess, both odds and its stamp", () => {
    const hit = say(screen(to(lock(guessed(), "B"), "reveal")));
    expect(hit).toMatch(/You will pick “Keeps curving the way the tube curved”/);
    expect(hit).toMatch(/\d\d% sure, 33% by chance/);
    expect(hit).toMatch(/\bconfirmed\b/);
    expect(hit).not.toMatch(/changed your mind/);
  });

  it("gives both possible causes when it missed", () => {
    const missed = say(screen(to(lock(guessed(), "A"), "reveal")));
    expect(missed).toMatch(/\bmissed\b/);
    expect(missed).toMatch(/lab was wrong/);
    expect(missed).toMatch(/changed your mind/);
  });

  it("says why it is not decided", () => {
    expect(say(screen(to(lock(guessedFromReason(), "A"), "reveal")))).toMatch(/not decided.*you skipped/i);
    const offline = reply(lock(guessedFromReason(), "A", "because"), heard([], { source: "fallback" }));
    expect(say(screen(to(offline, "reveal")))).toMatch(/not decided.*could not read/i);
  });
});

describe("Watch: the button that ends it", () => {
  const press = (s: Session, ran: boolean, label = "Open the slip") => !isOff(screen(s, { ran }), label);

  it("waits for the end of the run, with or without a slip", () => {
    expect([press(lock(guessed(), "B"), false), press(lock(guessed(), "B"), true)]).toEqual([false, true]);
    expect([press(lock(fresh(), "B"), false, "See the result"), press(lock(fresh(), "B"), true, "See the result")]).toEqual([false, true]);
  });

  it("waits for the coach only when the reason can decide the guess", () => {
    expect(press(lock(guessed(), "A", "because"), true)).toBe(true); // a guess about the pick
    const pending = lock(guessedFromReason(), "A", "because");
    expect(press(pending, true)).toBe(false);
    expect(say(screen(pending, { ran: true }))).toMatch(/coach is still reading/i);
    expect(press(reply(pending, heard([])), true)).toBe(true);
    expect(press(lock(guessedFromReason(), "A"), true)).toBe(true); // no reason to wait for
  });
});

describe("one step per screen", () => {
  const { predict, why, watch, reveal } = screensBefore(guessed(), "curvedTube", "B");

  it("marks where the student is", () => {
    const at = (html: string) => say(elements(html, "li").find((x) => x.includes('aria-current="step"'))!).trim();
    expect([predict, why, watch, reveal].map(at)).toEqual(["Predict", "Why", "Watch", "Reveal"]);
  });

  it("asks for the pick, then for the reason, and locks the answer with either button", () => {
    expect(button(predict, "Next: why?")).toBeDefined();
    expect(predict).not.toContain("<textarea");
    expect(button(why, "Run the real physics")).toBeDefined();
    expect(button(why, "Skip the reason")).toBeDefined();
  });

  it("needs a confidence for both buttons, and a reason only for the first", () => {
    const at = (change: object) => {
      const html = screen(null, { draft: { ...EMPTY_DRAFT, choice: "A", why: true, ...change } });
      return [isOff(html, "Run the real physics"), isOff(html, "Skip the reason")];
    };
    expect(at({})).toEqual([true, true]);
    expect(at({ reason: "it was already moving" })).toEqual([true, true]);
    expect(at({ confidence: 2 })).toEqual([true, false]);
    expect(at({ confidence: 2, reason: "it was already moving" })).toEqual([false, false]);
  });

  it("asks for the reason in the same words whether the pick is right or wrong", () => {
    const why = (choice: string) => say(screen(null, { draft: { ...EMPTY_DRAFT, choice, why: true } }));
    const without = (choice: string) => why(choice).replaceAll(getItem("brokenString").options.find((o) => o.id === choice)!.label, "…");
    expect(without("B")).toBe(without("A"));
  });

  it("shows the options as words, without a picture each", () => {
    expect(predict.match(/<canvas/g)).toHaveLength(2); // the plate and the graph
  });

  it("keeps the numbers, the graph and the givens closed", () => {
    for (const html of [predict, why, watch, reveal]) {
      expect(html.match(/<details/g)?.length).toBeGreaterThanOrEqual(2);
      expect(html).not.toMatch(/<details[^>]* open/);
    }
  });

  it("reveals in order: the result, the slip, the coach, the button", () => {
    const text = say(reveal);
    const places = ["Surprise: not what you predicted", "You will pick", "So that is your idea", "Try to make it come true"].map((x) => text.indexOf(x));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(-1);
  });

  it("has one place to move the focus to", () => {
    for (const html of [predict, why, watch, reveal]) expect(html.match(/ id="now"/g)).toHaveLength(1);
  });
});

/** The lab guessed this intuition, and the pick shows it. The result is on screen. */
function caught(code: Code, s: Session = fresh(), itemId = ITEMS.find((i) => i.options.some((o) => o.signature.includes(code)))!.id): Session {
  const optionIds = getItem(itemId).options.filter((o) => o.signature.includes(code)).map((o) => o.id);
  const slip: Slip = { itemId, code, kind: "A", optionIds, p: 0.7, chance: 0.5, sealedAt: 0 };
  return to(state.predict({ ...s, slips: [...s.slips, slip] }, itemId, optionIds[0], 3), "reveal");
}
/** The new test after it, answered up to its result. */
function tested(s: Session, optionId: string, result?: ExplainResult): Session {
  const asked = to(s, "retest");
  const id = state.onScreen(asked).itemId!;
  const locked = state.predict(asked, id, optionId, 3, result && "because it is so");
  return state.goTo(result ? state.explained(locked, id, result) : locked, id, "reveal");
}

describe("after a guess that came true", () => {
  const curves = () => to(reply(lock(guessed(), "B", "because it is so"), heard(["I5"])), "reveal");
  const challenge = (code: Code, tries: number[] = []) => screen(tries.reduce(state.tried, to(caught(code), "challenge")));

  it("offers the challenge first, once the coach has replied, and keeps the explanation for later", () => {
    const [reading, html] = [screen(to(lock(guessed(), "B", "because it is so"), "reveal")), screen(curves())];
    for (const label of ["Try to make it come true", "Skip"]) expect([isOff(reading, label), isOff(html, label)], label).toEqual([true, false]);
    expect(button(html, "Show the explanation")).toBeUndefined();
  });

  it("is the only case with a challenge and a new test", () => {
    const others = { missed: lock(guessed(), "A"), "not decided": lock(guessedFromReason(), "A"), "no guess": lock(fresh(), "B") };
    for (const [name, s] of Object.entries(others)) {
      const html = screen(to(s, "reveal"));
      expect(button(html, "Show the explanation"), name).toBeDefined();
      expect(say(html) + say(screen(to(s, "explained"))), name).not.toMatch(/come true|new test|retested/i);
    }
  });

  it.each(CODES)("the challenge for %s: the goal, and one slider to try it with", (code) => {
    const { itemId, key, goal } = CHALLENGES[code];
    const html = challenge(code);
    expect(say(html)).toContain("Try to make your idea come true");
    expect(say(html)).toContain(goal);
    const there = getItem(itemId).sim.controls.filter((c) => elements(html, "label").some((l) => say(l).includes(c.label)));
    expect(there.map((c) => c.key)).toEqual([key]);
    expect(html.match(/type="range"/g)).toHaveLength(2); // the slider and the clock
    expect(html.indexOf('type="range"'), "the slider is right under the plate").toBeLessThan(html.indexOf("Play"));
    expect(html).not.toContain('type="checkbox"');
    expect(button(html, "Explore")).toBeUndefined();
  });

  it("shows the puck while friction acts on it, and every other run to its end", () => {
    expect(challenge("AF2")).toContain('aria-valuetext="1.00 seconds"');
    expect(challenge("I3")).toContain('aria-valuetext="3.40 seconds"');
  });

  it("counts what was tried, and says it never happened", () => {
    expect(say(challenge("I5"))).not.toMatch(/tried/);
    expect(say(challenge("I5", [3]))).toContain("1 speed tried. It never curved.");
    expect(say(challenge("I5", [1, 1.5, 3, 4, 4.5, 5]))).toContain("6 speeds tried. It never curved.");
    expect(say(challenge("G3", [20, 100]))).toContain("2 masses tried. It never landed first.");
    expect(say(challenge("AF2", [0.05, 0.1]))).toContain("2 friction levels tried. No force ever pushed it forward.");
  });

  it("keeps the count with the button, which stays in view on a phone", () => {
    const html = challenge("I5", [3, 4]);
    expect(html.slice(html.indexOf("2 speeds tried"), html.indexOf("Why does it never happen?"))).not.toMatch(/<\/(div|section)>/);
  });

  it("can be left without a try, and asks why after one", () => {
    expect([button(challenge("I5"), "Skip"), button(challenge("I5"), "Why does it never happen?")].map(Boolean)).toEqual([true, false]);
    expect([button(challenge("I5", [3]), "Skip"), button(challenge("I5", [3]), "Why does it never happen?")].map(Boolean)).toEqual([false, true]);
  });

  it("says in one sentence why, tried or not, then offers one new test", () => {
    const [skipped, tried] = [screen(to(curves(), "lesson")), screen(to(state.tried(to(curves(), "challenge"), 3), "lesson"))];
    for (const html of [skipped, tried]) {
      expect(say(html)).toContain(CHALLENGES.I5.why);
      expect([isOff(html, "Take one new test"), isOff(html, "Skip")]).toEqual([false, false]);
      expect(plain(html)).not.toContain(getItem("curvedTube").outcome);
    }
    expect(say(skipped)).not.toMatch(/tried/);
    expect(say(tried)).toContain("1 speed tried. It never curved.");
  });

  it("says “Not retested” when this session has used the new test of that family", () => {
    const one = state.leave(to(tested(caught("I3", fresh(), "puckForces"), "A", heard([])), "explained"));
    const html = screen(to(caught("AF2", one, "planeDrop"), "lesson"));
    expect(say(html)).toMatch(/Not retested/);
    expect(button(html, "Take one new test")).toBeUndefined();
    expect(isOff(html, "Show the explanation")).toBe(false);
  });

  it("asks the new test in the same four steps, without counting it", () => {
    const asked = to(curves(), "retest");
    const locked = state.predict(asked, "fasterSpin", "A", 3, "because it is so");
    const steps = [screen(asked), screen(asked, { draft: { ...EMPTY_DRAFT, choice: "A", why: true } }), screen(locked), screen(tested(curves(), "A", heard([])))];
    expect(steps.map((html) => say(elements(html, "li").find((x) => x.includes('aria-current="step"'))!).trim())).toEqual(["Predict", "Why", "Watch", "Reveal"]);
    for (const html of steps) {
      expect(say(html)).toContain("New test");
      expect(say(html)).toContain(getItem("fasterSpin").title);
      expect(say(html)).not.toMatch(/Scenario \d|slip|sealed/);
    }
    expect(say(steps[3])).toMatch(/2 predictions/); // on the profile card
  });

  it("waits for the coach whenever there is a reason, so the wait does not give the answer away", () => {
    const press = (s: Session) => !isOff(screen(s, { ran: true }), "See the result");
    for (const optionId of ["A", "B"]) {
      const locked = state.predict(to(curves(), "retest"), "fasterSpin", optionId, 3, "because it is so");
      expect(press(locked), optionId).toBe(false);
      expect(press(state.explained(locked, "fasterSpin", heard([], { source: "fallback" }))), optionId).toBe(true);
    }
    expect(press(state.predict(to(curves(), "retest"), "fasterSpin", "A", 3))).toBe(true);
  });

  const words: [string, string, ExplainResult | undefined, RegExp, string][] = [
    ["passed", "A", heard([]), /Not seen in 1 new test/, "cleared"],
    ["not decided, reason skipped", "A", undefined, /Not decided in 1 new test.*you skipped the reason/, "confirmed"],
    ["not decided, no judgement", "A", heard([], { reasoningCorrect: null }), /Not decided in 1 new test.*could not judge your reason/, "confirmed"],
    ["still there", "B", undefined, /Still there in 1 new test/, "confirmed"],
  ];
  it.each(words)("gives the result of the new test in plain words: %s", (_, optionId, result, text, status) => {
    const s = tested(curves(), optionId, result);
    const [html, after] = [screen(s), screen(to(s, "explained"))];
    expect(say(html)).toMatch(text);
    expect(say(after)).toMatch(text); // again beside the explanation
    for (const x of [html, after]) {
      expect(say(elements(x, "aside")[0]!)).toMatch(new RegExp(`Curves keep curving.*${status}`));
      expect(say(x)).not.toMatch(/fixed|cured|solved/i);
    }
    expect(isOff(html, "Show the explanation")).toBe(false);
  });

  it("ends with everything in the order it happened: the coach, the sentence, the new test, the explanation", () => {
    const text = say(screen(to(tested(to(state.tried(to(curves(), "challenge"), 3), "lesson"), "A", heard([])), "explained")));
    const parts = ["So that is your idea", "1 speed tried", CHALLENGES.I5.why, "Not seen in 1 new test", getItem("curvedTube").outcome, "Your prediction fits", getItem("fasterSpin").outcome, "Next scenario"];
    const places = parts.map((x) => text.indexOf(x));
    expect(places[0]).toBeGreaterThan(-1);
    expect(places).toEqual([...new Set(places)].sort((a, b) => a - b));
  });

  it.each(RETEST_ITEMS.map((i) => [i.title, i] as const))("keeps the explanation of “%s” closed until the last step", (_, item) => {
    const s = caught(item.relevant[0]!);
    const law = item.sim.law(item.real, item.sim.params);
    const parts = [item.outcome, item.brief.read, law.equation, ...law.numbers];
    const asked = to(s, "retest");
    expect(state.onScreen(asked).itemId).toBe(item.id);
    for (const o of item.options) {
      const locked = state.predict(asked, item.id, o.id, 3, "because it is so");
      const picked = { ...EMPTY_DRAFT, choice: o.id };
      const before = [screen(asked, { draft: picked }), screen(asked, { draft: { ...picked, why: true } }), screen(locked), screen(tested(s, o.id, heard([...CODES])))];
      for (const html of before) expect(parts.filter((x) => plain(html).includes(x))).toEqual([]);
      expect(plain(screen(to(tested(s, o.id), "explained")))).toContain(item.outcome);
    }
  });

  it("has one place on every screen to move the focus to", () => {
    const s = curves();
    const asked = to(s, "retest");
    const screens = [
      ...[s, to(s, "challenge"), to(s, "lesson"), asked, state.predict(asked, "fasterSpin", "A", 3), tested(s, "A"), to(tested(s, "A"), "explained")].map((x) => screen(x)),
      screen(asked, { draft: { ...EMPTY_DRAFT, choice: "A", why: true } }),
    ];
    for (const html of screens) expect(html.match(/ id="now"/g)).toHaveLength(1);
  });
});

describe("the profile", () => {
  const view = (s: Session) => renderToStaticMarkup(<ProfileView session={s} onReset={nothing} />);
  const ready = (s: Session) => renderToStaticMarkup(<Checkpoint session={s} onFinish={nothing} restart={null} />);
  const title = (html: string) => say(elements(html, "h1")[0]!);
  const row = (html: string, c: Code) => say(elements(html, "li").find((x) => plain(x).includes(MISCONCEPTIONS[c].name))!);

  const confirmed = () => state.finish(state.leave(state.predict(play(guessed(), "B"), "dropRace", "B", 3))); // I5 confirmed, G3 suspected
  const suspected = () => state.finish(guessed()); // I5 suspected
  const cleared = () => state.finish(play(guessed(), "A", heard([]))); // I5 cleared

  it("names only what has been opened while the lab is running", () => {
    expect(named(view(guessed()))).toEqual([]);
    expect(say(view(guessed()))).not.toMatch(/\d%|guess|seal/i);
    expect(named(view(play(guessed(), "B")))).toEqual(["I5"]);
  });

  it("opens completely when the lab is over", () => {
    expect(named(view(confirmed()))).toEqual([...CODES]);
    expect(CODES.filter((c) => !say(ready(confirmed())).includes(MISCONCEPTIONS[c].name))).toEqual([]);
  });

  it("puts only confirmed intuitions in the title and under “Worth a closer look”", () => {
    expect(title(view(confirmed()))).toContain("Curves keep curving");
    expect(title(view(confirmed()))).not.toContain("Heavier falls faster");
    const look = say(ready(confirmed()).match(/Worth a closer look[^]*?<\/ul>/)![0]);
    expect(look).toContain("Curves keep curving");
    expect(look).not.toContain("Heavier falls faster");
  });

  it("says “suspected, not confirmed yet” when that is all there is", () => {
    expect(title(view(suspected()))).toMatch(/suspected, not confirmed yet/);
    expect(named(title(view(suspected())))).toEqual([]);
    expect(say(ready(suspected()))).toMatch(/suspected, not confirmed yet/);
    expect(say(ready(suspected()))).not.toContain("Worth a closer look");
  });

  it("says under a confirmed intuition what one new test showed, also if the idea came back later", () => {
    const passed = to(tested(caught("I5"), "A", heard([])), "explained");
    const back = to(state.explained(state.predict(state.leave(passed), "dropRace", "A", 3, "because"), "dropRace", heard(["I5"])), "explained");
    const over = (s: Session) => state.finish(state.leave(s));
    for (const html of [view(over(passed)), ready(over(passed))]) {
      expect(row(html, "I5")).toMatch(/cleared.*Not seen in 1 new test/);
      expect(row(html, "I5")).not.toMatch(/fixed|\d%/);
      expect(row(html, "G3")).not.toMatch(/new test/);
    }
    expect(row(view(over(back)), "I5")).toMatch(/confirmed.*Not seen in 1 new test, but back since/);
    expect(row(view(over(to(tested(caught("I5"), "B"), "explained"))), "I5")).toMatch(/confirmed.*Still there in 1 new test/);
    expect(row(view(over(to(caught("I5"), "explained"))), "I5")).not.toMatch(/new test/); // skipped
  });

  it("gives each intuition a status, and no percentage once it is cleared", () => {
    expect(row(view(confirmed()), "I5")).toMatch(/confirmed.*\d%/);
    expect(row(view(confirmed()), "G3")).toMatch(/suspected.*\d%/);
    expect(row(view(cleared()), "I5")).toMatch(/cleared/);
    for (const html of [view(cleared()), ready(cleared())]) expect(row(html, "I5")).not.toMatch(/\d%/);
    for (const c of CODES) expect(row(view(confirmed()), c)).not.toMatch(/likely|leaning|unsure|possible/);
  });
});

describe("the test with real people", () => {
  const consent = (change: Partial<ComponentProps<typeof StudyConsent>> = {}) => renderToStaticMarkup(<StudyConsent trial={false} stored={0} onAgree={nothing} {...change} />);
  const taking = (trial = false): Session => ({ ...state.finish(guessed()), id: "0000003f9a1c", study: { trial } });
  const end = (session: Session) =>
    renderToStaticMarkup(<Checkpoint session={session} onFinish={nothing} restart={null} study={session.study && <StudyExport session={session} onSaved={nothing} />} />);

  it("starts only for adults who do not study physics and who agree", () => {
    const html = consent();
    const boxes = elements(html, "label").filter((l) => l.includes('type="checkbox"'));
    expect(boxes.every((b) => b.includes(' required=""'))).toBe(true);
    expect(boxes.map(say)).toEqual([expect.stringMatching(/18 or older/), expect.stringMatching(/not studying or teaching physics/), expect.stringMatching(/I agree/)]);
    // the browser says which box is missing, which a switched-off button would not
    expect(isOff(html, "Agree and start")).toBe(false);
  });

  it("says before the start where the sentences go, what is kept and how to stop", () => {
    for (const x of [/Claude, an AI service by Anthropic/, /your pick and how sure you were/, /Leave out names/, /random code/, /totals only/, /stop at any time/]) expect(say(consent())).toMatch(x);
  });

  it("does not give away that the lab will guess, and names no intuition", () => {
    expect(say(consent()).replaceAll("Intuition Lab", "")).not.toMatch(/guess|slip|intuition/i);
    expect(named(consent())).toEqual([]);
  });

  it("warns before it replaces predictions that are already in this browser", () => {
    expect(say(consent())).not.toMatch(/erases/);
    expect(say(consent({ stored: 1 }))).toMatch(/erases the 1 prediction stored in this browser/);
    expect(say(consent({ stored: 3 }))).toMatch(/erases the 3 predictions stored in this browser/);
  });

  it("marks a trial run at the start and at the end", () => {
    const tag = /Trial run, not counted/;
    expect([consent({ trial: true }), end(taking(true))].map((html) => tag.test(say(html)))).toEqual([true, true]);
    expect([consent(), end(taking())].map((html) => tag.test(say(html)))).toEqual([false, false]);
  });

  it("ends with the file and its code, before the profile", () => {
    const text = say(end(taking()));
    expect(text).toMatch(/3F9A1C/);
    const places = ["Save my file", "Copy as text", "See my profile"].map((x) => text.indexOf(x));
    expect(places[0]).toBeGreaterThan(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(button(end(state.finish(guessed())), "Save my file")).toBeUndefined();
  });

  it("cannot be erased on the profile page, where the file is out of sight", () => {
    const page = (session: Session) => renderToStaticMarkup(<ProfileView session={session} onReset={nothing} />);
    expect(button(page(taking()), "Start over")).toBeUndefined();
    expect(button(page(state.finish(guessed())), "Start over")).toBeDefined();
  });
});
