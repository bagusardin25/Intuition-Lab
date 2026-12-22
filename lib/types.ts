// Shared types for Intuition Lab (PRD §7-8). Used by the UI, the engine, the API and the eval.

import type { Frame } from "@/lib/physics/core";
import type { Built, Params } from "@/lib/physics/models";

export const CODES = ["I3", "I5", "CF", "G3", "G5", "AF2", "CI", "AR1"] as const;
export type Code = (typeof CODES)[number];

export interface Misconception {
  code: Code;
  /** Short name used in the UI. */
  name: string;
  /** How a student might say it, in their own words. */
  studentPhrase: string;
  /** What Newtonian physics says instead (shown only after a prediction is revealed). */
  newtonian: string;
  /** FCI taxonomy reference (Hestenes, Wells & Swackhamer 1992, Table II). */
  fciRef: string;
  /** Assumed prior prevalence (literature-informed, NOT measured). */
  prior: number;
}

export type ScenarioType =
  | "tableEdge"
  | "planeDrop"
  | "brokenString"
  | "curvedTube"
  | "dropRace"
  | "rollRace"
  | "icePuck"
  | "puckForces"
  | "spaceProbe"
  | "probeBurn"
  | "cartCrash"
  | "cartPush"
  /** landing page only */
  | "pendulumCut";

export type Confidence = 1 | 2 | 3;

export interface Vec {
  x: number;
  y: number;
}

export type BodyShape = "ball" | "box" | "probe" | "plane" | "puck";

export interface BodyState {
  id: string;
  shape: BodyShape;
  x: number;
  y: number;
  /** radius for balls/pucks, metres */
  r?: number;
  /** width/height for boxes and planes, metres */
  w?: number;
  h?: number;
  label?: string;
  /** e.g. thruster firing */
  active?: boolean;
}

export interface Gauge {
  label: string;
  /** newtons */
  value: number;
  max: number;
  /** highest value reached so far in the run (peak-hold marker) */
  peak?: number;
}

export interface Arrow {
  bodyId: string;
  /** a claimed force in newtons (drawn with the same scale as the real forces) */
  fx: number;
  fy: number;
  label: string;
}

export interface Link {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface OptionMotion {
  bodies: (t: number) => BodyState[];
  gauges?: (t: number) => Gauge[];
  arrows?: (t: number) => Arrow[];
  /** e.g. a string from the pivot to the ball */
  links?: (t: number) => Link[];
}

export interface ItemOption {
  /** Stable id used by the engine, the graphs and stored sessions. Never shown: in the item bank the correct one is always "A". */
  id: string;
  /** The letter the student sees, set by presentItem() after shuffling. */
  letter?: string;
  label: string;
  signature: Code[];
  motion: OptionMotion;
}

export interface World {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface Given {
  label: string;
  value: string;
}

/** Everything a student needs to know before predicting: the situation, its numbers and its idealisations. */
export interface Brief {
  givens: Given[];
  assumptions: string[];
  /** How to read the stage while it runs (what spacing, arrows and gauges mean). */
  read: string;
}

export interface Readout {
  label: string;
  value: string;
  unit: string;
  /** colour key on the stage */
  tone?: "real" | "force";
  /** Gives away the answer when the forces are the question: shown as "?" until the run. */
  secret?: boolean;
}

export interface LawNote {
  name: string;
  equation: string;
  /** The law applied to this run's numbers, computed from the simulation. */
  numbers: string[];
}

export interface Control {
  key: string;
  label: string;
  unit?: string;
  kind: "range" | "toggle";
  min?: number;
  max?: number;
  step?: number;
}

export interface Plot {
  title: string;
  unit: string;
  series: { label: string; get: (f: Frame, b: Built) => number }[];
  /** The same quantities as the student's prediction implies, or null when it makes no claim about them. */
  predicted?: (optionId: string, t: number) => (number | null)[] | null;
  /** Caption under the graph that says what the amber line is when it is not a direct kinematic prediction. */
  predictedNote?: string;
  /** Time range to show (default: the whole run), e.g. zoomed on a brief collision. */
  window?: (b: Built) => [number, number];
}

export interface ItemSim {
  params: Params;
  controls: Control[];
  build: (p: Params) => Built;
  plot: Plot;
  readouts: (f: Frame, b: Built) => Readout[];
  law: (b: Built, p: Params) => LawNote;
  /** bodies whose velocity arrow is drawn */
  velocity: string[];
  /** The forces are what the student is asked about: keep them hidden until the reveal. */
  forcesAreTheQuestion?: boolean;
  /** Slow-motion windows (simulated seconds) for brief events such as a collision. */
  slow?: (b: Built) => { t0: number; t1: number; rate: number }[];
}

export interface Item {
  id: string;
  scenario: ScenarioType;
  title: string;
  /** Setup the student reads before predicting. */
  prompt: string;
  /** The question they answer. */
  question: string;
  brief: Brief;
  sim: ItemSim;
  /** The real run with default parameters (lazy, cached). */
  readonly real: Built;
  view: "side" | "top";
  world: World;
  /** total simulated seconds */
  readonly duration: number;
  /** playback speed multiplier (0.5 = slow motion) */
  timeScale: number;
  /** seconds between strobe marks, or null */
  strobe: number | null;
  /** which body ids leave trails */
  traced: string[];
  options: ItemOption[];
  correctOptionId: string;
  relevant: Code[];
  /** One-line plain statement of what really happens (shown at reveal). */
  outcome: string;
}

export interface ExplainTag {
  code: Code;
  p: number;
}

export interface ExplainResult {
  tags: ExplainTag[];
  reasoningCorrect: boolean | null;
  /** real physics, but it overlooks a condition the scenario states (friction on ice that has none) */
  overlooked?: boolean;
  coachReply: string;
  followUp: string;
  source: "llm" | "fallback" | "mock";
  model?: string;
}

export interface ExplainRequest {
  itemId: string;
  optionId: string;
  correctOptionId: string;
  confidence: Confidence;
  explanation: string;
}

export interface ReplyRequest {
  itemId: string;
  optionId: string;
  explanation: string;
  /** the coach's question and the student's answer to it */
  question: string;
  answer: string;
}

export interface ReplyResult {
  reply: string;
  source: "llm" | "fallback" | "mock";
}

/**
 * Where the student is once the answer is locked: watching the run, seeing the result, reading the explanation.
 * After a guess that came true there are three more before the explanation: trying to make the idea come true, one
 * sentence on why it never does, and a new test.
 */
export type Step = "watch" | "reveal" | "challenge" | "lesson" | "retest" | "explained";

export interface Response {
  itemId: string;
  optionId: string;
  confidence: Confidence;
  /** the reason, given before the run, and what the coach made of it; no reason means the student skipped it */
  explanation?: string;
  explain?: ExplainResult;
  /** the student's answer to the coach's question, and the coach's last word */
  answer?: string;
  closing?: string;
  /** the slider values tried in the challenge, once it has been opened */
  tried?: number[];
  /** the answer to the new test. It is no prediction of its own: it only decides about the intuition it tests. */
  retest?: Response;
  step: Step;
  /** when the answer was locked, and when the explanation was opened */
  ts: number;
  explainedAt?: number;
}

export type Marginals = Record<Code, number>;

export interface HistoryEntry {
  itemId: string;
  source: "prediction" | "explanation";
  before: Marginals;
  after: Marginals;
}

export interface Profile {
  marginals: Marginals;
  history: HistoryEntry[];
}

/** A guess about one intuition, written down before the student sees the scenario it is about. */
export interface Slip {
  itemId: string;
  code: Code;
  /** where the suspicion came from: the student's picks (A) or a reason (B). Only A is judged by the pick alone. */
  kind: "A" | "B";
  /** every option that fits the intuition */
  optionIds: string[];
  /** the lab's probability that the student picks one of them, and that of a random pick */
  p: number;
  chance: number;
  sealedAt: number;
}

export interface Session {
  id: string;
  startedAt: number;
  responses: Response[];
  profile: Profile;
  done: boolean;
  /** the scenario still on screen: predicted, but "Next" not pressed yet, so a reload can return to it */
  open?: string | null;
  /** every guess so far, the last one possibly about a scenario that is not answered yet */
  slips: Slip[];
  /** only in the test with real people (lib/study): is it a trial run of the tool, and has its file been saved? */
  study?: { trial: boolean; saved?: boolean };
}
