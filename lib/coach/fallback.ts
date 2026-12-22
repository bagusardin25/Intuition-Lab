// Offline coach: answers when no AI provider is configured or all of them fail.
// It recognises common phrasings only and stays silent when unsure. Because keyword rules misread people more
// often than an LLM does, its tags are shown to the student but never move the Intuition Profile
// (see explained in lib/session-state.ts). Measured by `npm run eval:tagger`.

import { getItem } from "@/lib/data/items";
import type { Code, ExplainRequest, ExplainResult, ExplainTag, ReplyResult } from "@/lib/types";

const PATTERNS: Record<Code, RegExp[]> = {
  I3: [
    /\brun(s|ning)? out of (force|energy|momentum|speed|push|steam)/i,
    /\blos(e|es|ing) (its |the |all )?(force|energy|momentum|push)/i,
    /\b(force|energy|push|momentum|hit|thrust)\b.{0,30}\b(wears? off|dies (off|out)|fades?|gets? used up|is gone|(getting|gets) weaker)/i,
    /\b(eventually|naturally|always|slowly) (slows?|stops?|los(e|es))\b/i,
    /\bslows? down (on its own|by itself|over time|naturally)/i,
    /\bused up\b/i,
    /\beverything (stops|slows)/i,
  ],
  I5: [
    /\b(keeps?|carry|carries|continues?|still) (on )?(to )?(curv|circl|spin|turn|bend|going (a)?round)/i,
    /\bstill (has|have) (the |its |some )?(spin|curve|circular)/i,
    /\b(used to|remembers?) (the |moving |going )?(in a )?(circle|curve|curving|(a)?round)/i,
    /\bcircular (momentum|motion|force) (left|still|is (just )?(dying|fading))/i,
    /\bpath stays (bent|curved)/i,
  ],
  CF: [
    /\bcentrifugal/i,
    /\b(flung|thrown|pushed|pulled|flies|shoots?|throws it) (straight )?(out(ward|wards)?|away from the (centre|center|middle))\b/i,
    /\boutward(s)? (force|push|pull)/i,
    /\b(push|pull)(es|ed|s)? (it |you )?(out|outward|outwards|to the outside)\b/i,
  ],
  G3: [
    /\bheav(y|ier)\b.{0,40}\b(falls?|drops?|lands?|hits|gets (down|there))\b.{0,20}\b(fast|faster|first|sooner|earlier|quicker)/i,
    /\b(more|bigger) (mass|weight)\b.{0,30}\b(more speed|(falls?|drops?|lands?).{0,20}(fast|faster|first|sooner))/i,
    /\bgravity pulls? (harder|more)\b.{0,30}\bso\b.{0,25}\b(fast|faster|first|quicker|sooner)/i,
    /\btoo (short|low|small)\b.{0,30}\bheav(y|ier)/i,
  ],
  G5: [
    /\bgravity\b.{0,12}\b(takes over|kicks in|gets its turn)/i,
    /\bgravity (does not|doesn'?t|only) (really )?(act|start|pull|work)s?\b.{0,12}\b(until|once|after|when)/i,
    /\b(until|once|after)\b.{0,35}\b(slows?|runs? out|wears? off|stops?|finished|loses its speed)\b.{0,30}\b(falls?|drops?|gravity)/i,
    /\b(forward|sideways) (speed|motion|force|push) (holds?|keeps?) it up/i,
  ],
  AF2: [
    /\b(needs?|must have|has to have) (a |some )?(force|push|engine) to (keep )?(move|moving|going)/i,
    /\bnothing (is |left )?(to )?(pushing|keeping|keep|push)\b/i,
    /\b(no|without (a|an|any)) (force|push|engine)\b.{0,25}\b(stops?|won'?t (move|keep)|can'?t (move|keep)|falls straight)/i,
    /\b(something|a force) (must|has to) (be )?(keep|push)/i,
    /\bforce\b.{0,20}\b(stays with|carries) (it|the)/i,
    /\bmoving\b.{0,12}\bso there (has to|must) be a (force|push)/i,
  ],
  CI: [
    /\b(last|newest|latest) (force|push)\b/i,
    /\b(only )?(goes|moves)( only)? in the (direction|way) (of |that )?(the )?(engine|thruster|force|push)/i,
    /\b(engine|thruster|force|push) points\b.{0,20}\bso (that|it)/i,
    /\b(in between|halfway|average of|splits? the difference)\b/i,
    /\breplaces the (old|first) (motion|direction)/i,
  ],
  AR1: [
    /\b(bigger|heavier|more mass|massive|trucks?)\b.{0,30}\b(more|greater|bigger|harder|stronger) (force|push|impact)/i,
    /\btruck\b.{0,25}\b(push(es|ed)?|hits?) (harder|more)/i,
    /\btruck must push (more|harder)/i,
    /\b(car|smaller|lighter)\b.{0,30}\b(less|smaller|weaker) (force|push)/i,
    /\bcar gets hit (way |much |a lot )?(more|harder)/i,
  ],
};

const CORRECT_REASONING: RegExp[] = [
  /\bnewton'?s (first|second|third|1st|2nd|3rd)/i,
  /\binertia\b/i,
  /\bsame (acceleration|time|speed|forward speed)/i,
  /\bno (force|friction)\b.{0,40}\b(keeps?|stays?|same|constant|straight)/i,
  /\btangent/i,
  /\bequal and opposite/i,
  /\b(straight line|goes straight|constant (velocity|speed|acceleration))/i,
  /\bmass\b.{0,15}\bcancels?/i,
  /\bnet force is (zero|0)/i,
];

const CLAUSE_BREAK = /[.;:!?,]|\b(?:but|because|since|although|though|so|then|while)\b/gi;
const REJECTS = /\b(no|not|never|nothing|none|isn'?t|aren'?t|wasn'?t|doesn'?t|don'?t|didn'?t|won'?t|wouldn'?t|can'?t|cannot|no longer|used to (?:think|believe)|forgot(?: that)?)\b/i;

/** Is the idea at `index` being rejected? True when the words before it in the same clause negate it. */
function isRejected(text: string, index: number): boolean {
  const before = text.slice(0, index);
  let from = 0;
  for (const m of before.matchAll(CLAUSE_BREAK)) from = m.index + m[0].length;
  return REJECTS.test(before.slice(from));
}

const states = (text: string, re: RegExp): boolean => {
  const m = re.exec(text);
  return m !== null && !isRejected(text, m.index);
};

export function tagExplanation(text: string, relevant: Code[]): ExplainTag[] {
  const tags: ExplainTag[] = [];
  for (const code of Object.keys(PATTERNS) as Code[]) {
    // An intuition this scenario does not test is more likely a misreading than a finding.
    if (!relevant.includes(code)) continue;
    const hits = PATTERNS[code].filter((re) => states(text, re)).length;
    if (hits > 0) tags.push({ code, p: Math.min(0.9, 0.7 + 0.1 * (hits - 1)) });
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
  // the new tests
  fasterSpin: {
    I5: "What could still bend the path once the string is gone?",
    CF: "Which way did the string pull, and does anything ever push the ball away from the centre?",
    ok: "Right. What would a slower ball do after the snap?",
    default: "Which way was the ball moving at the instant of the snap?",
  },
  lowStep: {
    G5: "A faster ball gets farther before it lands. Does it also start falling later?",
    ok: "Good. Which ball lands first: one that is simply dropped from this height, or this one?",
    default: "What pulls on the ball in the first instant after the edge?",
  },
  wallDrop: {
    G3: "The 25 kg ball is pulled 25 times harder. How much harder is it to speed up?",
    ok: "Right. What would change if the wall were twice as high?",
    default: "What sets how fast each ball speeds up?",
  },
  harderHit: {
    I3: "What is taking speed away from the puck on this ice?",
    AF2: "What would have to happen to the puck for its speed to drop to zero?",
    ok: "Right. What did the harder hit change, and what did it leave the same?",
    default: "Once the stick lets go, what still pushes or pulls the puck along the ice?",
  },
  shortBurst: {
    CI: "What happens to the 2 m/s the probe already had when the engine fires?",
    ok: "Nice. How would the path change if the same burst lasted twice as long?",
    default: "What was the probe already doing before the burst?",
  },
  heavyCar: {
    AR1: "The armoured car is twice as heavy. What differs between the two vehicles: the push each one gets, or how much its motion changes?",
    ok: "Right. Then why does the truck's speed change more than the car's?",
    default: "While the bumpers touch, what is pushing on the truck?",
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
  const soundReasoning = tags.length === 0 && CORRECT_REASONING.some((re) => states(req.explanation, re));
  const heard = tags[0]?.code;
  // Without a tag, a wrong prediction still says something: the option itself follows from an intuition.
  const behindChoice = predictionCorrect || soundReasoning ? undefined : chosen?.signature[0];
  const reasoningCorrect: boolean | null = tags.length > 0 ? false : soundReasoning ? true : null;

  const q = QUESTIONS[item.id] ?? {};
  let coachReply: string;
  let followUp: string;
  if (predictionCorrect && heard) {
    coachReply = `Right answer — but ${REPLIES[heard].charAt(0).toLowerCase()}${REPLIES[heard].slice(1)} That idea would get other situations wrong.`;
    followUp = q[heard] ?? q.default ?? "What force is acting at that moment?";
  } else if (predictionCorrect) {
    coachReply = soundReasoning
      ? "Your prediction and your reasoning line up with what happened."
      : "Your prediction matched what happened. Let's check the reasoning holds up.";
    followUp = q.ok ?? "Can you explain it using the idea of forces changing motion?";
  } else if (soundReasoning) {
    coachReply = "That explanation fits what happened, even though your prediction didn't. That's the update that counts.";
    followUp = q.ok ?? "Where else would the same idea apply?";
  } else if (heard ?? behindChoice) {
    const code = (heard ?? behindChoice)!;
    coachReply = `${REPLIES[code]} That's one of the most common physics intuitions — worth testing.`;
    followUp = q[code] ?? q.default ?? "What force is acting at that moment?";
  } else {
    coachReply = "Thanks — let's dig into the difference between your prediction and what happened.";
    followUp = q.default ?? "What force, if any, acts on the object after it starts moving?";
  }

  return { tags, reasoningCorrect, coachReply, followUp, source };
}

/** Offline, nobody reads the answer: say so by pointing to the explanation instead of judging it. */
export const fallbackClosing = (source: "fallback" | "mock" = "fallback"): ReplyResult => ({
  reply: "Compare your answer with the explanation at the end of this scenario.",
  source,
});
