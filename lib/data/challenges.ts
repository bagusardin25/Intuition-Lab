// "Try to make your idea come true": what a student may try once a sealed guess about them came true. Each challenge runs
// one lab scenario with a single slider. Everything else keeps the scenario's own numbers, so there is no air
// resistance, and no friction on the ice unless friction is the slider.
// None of the ideas comes true anywhere on its slider: challenges.test.ts runs every position.

import { count } from "@/lib/text";
import type { Code } from "@/lib/types";

interface Challenge {
  itemId: string;
  /** the slider */
  key: string;
  goal: string;
  /** the moment to show after each try, in seconds; the end of the run unless given */
  at?: number;
  /** what the slider changes: one of them, many of them */
  noun: [string, string];
  /** what the tries have shown */
  never: string;
  /** why not, in one sentence that holds in every scenario about this intuition */
  why: string;
}

export const CHALLENGES: Record<Code, Challenge> = {
  I3: {
    itemId: "icePuck",
    key: "v",
    goal: "Make the puck stop by itself.",
    noun: ["speed", "speeds"],
    never: "It never stopped.",
    why: "Motion does not run out: something only slows down while a force acts against it.",
  },
  I5: {
    itemId: "brokenString",
    key: "v",
    goal: "Make the ball keep curving after the string snaps.",
    noun: ["speed", "speeds"],
    never: "It never curved.",
    why: "A path bends only while something pulls or pushes sideways, so once that is gone the object goes straight on.",
  },
  CF: {
    itemId: "brokenString",
    key: "v",
    goal: "Make the ball fly straight out, away from the centre.",
    noun: ["speed", "speeds"],
    never: "It never flew straight out.",
    why: "Nothing pushes outward: the only force points to the centre, and when it ends the object goes on the way it was moving.",
  },
  G3: {
    itemId: "dropRace",
    key: "mHeavy",
    goal: "Make the heavy ball land first.",
    noun: ["mass", "masses"],
    never: "It never landed first.",
    why: "A heavier object is pulled harder but is also harder to speed up, and the two cancel out exactly.",
  },
  G5: {
    itemId: "tableEdge",
    key: "v",
    goal: "Make the ball fly level for a moment before it falls.",
    noun: ["speed", "speeds"],
    never: "It never stayed level.",
    why: "Gravity pulls from the very first instant, however fast the object is moving forward.",
  },
  AF2: {
    itemId: "puckForces",
    key: "mu",
    goal: "Make a force appear that pushes the puck forward.",
    at: 1, // it still slides, whatever the friction, so the only force is there to see
    noun: ["friction level", "friction levels"],
    never: "No force ever pushed it forward.",
    why: "Nothing has to push a moving object to keep it moving: a force is only needed to change its speed or its direction.",
  },
  CI: {
    itemId: "spaceProbe",
    key: "thrust",
    goal: "Make the probe fly exactly the way the engine pushes.",
    noun: ["thrust level", "thrust levels"],
    never: "It never flew exactly that way.",
    why: "A push adds to the motion an object already has; it does not replace it.",
  },
  AR1: {
    itemId: "cartCrash",
    key: "mCar",
    goal: "Make the truck push harder than the car.",
    noun: ["car mass", "car masses"],
    never: "It never pushed harder.",
    why: "When two things push on each other, both pushes are equally hard at every instant, whatever their masses.",
  },
};

/** "6 speeds tried. It never curved." Nothing while nothing has been tried. */
export const tally = (code: Code, tried: number[] = []) => (tried.length > 0 ? `${count(tried.length, ...CHALLENGES[code].noun)} tried. ${CHALLENGES[code].never}` : null);
