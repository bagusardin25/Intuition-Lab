// Rule-based coach: used as the P5 preview coach and, from P7 on, as the fallback when every
// LLM provider fails. Keyword tagging is deliberately conservative (it abstains when unsure).

import { getItem } from "@/lib/data/items";
import type { Code, ExplainRequest, ExplainResult, ExplainTag } from "@/lib/types";

const PATTERNS: Record<Code, RegExp[]> = {
  I3: [
    /run(s|ning)? out/i,
    /los(e|es|ing) (its |the |all )?(force|energy|momentum|speed|push)/i,
    /(force|energy|push|momentum) (wears|dies|fades|goes) (off|away|out)?/i,
    /(eventually|naturally|always) (slow|stop)/i,
    /(slows?|stops?) (down )?(because|since|as) (it|the)/i,
    /used up/i,
  ],
  I5: [
    /keeps? (on )?(curving|circling|spinning|turning|going round|going around)/i,
    /still (has|have) (the )?(spin|curve|circular)/i,
    /(remembers?|used to) (the )?(circle|curve)/i,
    /continues? (to )?(curve|circle|spin)/i,
  ],
  CF: [
    /centrifugal/i,
    /(flung|thrown|pushed|pulled|flies|fly|shoots?) (straight )?out(ward|wards)?/i,
    /outward (force|push)/i,
    /away from the (centre|center|middle)/i,
  ],
  G3: [
    /heav(y|ier).{0,40}(fall|falls|drop|drops|land|lands|hit|hits).{0,20}(fast|faster|first|sooner|earlier|quicker)/i,
    /(more|bigger) (mass|weight).{0,40}(fall|falls|drop|drops|land|lands).{0,20}(fast|faster|first|sooner)/i,
    /gravity pulls? (harder|more) .{0,30}(so|therefore).{0,20}(fast|faster|first)/i,
  ],
  G5: [
    /gravity (takes over|kicks in|starts|only)/i,
    /(until|once|after) .{0,30}(slows?|runs? out|wears? off|stops?).{0,30}(fall|drop)/i,
    /(forward|sideways) (speed|motion|force) (holds?|keeps?) it up/i,
    /then (it )?(falls|drops) straight down/i,
  ],
  AF2: [
    /needs? (a |some )?(force|push|engine) to (keep )?(move|moving|going)/i,
    /nothing (is )?(pushing|keeping) it/i,
    /no (force|push|engine).{0,25}(stop|stops|won.?t move|can.?t move|falls straight)/i,
    /force (in|along) the direction (of|it.?s) (motion|moving)/i,
    /(something|a force) (must|has to) (keep|be) push/i,
  ],
  CI: [
    /last (force|push)/i,
    /goes? (in )?the (direction|way) (the )?(engine|thruster|force|push) (points|pushes|is)/i,
    /(in between|halfway|average of|splits? the difference)/i,
    /turns? (straight )?(up|sharp)/i,
  ],
  AR1: [
    /(bigger|heavier|more mass|truck).{0,40}(more|greater|harder|stronger) (force|push|impact)/i,
    /(car|smaller|lighter).{0,40}(less|smaller|weaker) (force|push)/i,
    /truck (pushes|hits) harder/i,
  ],
};

const CORRECT_REASONING: RegExp[] = [
  /newton/i,
  /inertia/i,
  /(same|equal|equally) (acceleration|force|time|speed)/i,
  /no (force|friction).{0,30}(keeps?|stays?|same|constant)/i,
  /tangent/i,
  /equal and opposite/i,
  /(straight line|constant velocity|constant speed)/i,
];

export function tagExplanation(text: string, relevant: Code[]): ExplainTag[] {
  const tags: ExplainTag[] = [];
  for (const code of Object.keys(PATTERNS) as Code[]) {
    const hits = PATTERNS[code].filter((re) => re.test(text)).length;
    if (hits === 0) continue;
    const base = relevant.includes(code) ? 0.7 : 0.55;
    tags.push({ code, p: Math.min(0.9, base + 0.1 * (hits - 1)) });
  }
  return tags.sort((a, b) => b.p - a.p);
}

const QUESTIONS: Record<string, Partial<Record<Code | "ok" | "default", string>>> = {
  brokenString: {
    I5: "Once the string is gone, what would still be pulling the ball sideways to keep it curving?",
    CF: "Before the snap, which way was the string pulling the ball — and which way was the ball actually moving at that instant?",
    ok: "Nice. If you whirled it faster, would the path after the snap still be straight? Why?",
    default: "At the moment of the snap, which direction was the ball moving?",
  },
  curvedTube: {
    I5: "Inside the tube, what was bending the marble's path? Is that still there once it leaves?",
    CF: "What would have to push the marble outward once it is out of the tube?",
    ok: "Right. Would a longer, spiral tube change what happens after it leaves?",
    default: "What was the tube doing to the marble while it was inside?",
  },
  tableEdge: {
    G5: "Does gravity wait until the ball has stopped moving forward — or is it pulling from the first instant?",
    AF2: "At the edge, what would remove the ball's forward speed so it drops straight down?",
    ok: "Good. If the ball rolled twice as fast, would it take longer to reach the floor?",
    default: "While it falls, does anything slow its forward motion?",
  },
  planeDrop: {
    AF2: "Just before release the package moves as fast as the plane. What would take that forward speed away?",
    G5: "Is the package falling at all during the first second after release?",
    ok: "Exactly. Where would the pilot see the package if they looked straight down?",
    default: "How fast was the package moving forward at the moment it was released?",
  },
  dropRace: {
    G3: "Gravity pulls harder on the 10 kg ball. Is it also harder to get moving? What does that do to its acceleration?",
    ok: "Right. Why does a feather fall slowly on Earth but not on the Moon?",
    default: "What decides how quickly something speeds up as it falls?",
  },
  rollRace: {
    G3: "Does a bigger mass change how quickly the ball accelerates downward? What about its forward speed?",
    ok: "Good. What would change the landing spot: mass, speed, or table height?",
    default: "Which parts of the motion could mass affect: the falling, the forward motion, or neither?",
  },
  icePuck: {
    I3: "With no friction at all, what would be taking speed away from the puck?",
    ok: "Yes. On real ice it does slow down a little — what is doing that?",
    default: "What does it take to change how fast something is moving?",
  },
  puckForces: {
    I3: "If a force from the hit were still acting, what would that force be doing to the puck's speed?",
    AF2: "Does keeping a steady speed need a force — or does changing speed need one?",
    ok: "Right. So what is a force for, if not for keeping things moving?",
    default: "What would a forward force do to a puck that is already moving?",
  },
  spaceProbe: {
    CI: "Can the probe's velocity change direction instantly, or only bit by bit while the thruster pushes?",
    AF2: "In empty space, what would slow the probe down once the engine is off?",
    I3: "After the burn, is anything taking the probe's speed away?",
    ok: "Nice. What would the path look like if the burn lasted twice as long?",
    default: "What was the probe already doing before the thruster fired?",
  },
  probeBurn: {
    CI: "While the thruster pushes up, does the probe lose its sideways speed of 2 m/s?",
    ok: "Right. Where have you seen the same curve shape before?",
    default: "Which part of the probe's velocity does the thruster change, and which part stays the same?",
  },
  cartCrash: {
    AR1: "The truck pushes on the car. At the same moment, what does the car do to the truck — and how hard?",
    ok: "Yes. Then why does the car end up moving so much faster than the truck slows down?",
    default: "During the bump, who is pushing on whom?",
  },
  cartPush: {
    AR1: "If the pushes are equal and opposite, what makes the pair speed up at all? Look at what the tyres push against.",
    ok: "Right. So which force actually accelerates the truck-and-car pair?",
    default: "While touching, how hard does the car push back on the truck?",
  },
};

const REPLIES: Record<Code, string> = {
  I3: "You're treating motion like a fuel tank that empties.",
  I5: "You're expecting the curve to carry on by itself.",
  CF: "You're picturing an outward push on the object.",
  G3: "You're expecting extra weight to mean a faster fall.",
  G5: "You're expecting gravity to wait for the forward motion to fade.",
  AF2: "You're expecting motion to need a force pushing along with it.",
  CI: "You're expecting the latest push to set the direction straight away.",
  AR1: "You're expecting the bigger object to push harder.",
};

export function fallbackExplain(req: ExplainRequest, source: "fallback" | "mock" = "fallback"): ExplainResult {
  const item = getItem(req.itemId);
  const predictionCorrect = req.optionId === req.correctOptionId;
  const chosen = item.options.find((o) => o.id === req.optionId);
  const tags = tagExplanation(req.explanation, item.relevant);
  const strongest = tags[0]?.code ?? (predictionCorrect ? undefined : chosen?.signature[0]);
  const correctReasoning = CORRECT_REASONING.some((re) => re.test(req.explanation));
  const reasoningCorrect: boolean | null = tags.length > 0 ? false : correctReasoning ? true : null;

  const q = QUESTIONS[item.id] ?? {};
  let coachReply: string;
  let followUp: string;
  if (predictionCorrect && tags.length === 0) {
    coachReply = correctReasoning
      ? "Your prediction and your reasoning line up with what happened."
      : "Your prediction matched what happened. Let's check the reasoning holds up.";
    followUp = q.ok ?? "Can you explain it using the idea of forces changing motion?";
  } else if (predictionCorrect && strongest) {
    coachReply = `Right answer — but ${REPLIES[strongest].charAt(0).toLowerCase()}${REPLIES[strongest].slice(1)} That idea would get other situations wrong.`;
    followUp = q[strongest] ?? q.default ?? "What force is acting at that moment?";
  } else if (strongest) {
    coachReply = `${REPLIES[strongest]} That's one of the most common physics intuitions — worth testing.`;
    followUp = q[strongest] ?? q.default ?? "What force is acting at that moment?";
  } else {
    coachReply = "Thanks — let's dig into the difference between your prediction and what happened.";
    followUp = q.default ?? "What force, if any, acts on the object after it starts moving?";
  }

  return { tags, reasoningCorrect, coachReply, followUp, source };
}
