import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Checkpoint } from "@/components/lab/Checkpoint";
import { EMPTY_DRAFT, Scenario } from "@/components/lab/Scenario";
import { ProfileView } from "@/components/profile/ProfileClient";
import { ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import * as state from "@/lib/session-state";
import { CODES, type Code, type ExplainResult, type Session, type Step } from "@/lib/types";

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
  const item = getItem(session?.open ?? state.nextItemId(session)!);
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
    const places = ["Surprise: not what you predicted", "You will pick", "So that is your idea", "Show the explanation"].map((x) => text.indexOf(x));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(-1);
  });

  it("has one place to move the focus to", () => {
    for (const html of [predict, why, watch, reveal]) expect(html.match(/ id="now"/g)).toHaveLength(1);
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

  it("gives each intuition a status, and no percentage once it is cleared", () => {
    expect(row(view(confirmed()), "I5")).toMatch(/confirmed.*\d%/);
    expect(row(view(confirmed()), "G3")).toMatch(/suspected.*\d%/);
    expect(row(view(cleared()), "I5")).toMatch(/cleared/);
    for (const html of [view(cleared()), ready(cleared())]) expect(row(html, "I5")).not.toMatch(/\d%/);
    for (const c of CODES) expect(row(view(confirmed()), c)).not.toMatch(/likely|leaning|unsure|possible/);
  });
});
