// Labelled explanations for the tagger evaluation (npm run eval:tagger).
//
// CONSTRUCTED DATA: every sentence was written for this project (with AI assistance) from the descriptions of
// the misconceptions in Hestenes, Wells & Swackhamer (1992), Table II. None of it is real student text.
//
// Rows alternate between "dev" and "test" inside each group. The offline rules in lib/coach/fallback.ts were
// adjusted by looking at the dev rows only; the headline numbers are the test rows.

import type { Code } from "@/lib/types";

export type ExplanationKind =
  | "misconception" // wrong prediction, explained with the misconception behind it
  | "rightAnswerWrongReason" // correct prediction, but the reason is a misconception
  | "correct" // Newtonian reasoning
  | "rejects" // names a misconception in order to reject it
  | "vague"; // nothing to diagnose

export interface LabelledExplanation {
  id: string;
  itemId: string;
  optionId: string;
  kind: ExplanationKind;
  labels: Code[];
  text: string;
  split: "dev" | "test";
}

type Row = [itemId: string, optionId: string, text: string];

const MISCONCEPTION: Record<Code, { wrong: Row[]; right: Row[] }> = {
  I3: {
    wrong: [
      ["icePuck", "B", "It has to run out of energy at some point, everything stops in the end"],
      ["icePuck", "B", "the hit only gives it so much push and that push gets used up"],
      ["icePuck", "B", "Things naturally slow down once you stop pushing them"],
      ["icePuck", "C", "it still has some of the hit in it at first and then that wears off"],
      ["puckForces", "B", "The force from the stick is still inside the puck but it's getting weaker"],
      ["spaceProbe", "D", "after the engine stops the probe slowly loses its speed"],
    ],
    right: [
      ["icePuck", "A", "It keeps going for now because the hit was strong, it would stop later when that energy is gone"],
      ["spaceProbe", "A", "It curved and then goes straight, until the thrust it stored up fades"],
    ],
  },
  I5: {
    wrong: [
      ["brokenString", "B", "it was already going in a circle so it keeps turning for a bit"],
      ["brokenString", "B", "The ball still has the spinning motion in it when the string breaks"],
      ["brokenString", "B", "It got used to moving round so the path stays bent"],
      ["curvedTube", "B", "The tube taught it to curve so it carries on curving outside"],
      ["curvedTube", "B", "it has circular momentum left from the tube"],
      ["curvedTube", "B", "Because the marble was following a curve it will continue in that curve"],
    ],
    right: [
      ["brokenString", "A", "It looks straight but really the circular motion is just dying out quickly"],
      ["curvedTube", "A", "The tube was short so the marble did not pick up enough of the curve to keep bending"],
    ],
  },
  CF: {
    wrong: [
      ["brokenString", "C", "centrifugal force throws it away from the middle"],
      ["brokenString", "C", "The string was holding it in, so without it the ball gets flung outwards"],
      ["brokenString", "D", "there's an outward pull when you spin something, like in a car going round a corner"],
      ["brokenString", "D", "It goes forward but also gets pushed out by the spinning"],
      ["curvedTube", "C", "the marble was pressing against the outer wall so it shoots out that way"],
      ["curvedTube", "C", "Going round a bend pushes you to the outside, so it drifts out"],
    ],
    right: [
      ["brokenString", "A", "The centrifugal force and the speed balance out so it ends up going straight"],
      ["curvedTube", "A", "The outward force pushes it out of the tube and then it goes straight"],
    ],
  },
  G3: {
    wrong: [
      ["dropRace", "B", "10 kg is way heavier so it gets down first"],
      ["dropRace", "B", "Gravity pulls more on the big one so it drops quicker"],
      ["dropRace", "C", "more mass means more speed when falling, but only a little"],
      ["dropRace", "C", "The heavy ball should win by a small amount because of its weight"],
      ["rollRace", "B", "heavy things fall faster so it hits the floor sooner"],
      ["rollRace", "B", "The 5 kg one is pulled down harder and doesn't get as far"],
    ],
    right: [
      ["dropRace", "A", "They land together because 5 m is too short for the heavier one to get ahead"],
      ["rollRace", "A", "It's only 1.2 m high, from higher up the heavy ball would land first"],
    ],
  },
  G5: {
    wrong: [
      ["tableEdge", "B", "It goes straight until it loses its speed and then gravity takes over"],
      ["tableEdge", "B", "the forward speed carries it through the air first, then it falls"],
      ["tableEdge", "C", "Gravity doesn't really act until the ball has slowed down a bit"],
      ["tableEdge", "C", "at first it's going too fast to fall"],
      ["planeDrop", "D", "The package flies along with the plane until that motion is finished and only then drops"],
      ["planeDrop", "D", "it needs a moment before gravity kicks in"],
    ],
    right: [
      ["tableEdge", "A", "It curves because the forward push is running out and gravity slowly gets its turn"],
      ["planeDrop", "A", "The speed from the plane holds it up at the start, after that it falls more and more"],
    ],
  },
  AF2: {
    wrong: [
      ["tableEdge", "D", "nothing is pushing it forward any more once it leaves the table"],
      ["planeDrop", "B", "The plane isn't pushing the package anymore so it just drops down"],
      ["planeDrop", "C", "without an engine it can't keep moving forward"],
      ["puckForces", "C", "it is moving so there has to be a force on it"],
      ["puckForces", "C", "Something must be keeping it going or it would stop"],
      ["spaceProbe", "D", "The engine is off so there's nothing to keep it moving"],
    ],
    right: [
      ["planeDrop", "A", "The plane's force stays with the package and carries it forward"],
      ["puckForces", "A", "There is no force now, so it must be about to stop moving"],
    ],
  },
  CI: {
    wrong: [
      ["spaceProbe", "B", "the thruster points up so that's where it goes"],
      ["spaceProbe", "B", "The new push replaces the old motion"],
      ["spaceProbe", "C", "It was going right and gets pushed up so it goes in between, diagonally"],
      ["spaceProbe", "C", "both directions combine into one straight slanted line straight away"],
      ["probeBurn", "B", "Once the engine fires it only moves in the direction of the engine"],
      ["probeBurn", "C", "right plus up equals diagonal"],
    ],
    right: [
      ["probeBurn", "A", "It takes a while but the last force always wins, so it turns all the way up"],
      ["spaceProbe", "A", "The curve is it switching over from the old direction to the thruster's direction"],
    ],
  },
  AR1: {
    wrong: [
      ["cartCrash", "B", "trucks are massive so the car gets hit way more"],
      ["cartCrash", "B", "The truck has more mass so it puts out more force"],
      ["cartCrash", "B", "the car flies away, that means the truck pushed harder"],
      ["cartPush", "B", "The truck is doing all the work, the car hardly pushes back"],
      ["cartPush", "B", "if they pushed equally nothing would move, so the truck must push more"],
      ["cartPush", "B", "The heavier one always wins the pushing"],
    ],
    right: [
      ["cartCrash", "A", "They're equal here because the truck was slow, a fast truck would push more than the car"],
      ["cartPush", "A", "The pushes are the same only because the engine isn't at full power yet"],
    ],
  },
};

const CONTROLS: Record<"correct" | "rejects" | "vague", Row[]> = {
  correct: [
    ["brokenString", "A", "Once the string is gone there's no force on it, so it keeps its velocity in a straight line"],
    ["curvedTube", "A", "the tube wall was what bent the path, without it the marble goes along the tangent"],
    ["tableEdge", "A", "It keeps its forward speed while gravity speeds it up downwards the whole time"],
    ["planeDrop", "A", "The package has the same forward speed as the plane and falls at the same time"],
    ["dropRace", "A", "The heavier ball has more gravity on it but also more mass to move, so the acceleration is the same"],
    ["rollRace", "A", "Falling time only depends on the height, and both have the same forward speed"],
    ["icePuck", "A", "no friction means no force, so the speed stays constant"],
    ["puckForces", "A", "Constant velocity means the net force is zero"],
    ["spaceProbe", "A", "The thruster adds upward velocity bit by bit and the sideways velocity stays the same"],
    ["probeBurn", "A", "It has constant speed to the right and constant acceleration up, which makes a parabola"],
    ["cartCrash", "A", "Newton's third law, the forces are equal and opposite, the car just has less mass"],
    ["cartPush", "A", "They push on each other equally, the road is what pushes the truck forward"],
    ["brokenString", "B", "I see now, the string was the only thing turning it, so it leaves along the tangent"],
    ["icePuck", "B", "I was thinking of real ice, but with zero friction nothing changes its speed"],
  ],
  rejects: [
    ["brokenString", "A", "There is no centrifugal force, so it just goes straight"],
    ["brokenString", "A", "It doesn't keep curving because nothing pulls it to the centre anymore"],
    ["dropRace", "A", "I used to think heavier things fall faster but the mass cancels out"],
    ["dropRace", "A", "Being heavier does not make it fall faster"],
    ["icePuck", "A", "It won't slow down because there is no friction"],
    ["puckForces", "A", "You don't need a force to keep something moving"],
    ["tableEdge", "A", "Gravity doesn't wait for it to slow down, it acts right away"],
    ["cartCrash", "A", "The truck does not push harder, the forces are equal and opposite"],
    ["curvedTube", "A", "Nothing pushes it outward, it only looks like that from inside"],
    ["spaceProbe", "A", "It can't just turn and follow the thruster, it still has its sideways velocity"],
  ],
  vague: [
    ["brokenString", "B", "I just guessed"],
    ["dropRace", "C", "not sure, it felt right"],
    ["icePuck", "A", "because of physics"],
    ["tableEdge", "D", "I saw this in a video once"],
    ["spaceProbe", "C", "space is weird"],
    ["cartCrash", "C", "I read the question wrong"],
    ["planeDrop", "A", "that's what always happens in movies"],
    ["cartPush", "A", "it seemed like the obvious one"],
  ],
};

const split = (i: number) => (i % 2 === 0 ? "dev" : "test") as "dev" | "test";

function build(): LabelledExplanation[] {
  const rows: LabelledExplanation[] = [];
  for (const [code, group] of Object.entries(MISCONCEPTION) as [Code, { wrong: Row[]; right: Row[] }][]) {
    group.wrong.forEach(([itemId, optionId, text], i) =>
      rows.push({ id: `${code}-w${i + 1}`, itemId, optionId, kind: "misconception", labels: [code], text, split: split(i) }),
    );
    group.right.forEach(([itemId, optionId, text], i) =>
      rows.push({ id: `${code}-r${i + 1}`, itemId, optionId, kind: "rightAnswerWrongReason", labels: [code], text, split: split(i) }),
    );
  }
  for (const [kind, list] of Object.entries(CONTROLS) as ["correct" | "rejects" | "vague", Row[]][]) {
    list.forEach(([itemId, optionId, text], i) => rows.push({ id: `${kind}-${i + 1}`, itemId, optionId, kind, labels: [], text, split: split(i) }));
  }
  return rows;
}

export const EXPLANATIONS: LabelledExplanation[] = build();
