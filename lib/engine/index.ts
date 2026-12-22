// Intuition Lab diagnostic engine — pure TypeScript, shared by the browser and the eval script.
//
// Model
// - Each misconception m is a binary latent h_m (held / not held). The profile keeps independent
//   marginals P(h_m = 1) (a factored belief).
// - An item touches a small set R of misconceptions (≤ 3). For a response we do an exact Bayesian
//   update over the 2^|R| joint states (prior = product of marginals), then marginalise back
//   (assumed-density filtering).
// - Response model: a learner whose held set (within R) is H answers "model-driven" with weight
//   λ(confidence), otherwise uniformly at random. Model-driven: if H is empty, the correct option
//   with probability 1 − ε; otherwise options whose signature overlaps H share 1 − ε in proportion
//   to the overlap. ε (slip) mass is spread over the remaining options.
// - No probability leaves 5-95 %: with two to four scenarios per intuition the lab never knows more than that.
// - Next item = the unanswered item with the largest expected information gain (expected drop in
//   summed binary entropy of the marginals), assuming medium confidence. From the fifth prediction on, an
//   intuition that looks likely after a single scenario is tested a second time first. In the lab a sealed guess goes
//   before all of this (lib/guess.ts).

import { CODES, type Code, type Confidence, type ExplainTag, type Item, type Marginals } from "@/lib/types";

export interface EngineParams {
  slip: number;
  lambda: Record<Confidence, number>;
  /** no marginal goes above this value, or below 1 − this value */
  certainty: number;
}

export const DEFAULT_PARAMS: EngineParams = {
  slip: 0.12,
  lambda: { 1: 0.55, 2: 0.8, 3: 0.92 },
  certainty: 0.95,
};

type Joint = { held: Set<Code>; p: number }[];

function subsets(codes: Code[]): Set<Code>[] {
  const out: Set<Code>[] = [];
  const n = codes.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const s = new Set<Code>();
    for (let i = 0; i < n; i++) if (mask & (1 << i)) s.add(codes[i]);
    out.push(s);
  }
  return out;
}

function priorJoint(m: Marginals, codes: Code[]): Joint {
  return subsets(codes).map((held) => {
    let p = 1;
    for (const c of codes) p *= held.has(c) ? m[c] : 1 - m[c];
    return { held, p };
  });
}

/** Model-driven probability of each option for a given held set (before the guessing mix). */
export function modelDriven(item: Item, held: Set<Code>, params: EngineParams = DEFAULT_PARAMS): Record<string, number> {
  const ids = item.options.map((o) => o.id);
  const k = ids.length;
  const out: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  const overlap = item.options.map((o) => o.signature.filter((c) => held.has(c)).length);
  const totalOverlap = overlap.reduce((a, b) => a + b, 0);
  if (held.size === 0 || totalOverlap === 0) {
    out[item.correctOptionId] = 1 - params.slip;
    const others = ids.filter((id) => id !== item.correctOptionId);
    for (const id of others) out[id] += params.slip / others.length;
    return out;
  }
  const matched = item.options.filter((_, i) => overlap[i] > 0).map((o) => o.id);
  item.options.forEach((o, i) => {
    if (overlap[i] > 0) out[o.id] += ((1 - params.slip) * overlap[i]) / totalOverlap;
  });
  const rest = ids.filter((id) => !matched.includes(id));
  if (rest.length === 0) {
    for (const id of ids) out[id] += params.slip / k;
  } else {
    for (const id of rest) out[id] += params.slip / rest.length;
  }
  return out;
}

export function likelihood(
  item: Item,
  held: Set<Code>,
  optionId: string,
  confidence: Confidence,
  params: EngineParams = DEFAULT_PARAMS,
): number {
  const lam = params.lambda[confidence];
  const k = item.options.length;
  return lam * modelDrivenCached(item, held, params)[optionId] + (1 - lam) / k;
}

// The same few (item, held set, slip) combinations are asked for thousands of times while choosing the next item.
const modelCache = new WeakMap<Item, Map<string, Record<string, number>>>();

function modelDrivenCached(item: Item, held: Set<Code>, params: EngineParams): Record<string, number> {
  let byKey = modelCache.get(item);
  if (!byKey) modelCache.set(item, (byKey = new Map()));
  const key = `${params.slip}|${[...held].join()}`;
  let value = byKey.get(key);
  if (!value) byKey.set(key, (value = modelDriven(item, held, params)));
  return value;
}

function marginalise(joint: Joint, codes: Code[], base: Marginals, params: EngineParams): Marginals {
  const z = joint.reduce((a, s) => a + s.p, 0);
  const out = { ...base };
  for (const c of codes) {
    let pc = 0;
    for (const s of joint) if (s.held.has(c)) pc += s.p;
    out[c] = clamp(pc / z, params);
  }
  return out;
}

function clamp(p: number, params: EngineParams = DEFAULT_PARAMS): number {
  return Math.min(params.certainty, Math.max(1 - params.certainty, p));
}

/** Bayesian update of the profile after one prediction. */
export function updateWithPrediction(
  m: Marginals,
  item: Item,
  optionId: string,
  confidence: Confidence,
  params: EngineParams = DEFAULT_PARAMS,
): Marginals {
  const codes = item.relevant;
  if (codes.length === 0) return { ...m };
  const joint = priorJoint(m, codes).map((s) => ({
    held: s.held,
    p: s.p * likelihood(item, s.held, optionId, confidence, params),
  }));
  return marginalise(joint, codes, m, params);
}

/**
 * Evidence from the coach's reading of the explanation. `start` is the profile before this scenario's prediction.
 *
 * - A tag with probability p multiplies the odds of that intuition by (1 + 9p), at most ×10. The cap is far below
 *   what evidence/tagger-eval.json would allow, because those sentences were constructed by us.
 * - A right prediction with a tagged reason came from the intuition, so it was no evidence against it: the drop that
 *   prediction caused is taken back before the tag counts.
 * - A wrong prediction explained with real physics that overlooks a stated condition ("friction stops it", on ice
 *   without friction) is no evidence for the intuition either: the rise is taken back.
 * - A right prediction with sound reasoning multiplies the odds of the item's intuitions by 0.8.
 */
const TAG_WEIGHT = 9;

export interface Reading {
  tags: ExplainTag[];
  reasoningCorrect: boolean | null;
  overlooked?: boolean;
}

export function updateWithExplanation(m: Marginals, item: Item, reading: Reading, predictionCorrect: boolean, start: Marginals = m): Marginals {
  const out = { ...m };
  const odds = (p: number) => p / (1 - p);
  const prob = (o: number) => o / (1 + o);
  const heard = new Set<Code>();
  for (const t of reading.tags) {
    if (t.p < 0.5) continue;
    heard.add(t.code);
    const base = predictionCorrect ? Math.max(out[t.code], start[t.code]) : out[t.code];
    out[t.code] = clamp(prob(odds(base) * (1 + TAG_WEIGHT * Math.min(1, t.p))));
  }
  for (const c of item.relevant) {
    if (heard.has(c)) continue;
    if (predictionCorrect && reading.reasoningCorrect === true) out[c] = clamp(prob(odds(out[c]) * 0.8));
    if (!predictionCorrect && reading.overlooked) out[c] = Math.min(out[c], start[c]);
  }
  return out;
}

export function entropy(p: number): number {
  if (p <= 0 || p >= 1) return 0;
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

export function totalEntropy(m: Marginals, codes?: Code[]): number {
  const cs = codes ?? (Object.keys(m) as Code[]);
  return cs.reduce((a, c) => a + entropy(m[c]), 0);
}

/** Predictive probability of each option under the current belief. */
export function predictive(
  m: Marginals,
  item: Item,
  confidence: Confidence = 2,
  params: EngineParams = DEFAULT_PARAMS,
): Record<string, number> {
  const joint = priorJoint(m, item.relevant);
  const out: Record<string, number> = {};
  for (const o of item.options) {
    out[o.id] = joint.reduce((a, s) => a + s.p * likelihood(item, s.held, o.id, confidence, params), 0);
  }
  return out;
}

export function expectedInfoGain(
  m: Marginals,
  item: Item,
  params: EngineParams = DEFAULT_PARAMS,
): number {
  const codes = item.relevant;
  if (codes.length === 0) return 0;
  const h0 = totalEntropy(m, codes);
  const pred = predictive(m, item, 2, params);
  let h1 = 0;
  for (const o of item.options) {
    const post = updateWithPrediction(m, item, o.id, 2, params);
    h1 += pred[o.id] * totalEntropy(post, codes);
  }
  return h0 - h1;
}

export interface StopRule {
  minItems: number;
  maxItems: number;
  /** stop when every marginal is below lo or above hi */
  lo: number;
  hi: number;
}

export const DEFAULT_STOP: StopRule = { minItems: 5, maxItems: 8, lo: 0.2, hi: 0.8 };

/** How many of the answered scenarios test each intuition. */
export function timesTested(items: Item[], answered: ReadonlySet<string>): Record<Code, number> {
  const n = Object.fromEntries(CODES.map((c) => [c, 0])) as Record<Code, number>;
  for (const i of items) if (answered.has(i.id)) for (const c of i.relevant) n[c]++;
  return n;
}

/** Intuitions that look likely on the strength of a single scenario. */
export function needsSecondLook(m: Marginals, items: Item[], answered: ReadonlySet<string>, rule: StopRule = DEFAULT_STOP): Code[] {
  const n = timesTested(items, answered);
  return CODES.filter((c) => m[c] >= rule.hi && n[c] < 2);
}

export type SelectionPolicy = "adaptive" | "fixed" | "random";

/**
 * Choose the next item. Adaptive = max expected information gain; when another scenario family
 * is within 90 % of the best gain, prefer it over repeating the previous family (keeps the lab varied).
 * After `minItems` predictions, scenarios that give a likely intuition its second test come first.
 */
export function selectNext(
  m: Marginals,
  items: Item[],
  answered: Set<string>,
  opts: { policy?: SelectionPolicy; lastFamily?: string; rng?: () => number; params?: EngineParams; secondLook?: boolean } = {},
): Item | null {
  let pool = items.filter((i) => !answered.has(i.id));
  if (pool.length === 0) return null;
  const policy = opts.policy ?? "adaptive";
  if (policy === "fixed") return pool[0];
  if (policy === "random") {
    const r = opts.rng ?? Math.random;
    return pool[Math.floor(r() * pool.length)];
  }
  if ((opts.secondLook ?? true) && answered.size >= DEFAULT_STOP.minItems) {
    const due = needsSecondLook(m, items, answered);
    const again = pool.filter((i) => i.relevant.some((c) => due.includes(c)));
    if (again.length > 0) pool = again;
  }
  const scored = pool.map((i) => ({ item: i, g: expectedInfoGain(m, i, opts.params) }));
  scored.sort((a, b) => b.g - a.g);
  const best = scored[0];
  if (opts.lastFamily && family(best.item) === opts.lastFamily) {
    const alt = scored.find((s) => family(s.item) !== opts.lastFamily && s.g >= 0.9 * best.g);
    if (alt) return alt.item;
  }
  return best.item;
}

export function family(item: Item): string {
  const map: Record<string, string> = {
    tableEdge: "projectile",
    planeDrop: "projectile",
    brokenString: "circle",
    curvedTube: "circle",
    dropRace: "falling",
    rollRace: "falling",
    icePuck: "glide",
    puckForces: "glide",
    spaceProbe: "thrust",
    probeBurn: "thrust",
    cartCrash: "pair",
    cartPush: "pair",
  };
  return map[item.scenario] ?? item.scenario;
}

export function isConfident(m: Marginals, rule: StopRule = DEFAULT_STOP): boolean {
  return (Object.values(m) as number[]).every((p) => p <= rule.lo || p >= rule.hi);
}

/** Stop at the budget, or earlier when the profile is clear and no likely intuition rests on one scenario. */
export function shouldStop(m: Marginals, items: Item[], answered: ReadonlySet<string>, rule: StopRule = DEFAULT_STOP): boolean {
  if (answered.size >= rule.maxItems) return true;
  if (answered.size < rule.minItems) return false;
  return isConfident(m, rule) && needsSecondLook(m, items, answered, rule).length === 0;
}
