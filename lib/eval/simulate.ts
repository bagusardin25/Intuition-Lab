// Simulated learners: does the profile recover intuitions we planted ourselves?
//
// This checks the engine, not learning. Each synthetic learner holds a known set of intuitions and answers through
// the engine's own response model, except in the stress conditions, where the learner breaks an assumption of that
// model. Every policy sees the same learners and the same answers to the same items (common random numbers), so
// differences between policies come from the order of the items only.

import { FIRST_ITEM_ID, ITEMS, getItem } from "@/lib/data/items";
import { priorMarginals } from "@/lib/data/misconceptions";
import { seededRandom } from "@/lib/data/present";
import { DEFAULT_PARAMS, DEFAULT_STOP, family, likelihood, selectNext, updateWithPrediction, type SelectionPolicy } from "@/lib/engine";
import { SUSPECT_AT, statuses, verdict } from "@/lib/guess";
import { atCheckpoint, leave, newSession, nextItemId, predict } from "@/lib/session-state";
import { CODES, type Code, type Confidence, type Item, type Marginals } from "@/lib/types";

export const POLICIES: SelectionPolicy[] = ["adaptive", "fixed", "random"];

export interface Condition {
  id: string;
  label: string;
  description: string;
  /** chance of an answer that fits none of the learner's ideas (the engine assumes 12 %) */
  slip: number;
  /** chance that a held intuition is not used in a given scenario */
  lapse: number;
  /** share of learners whose five impetus-like intuitions come as a package */
  linked: number;
  /** how common each intuition really is: as the engine assumes, or mirrored (1 − assumption) */
  prevalence: "assumed" | "mirrored";
  /** learners who always say "certain" but answer like someone who is unsure */
  overconfident: boolean;
}

const base = { slip: DEFAULT_PARAMS.slip, lapse: 0, linked: 0, prevalence: "assumed", overconfident: false } as const;

export const CONDITIONS: Condition[] = [
  { ...base, id: "matched", label: "Learners fit the model", description: "Learners answer exactly as the engine assumes." },
  { ...base, id: "careless", label: "Careless", description: "25% of answers are slips instead of the assumed 12%.", slip: 0.25 },
  { ...base, id: "situational", label: "Depends on the situation", description: "A held intuition stays silent in 30% of the scenarios that touch it.", lapse: 0.3 },
  { ...base, id: "linked", label: "Linked intuitions", description: "In half of the learners, five impetus-like intuitions come as a package.", linked: 0.5 },
  { ...base, id: "priors", label: "Wrong starting averages", description: "Intuitions are as common as 100% minus the assumed starting value.", prevalence: "mirrored" },
  { ...base, id: "overconfident", label: "Overconfident", description: "Learners always say “certain” but answer like someone who is unsure.", overconfident: true },
];

const LINKED: Code[] = ["I3", "I5", "G5", "AF2", "CI"];

interface Learner {
  held: Set<Code>;
  /** answer and stated confidence for every item, fixed in advance */
  answers: Map<string, { optionId: string; confidence: Confidence }>;
  order: Item[];
}

/** `blank`: a learner who holds none of the intuitions. The usual draw gives only about 1 % of those. */
function makeLearner(c: Condition, random: () => number, blank = false): Learner {
  const prior = priorMarginals();
  const rate = (code: Code) => (blank ? 0 : c.prevalence === "mirrored" ? 1 - prior[code] : prior[code]);
  const shared = random() < c.linked ? random() : null;
  const held = new Set(CODES.filter((code) => (shared !== null && LINKED.includes(code) ? shared : random()) < rate(code)));

  const answers = new Map<string, { optionId: string; confidence: Confidence }>();
  for (const item of ITEMS) {
    const active = new Set(item.relevant.filter((code) => held.has(code) && random() >= c.lapse));
    const stated = c.overconfident ? 3 : ((1 + Math.floor(random() * 3)) as Confidence);
    const actual = c.overconfident ? 1 : stated;
    let u = random();
    let optionId = item.options[item.options.length - 1].id;
    for (const o of item.options) {
      u -= likelihood(item, active, o.id, actual, { ...DEFAULT_PARAMS, slip: c.slip });
      if (u <= 0) {
        optionId = o.id;
        break;
      }
    }
    answers.set(item.id, { optionId, confidence: stated });
  }

  const order = [...ITEMS];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { held, answers, order };
}

/** Share of the eight intuitions put on the right side of 50 %, and the Brier score. */
function grade(m: Marginals, held: Set<Code>) {
  let right = 0;
  let brier = 0;
  for (const code of CODES) {
    const truth = held.has(code) ? 1 : 0;
    if (m[code] >= 0.5 === Boolean(truth)) right++;
    brier += (m[code] - truth) ** 2;
  }
  return { accuracy: right / CODES.length, brier: brier / CODES.length };
}

/**
 * The lab as a student meets it, through the app's own session code: a sealed guess decides the next scenario when the
 * lab can make one. Grades after 0, 1, 2 … 12 predictions, the profile at the full budget, where the lab stops, the
 * guesses and the confirmed intuitions.
 */
function runLab(learner: Learner) {
  let s = newSession("");
  const grades = [grade(s.profile.marginals, learner.held)];
  let stopAt: number | null = null;
  let end = s.profile.marginals;
  for (let n = 1; n <= ITEMS.length; n++) {
    const id = nextItemId(s)!;
    const a = learner.answers.get(id)!;
    s = leave(predict(s, id, a.optionId, a.confidence));
    grades.push(grade(s.profile.marginals, learner.held));
    if (n === DEFAULT_STOP.maxItems) end = s.profile.marginals;
    if (stopAt === null && atCheckpoint(s)) stopAt = n;
  }
  const status = statuses(s);
  const guesses = s.slips.map((x) => ({ p: x.p, chance: x.chance, hit: verdict(x, s.responses.find((r) => r.itemId === x.itemId)) === "hit" }));
  return { grades, end, stopAt: stopAt!, guesses, confirmed: CODES.filter((c) => status[c] === "confirmed") };
}

/**
 * An order without guesses: grades after 0, 1, 2 … 12 predictions and the profile at the full budget.
 * `secondLook: false` leaves out the retest of an intuition that looks likely after one scenario.
 */
function runLearner(policy: SelectionPolicy, learner: Learner, secondLook = true) {
  let m = priorMarginals();
  const answered = new Set<string>();
  const grades = [grade(m, learner.held)];
  let last: string | undefined;
  let end = m;
  for (let n = 1; n <= ITEMS.length; n++) {
    const item =
      policy === "random"
        ? learner.order[n - 1]
        : n === 1
          ? getItem(FIRST_ITEM_ID)
          : selectNext(m, ITEMS, answered, { policy, lastFamily: last, secondLook })!;
    const a = learner.answers.get(item.id)!;
    m = updateWithPrediction(m, item, a.optionId, a.confidence);
    answered.add(item.id);
    last = family(item);
    grades.push(grade(m, learner.held));
    if (n === DEFAULT_STOP.maxItems) end = m;
  }
  return { grades, end };
}

const atLeast = (m: Marginals, p: number) => CODES.filter((c) => m[c] >= p);

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Mean of paired differences with a 95 % interval. */
function paired(a: number[], b: number[]) {
  const d = a.map((x, i) => x - b[i]);
  const mu = mean(d);
  const sd = Math.sqrt(mean(d.map((x) => (x - mu) ** 2)));
  const half = (1.96 * sd) / Math.sqrt(d.length);
  return { diff: mu, low: mu - half, high: mu + half };
}

export interface ConditionReport {
  id: string;
  label: string;
  description: string;
  /** index = number of predictions made (0 = the assumed averages alone) */
  accuracy: Record<SelectionPolicy, number[]>;
  brier: Record<SelectionPolicy, number[]>;
  /** adaptive minus the other order, in accuracy, same learners */
  adaptiveVs: { policy: SelectionPolicy; after: number; diff: number; low: number; high: number }[];
  /** predictions each order needs to reach what adaptive reaches after 5 */
  neededToMatchAdaptive5: Record<SelectionPolicy, number | null>;
  /**
   * What the lab names after the full budget. before: every intuition at 60 % or more, in the adaptive order without
   * guesses. after: only the intuitions whose sealed guess came true.
   * falseLabel: the share of learners who get a name although they hold nothing, in a group of their own.
   */
  labels: Record<"before" | "after", { falseLabel: number; precision: number; recall: number }>;
  /** Sealed guesses, all from picks (kind A): simulated learners give no reasons. stated = what the lab said its odds were. */
  guessesFromPicks: { hit: number; chance: number; stated: number; perLearner: number };
  /**
   * Of the intuitions called likely after the full budget (adaptive order), the share the learner really held, and the
   * profile's accuracy at that point: as the app does it, where a sealed guess is the second test, and without guesses
   * or a second look.
   */
  secondLook: Record<"with" | "without", { likelyRight: number; accuracy: number }>;
  /** the app's stopping rule, adaptive order */
  stopping: { meanPredictions: number; stoppedBeforeMax: number };
}

export function runCondition(c: Condition, learners: number, seed: number): ConditionReport {
  const random = seededRandom(`${c.id}:${seed}`);
  const people = Array.from({ length: learners }, () => makeLearner(c, random));
  const lab = people.map(runLab);
  const runs = { adaptive: lab, fixed: people.map((l) => runLearner("fixed", l)), random: people.map((l) => runLearner("random", l)) };
  const curve = (p: SelectionPolicy, key: "accuracy" | "brier") => Array.from({ length: ITEMS.length + 1 }, (_, n) => mean(runs[p].map((r) => r.grades[n][key])));
  const each = <T,>(f: (p: SelectionPolicy) => T) => Object.fromEntries(POLICIES.map((p) => [p, f(p)])) as Record<SelectionPolicy, T>;

  const right = (named: Code[][]) => named.reduce((a, codes, i) => a + codes.filter((x) => people[i].held.has(x)).length, 0);
  const precision = (named: Code[][]) => right(named) / named.flat().length;
  const claims = (rs: Pick<ReturnType<typeof runLearner>, "grades" | "end">[]) => ({
    likelyRight: precision(rs.map((r) => atLeast(r.end, DEFAULT_STOP.hi))),
    accuracy: mean(rs.map((r) => r.grades[DEFAULT_STOP.maxItems].accuracy)),
  });

  const blankRandom = seededRandom(`${c.id}:${seed}:blank`);
  const blanks = Array.from({ length: learners }, () => makeLearner(c, blankRandom, true));
  const labels = (named: Code[][], ofBlanks: Code[][]) => ({
    falseLabel: mean(ofBlanks.map((codes) => (codes.length > 0 ? 1 : 0))),
    precision: precision(named),
    recall: right(named) / people.reduce((a, l) => a + l.held.size, 0),
  });
  const suspectedNoGuess = (l: Learner) => atLeast(runLearner("adaptive", l).end, SUSPECT_AT);
  const guesses = lab.flatMap((r) => r.guesses);

  const accuracy = each((p) => curve(p, "accuracy"));
  const target = accuracy.adaptive[5];
  const at = (p: SelectionPolicy, n: number) => runs[p].map((r) => r.grades[n].accuracy);
  return {
    id: c.id,
    label: c.label,
    description: c.description,
    accuracy,
    brier: each((p) => curve(p, "brier")),
    adaptiveVs: (["fixed", "random"] as const).flatMap((policy) => [5, 8].map((after) => ({ policy, after, ...paired(at("adaptive", after), at(policy, after)) }))),
    neededToMatchAdaptive5: each((p) => {
      const n = accuracy[p].findIndex((x) => x >= target);
      return n === -1 ? null : n;
    }),
    labels: {
      before: labels(people.map(suspectedNoGuess), blanks.map(suspectedNoGuess)),
      after: labels(lab.map((r) => r.confirmed), blanks.map((l) => runLab(l).confirmed)),
    },
    guessesFromPicks: {
      hit: mean(guesses.map((g) => (g.hit ? 1 : 0))),
      chance: mean(guesses.map((g) => g.chance)),
      stated: mean(guesses.map((g) => g.p)),
      perLearner: guesses.length / learners,
    },
    secondLook: { with: claims(lab), without: claims(people.map((l) => runLearner("adaptive", l, false))) },
    stopping: {
      meanPredictions: mean(lab.map((r) => r.stopAt)),
      stoppedBeforeMax: mean(lab.map((r) => (r.stopAt < DEFAULT_STOP.maxItems ? 1 : 0))),
    },
  };
}

export interface EvalReport {
  generatedAt: string;
  command: string;
  learners: number;
  seed: number;
  conditions: ConditionReport[];
}
