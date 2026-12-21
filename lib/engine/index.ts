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
// - Next item = the unanswered item with the largest expected information gain (expected drop in
//   summed binary entropy of the marginals), assuming medium confidence.

import type { Code, Confidence, ExplainTag, Item, Marginals } from "@/lib/types";

export interface EngineParams {
  slip: number;
  lambda: Record<Confidence, number>;
}

export const DEFAULT_PARAMS: EngineParams = {
  slip: 0.12,
  lambda: { 1: 0.55, 2: 0.8, 3: 0.92 },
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

function marginalise(joint: Joint, codes: Code[], base: Marginals): Marginals {
  const z = joint.reduce((a, s) => a + s.p, 0);
  const out = { ...base };
  for (const c of codes) {
    let pc = 0;
    for (const s of joint) if (s.held.has(c)) pc += s.p;
    out[c] = clamp(pc / z);
  }
  return out;
}

function clamp(p: number): number {
  return Math.min(0.995, Math.max(0.005, p));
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
  return marginalise(joint, codes, m);
}

/**
 * Evidence from the explanation tagger. A tag with probability p multiplies the odds of that misconception by
 * (1 + 9p), at most ×10, enough for a clearly stated wrong reason to outweigh one right prediction. The cap is
 * far below what evidence/tagger-eval.json would allow, because those sentences were constructed by us.
 * A correct prediction whose reasoning was judged correct multiplies the odds of the item's misconceptions by 0.8.
 */
const TAG_WEIGHT = 9;

export function updateWithExplanation(
  m: Marginals,
  item: Item,
  tags: ExplainTag[],
  reasoningCorrect: boolean | null,
  predictionCorrect: boolean,
): Marginals {
  const out = { ...m };
  const odds = (p: number) => p / (1 - p);
  const prob = (o: number) => o / (1 + o);
  for (const t of tags) {
    if (t.p < 0.5) continue;
    const lr = 1 + TAG_WEIGHT * Math.min(1, t.p);
    out[t.code] = clamp(prob(odds(out[t.code]) * lr));
  }
  if (predictionCorrect && reasoningCorrect === true) {
    for (const c of item.relevant) {
      if (tags.some((t) => t.code === c && t.p >= 0.5)) continue;
      out[c] = clamp(prob(odds(out[c]) * 0.8));
    }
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

export type SelectionPolicy = "adaptive" | "fixed" | "random";

/**
 * Choose the next item. Adaptive = max expected information gain; when another scenario family
 * is within 90 % of the best gain, prefer it over repeating the previous family (keeps the lab varied).
 */
export function selectNext(
  m: Marginals,
  items: Item[],
  answered: Set<string>,
  opts: { policy?: SelectionPolicy; lastFamily?: string; rng?: () => number; params?: EngineParams } = {},
): Item | null {
  const pool = items.filter((i) => !answered.has(i.id));
  if (pool.length === 0) return null;
  const policy = opts.policy ?? "adaptive";
  if (policy === "fixed") return pool[0];
  if (policy === "random") {
    const r = opts.rng ?? Math.random;
    return pool[Math.floor(r() * pool.length)];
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

export interface StopRule {
  minItems: number;
  maxItems: number;
  /** stop when every marginal is below lo or above hi */
  lo: number;
  hi: number;
}

export const DEFAULT_STOP: StopRule = { minItems: 5, maxItems: 8, lo: 0.2, hi: 0.8 };

export function isConfident(m: Marginals, rule: StopRule = DEFAULT_STOP): boolean {
  return (Object.values(m) as number[]).every((p) => p <= rule.lo || p >= rule.hi);
}

export function shouldStop(m: Marginals, nAnswered: number, rule: StopRule = DEFAULT_STOP): boolean {
  if (nAnswered >= rule.maxItems) return true;
  if (nAnswered < rule.minItems) return false;
  return isConfident(m, rule);
}
