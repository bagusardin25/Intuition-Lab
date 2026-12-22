import { forceOn, sampleAt, speed, type Frame, type Kin } from "@/lib/physics/core";
import * as M from "@/lib/physics/models";
import type { Built, Params } from "@/lib/physics/models";
import type { BodyState, Code, Gauge, Item, ItemOption, ItemSim, OptionMotion } from "@/lib/types";

// Twelve prediction items (6 scenario families × 2 variants) and one new test per family for the repair step, built by
// the same functions with other numbers and options. SI units throughout.
// The correct option is never drawn by hand: it is the force model in lib/physics/models.ts integrated
// numerically (RK4) — see lib/physics/models.test.ts for the checks against closed-form results.
// The other options draw what a specific FCI misconception predicts (signature = Table II codes).
// They share the real setup up to the decision moment and then follow the predicted path.
// Situations are classic mechanics contexts written and drawn by us — no FCI item text is reproduced.

export const G = M.G;

// --- helpers -------------------------------------------------------------------------------------

/** Fixed decimals without "-0.00". */
export function fmt(n: number, d = 2): string {
  return (Math.abs(n) < 0.5 * 10 ** -d ? 0 : n).toFixed(d);
}

const num = (p: Params, k: string) => p[k] as number;
const flag = (p: Params, k: string) => p[k] === true;

function relevantOf(options: ItemOption[]): Code[] {
  return Array.from(new Set(options.flatMap((o) => o.signature)));
}

function opt(id: string, label: string, signature: Code[], motion: OptionMotion): ItemOption {
  return { id, label, signature, motion };
}

/** Lazily built real run for the default parameters. */
function lazy(sim: ItemSim): () => Built {
  let cache: Built | null = null;
  return () => (cache ??= sim.build(sim.params));
}

/** Bodies of a built run at time t, with their drawing sizes. */
export function bodiesAt(b: Built, t: number): BodyState[] {
  const fr = sampleAt(b.traj, t);
  return Object.entries(b.shapes).map(([id, s]) => ({
    id,
    shape: s.shape,
    x: fr.b[id].x,
    y: fr.b[id].y,
    r: s.r,
    w: s.w,
    h: s.h,
    label: s.label,
    active: s.shape === "probe" ? fr.f.some((f) => f.body === id && f.kind === "thrust") : undefined,
  }));
}

function realMotion(real: () => Built, extra: Partial<OptionMotion> = {}): OptionMotion {
  return { bodies: (t) => bodiesAt(real(), t), ...extra };
}

type Override = Partial<Record<string, { x: number; y: number; active?: boolean }>>;

/** A predicted motion: the real setup until the decision moment, then `post(τ, state at decision)`. */
function predicted(real: () => Built, post: (tau: number, s0: Record<string, Kin>) => Override, extra: Partial<OptionMotion> = {}): OptionMotion {
  return {
    bodies: (t) => {
      const b = real();
      const base = bodiesAt(b, t);
      if (t <= b.tDecision) return base;
      const s0 = sampleAt(b.traj, b.tDecision).b;
      const over = post(t - b.tDecision, s0);
      return base.map((bs) => (over[bs.id] ? { ...bs, ...over[bs.id] } : bs));
    },
    ...extra,
  };
}

/**
 * Position of one body of an option's motion, and its velocity over the millisecond before t. Looking back only
 * keeps the landing and the end of the run out of the difference: reaching past them drew a false jump in the graph.
 */
function kinOf(o: OptionMotion, id: string, t: number, h = 1e-3) {
  const at = (tt: number) => o.bodies(tt).find((b) => b.id === id)!;
  const a = at(t - h);
  const m = at(t);
  return { x: m.x, y: m.y, vx: (m.x - a.x) / h, vy: (m.y - a.y) / h };
}

/** Heading of a velocity in degrees, kept continuous over (−135°, 225°]. */
function heading(vx: number, vy: number): number {
  let h = (Math.atan2(vy, vx) * 180) / Math.PI;
  if (h <= -135) h += 360;
  return h;
}

const lastFrame = (b: Built) => b.traj.frames[b.traj.frames.length - 1];
const ev = (b: Built, kind: string, body?: string) => b.traj.events.find((e) => e.kind === kind && (body === undefined || e.body === body));
const gone = (f: Frame, id: string) => f.b[id].resting;

/** The frame to read numbers from: once a body has landed, the last moment of its flight instead of "0.00 m/s". */
function inFlight(f: Frame, b: Built, id: string): Frame {
  if (!gone(f, id)) return f;
  return b.traj.frames.findLast((x) => !gone(x, id)) ?? f;
}

function withReal(base: Omit<Item, "real" | "duration">, real: () => Built): Item {
  return Object.defineProperties(base as Item, {
    real: { get: real, enumerable: true },
    duration: { get: () => real().traj.T, enumerable: true },
  });
}

// ---------------------------------------------------------------------------------------------------
// 1-2. Circular motion, then release: the string snaps / the marble leaves the tube (top view)
// ---------------------------------------------------------------------------------------------------

/** "Keeps curving": the circle continues and slowly widens, leaving tangentially at the same speed v. */
const keepCurving = (tau: number, v: number) => {
  const a = 1.6;
  const rr = 1 + a * tau * tau;
  const phi = (v / Math.sqrt(a)) * Math.atan(Math.sqrt(a) * tau); // ∫ v / r dτ keeps the speed at v
  return { x: rr * Math.cos(phi) - 1, y: rr * Math.sin(phi) };
};
const radialOut = (tau: number, v: number) => ({ x: v * tau, y: 0 });
const diagonalOut = (tau: number, v: number) => ({ x: v * tau * Math.SQRT1_2, y: v * tau * Math.SQRT1_2 });
const angledOut = (tau: number, v: number) => ({ x: v * tau * 0.5, y: v * tau * 0.866 });

function circleItem(cfg: {
  id: string;
  scenario: "brokenString" | "curvedTube";
  kind: "string" | "tube";
  v: number;
  m: number;
  reach: number;
  title: string;
  prompt: string;
  question: string;
  outcome: string;
  options: { id: string; label: string; signature: Code[]; path?: (tau: number, v: number) => { x: number; y: number } }[];
}): Item {
  const isString = cfg.kind === "string";
  const sim: ItemSim = {
    params: { v: cfg.v },
    controls: [{ key: "v", label: "Speed", unit: "m/s", kind: "range", min: 1, max: 5, step: 0.1 }],
    build: (p) => M.circleRelease({ v: num(p, "v") }, cfg.kind, cfg.reach / num(p, "v")),
    plot: {
      title: "Direction of travel",
      unit: "°",
      series: [{ label: "heading", get: (f) => heading(f.b.ball.vx, f.b.ball.vy) }],
      predicted: (oid, t) => {
        const o = options.find((x) => x.id === oid)!;
        const k = kinOf(o.motion, "ball", t);
        return [heading(k.vx, k.vy)];
      },
    },
    readouts: (f, b) => {
      const k = f.b.ball;
      const pull = forceOn(f, "ball");
      const released = f.t >= b.tDecision;
      return [
        { label: "speed |v|", value: fmt(speed(k)), unit: "m/s" },
        { label: "heading", value: fmt(heading(k.vx, k.vy), 0), unit: "°" },
        { label: isString ? "tension T" : "wall force N", value: released ? "0.00" : fmt(pull), unit: "N", tone: "force" },
        { label: "distance from centre", value: fmt(Math.hypot(k.x, k.y)), unit: "m" },
      ];
    },
    law: (b, p) => {
      const v = num(p, "v");
      const F = cfg.m * v * v;
      const end = lastFrame(b).b.ball;
      return {
        name: isString ? "Centripetal force, then Newton's first law" : "The wall makes the turn; outside it, Newton's first law",
        equation: `${isString ? "T" : "N"} = m v² / r  ·  after release ΣF = 0 → v stays constant`,
        numbers: [
          `${isString ? "Tension" : "Wall force"} while turning: ${cfg.m} kg × ${fmt(v)}² / 1.00 m = ${fmt(F, 3)} N, always toward the centre.`,
          `After the ${isString ? "snap" : "exit"} the force is 0 N, so the velocity is frozen: ${fmt(speed(end))} m/s at ${fmt(heading(end.vx, end.vy), 0)}° — straight along the tangent.`,
        ],
      };
    },
    velocity: ["ball"],
  };
  const real = lazy(sim);
  const v0 = cfg.v;
  const options = cfg.options.map((o) =>
    o.path
      ? opt(o.id, o.label, o.signature, predicted(real, (tau, s0) => {
          const q = o.path!(Math.min(tau, cfg.reach / v0), v0);
          return { ball: { x: s0.ball.x + q.x, y: s0.ball.y + q.y } };
        }, isString ? { links: (t) => (t < real().tDecision ? [linkTo(real(), t)] : []) } : {}))
      : opt(o.id, o.label, o.signature, realMotion(real, isString ? { links: (t) => (t < real().tDecision ? [linkTo(real(), t)] : []) } : {})),
  );
  return withReal(
    {
      id: cfg.id,
      scenario: cfg.scenario,
      title: cfg.title,
      prompt: cfg.prompt,
      question: cfg.question,
      brief: {
        givens: [
          { label: isString ? "ball mass" : "marble mass", value: `${cfg.m} kg` },
          { label: isString ? "string length (radius)" : "tube radius", value: "1.00 m" },
          { label: "speed", value: `${fmt(cfg.v)} m/s` },
          { label: isString ? "string tension" : "wall force", value: `m v²/r = ${fmt(cfg.m * cfg.v * cfg.v, 3)} N` },
        ],
        assumptions: [
          "Seen from above: weight points into the screen and the table holds it up, so neither shows in this view.",
          isString ? "No friction with the table; the string is massless and snaps instantly." : "No friction in the tube or on the table.",
        ],
        read: `White marks show the ${isString ? "ball" : "marble"} every ${isString ? "0.07" : "0.08"} s — equal spacing means constant speed. White arrow: velocity. Blue arrow: the ${isString ? "string's pull (tension)" : "wall's push"} toward the centre.`,
      },
      sim,
      view: "top",
      world: { xMin: -2.2, xMax: 3.8, yMin: -1.45, yMax: 2.3 },
      timeScale: 0.6,
      strobe: isString ? 0.07 : 0.08,
      traced: ["ball"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome: cfg.outcome,
    },
    real,
  );
}

function linkTo(b: Built, t: number) {
  const k = sampleAt(b.traj, t).b.ball;
  return { x1: 0, y1: 0, x2: k.x, y2: k.y };
}

const brokenString = () =>
  circleItem({
    id: "brokenString",
    scenario: "brokenString",
    kind: "string",
    v: 3,
    m: 0.1,
    reach: 2.1,
    title: "The string snaps",
    prompt: "Seen from above: a ball on a 1 m string slides in a flat circle on a smooth table, counter-clockwise at 3 m/s. The string snaps when the ball reaches the right-hand side.",
    question: "Which path does the ball take after the snap?",
    outcome:
      "Once the string stops pulling it toward the centre, nothing changes its velocity: it goes straight on, in the direction it had at the snap.",
    options: [
      { id: "A", label: "Straight line, in the direction it was moving", signature: [] },
      { id: "B", label: "Keeps curving, slowly widening", signature: ["I5"], path: keepCurving },
      { id: "C", label: "Straight out, away from the centre", signature: ["CF"], path: radialOut },
      { id: "D", label: "Flies off at an angle, outward", signature: ["CF"], path: diagonalOut },
    ],
  });

const curvedTube = () =>
  circleItem({
    id: "curvedTube",
    scenario: "curvedTube",
    kind: "tube",
    v: 2.5,
    m: 0.02,
    reach: 2.0,
    title: "Out of the tube",
    prompt: "Seen from above: a marble rolls at 2.5 m/s through a half-circle tube (radius 1 m) lying flat on a table, then leaves the tube.",
    question: "What path does the marble follow after it leaves?",
    outcome:
      "The tube walls were the only thing bending its path. Outside the tube the marble moves in a straight line — it has no memory of the curve.",
    options: [
      { id: "A", label: "Straight line out of the tube", signature: [] },
      { id: "B", label: "Keeps curving the way the tube curved", signature: ["I5"], path: keepCurving },
      { id: "C", label: "Drifts outward, away from the curve", signature: ["CF"], path: angledOut },
    ],
  });

const fasterSpin = () =>
  circleItem({
    id: "fasterSpin",
    scenario: "brokenString",
    kind: "string",
    v: 4.5,
    m: 0.1,
    reach: 2.1,
    title: "A faster spin",
    prompt: "Seen from above: a ball whirls around on a 1 m string, on a smooth table, counter-clockwise and at a quick 4.5 m/s. The string snaps when the ball reaches the right-hand side.",
    question: "Where does the ball go once the string has snapped?",
    outcome:
      "Straight on. A faster ball needs a harder pull to stay on the circle, but after the snap nothing pulls it at all, so it keeps the direction it had.",
    options: [
      { id: "A", label: "Straight on, the way it was moving", signature: [] },
      { id: "B", label: "Along a curve that slowly opens up", signature: ["I5"], path: keepCurving },
      { id: "C", label: "Directly away from the centre", signature: ["CF"], path: radialOut },
    ],
  });

// ---------------------------------------------------------------------------------------------------
// 3. Off the edge — a ball rolls off a table (side view)
// ---------------------------------------------------------------------------------------------------

function tableItem(cfg: {
  id: string;
  v: number;
  h: number;
  title: string;
  prompt: string;
  question: string;
  outcome: string;
  /** the right one, the two in which gravity waits, and perhaps "drops at the edge" */
  labels: [string, string, string, string?];
  /** seconds without falling in the second and the third option */
  waits: [number, number];
}): Item {
  const r = 0.06;
  const sim: ItemSim = {
    params: { v: cfg.v, h: cfg.h },
    controls: [
      { key: "v", label: "Speed at the edge", unit: "m/s", kind: "range", min: 0.5, max: 4, step: 0.1 },
      { key: "h", label: "Table height", unit: "m", kind: "range", min: 0.4, max: 1.4, step: 0.05 },
    ],
    build: (p) => M.tableEdge({ v: num(p, "v"), h: num(p, "h") }),
    plot: {
      title: "Velocity components",
      unit: "m/s",
      series: [
        { label: "forward vₓ", get: (f) => (gone(f, "ball") ? NaN : f.b.ball.vx) },
        { label: "vertical v_y", get: (f) => (gone(f, "ball") ? NaN : f.b.ball.vy) },
      ],
      predicted: (oid, t) => {
        const o = options.find((x) => x.id === oid)!;
        const k = kinOf(o.motion, "ball", t);
        if (k.y <= r + 1e-6) return [null, null];
        return [k.vx, k.vy];
      },
    },
    readouts: (f, b) => {
      const k = inFlight(f, b, "ball").b.ball;
      const at = gone(f, "ball") ? " at landing" : "";
      return [
        { label: "x from edge", value: fmt(k.x), unit: "m" },
        { label: "height", value: fmt(k.y - r), unit: "m" },
        { label: `forward vₓ${at}`, value: fmt(k.vx), unit: "m/s" },
        { label: `vertical v_y${at}`, value: fmt(k.vy), unit: "m/s" },
        { label: "net force", value: fmt(Math.hypot(k.ax, k.ay) * b.traj.masses.ball), unit: "N", tone: "force" },
      ];
    },
    law: (b, p) => {
      const v = num(p, "v");
      const h = num(p, "h");
      const land = ev(b, "land")!;
      const tf = land.t - b.tDecision;
      return {
        name: "Projectile motion: two independent motions",
        equation: "x = vₓ t   ·   y = h − ½ g t²",
        numbers: [
          `On the table the normal force cancels gravity (0.2 kg × 9.81 = ${fmt(0.2 * G)} N each way), so ΣF = 0. Past the edge only gravity acts.`,
          `Fall time √(2h/g) = √(2 × ${fmt(h)} / 9.81) = ${fmt(tf, 3)} s; forward distance ${fmt(v)} × ${fmt(tf, 3)} = ${fmt(land.x!, 2)} m. Forward speed stays ${fmt(v)} m/s the whole way.`,
        ],
      };
    },
    velocity: ["ball"],
  };
  const real = lazy(sim);
  const ground = r;
  const fall = (y0: number, tt: number) => Math.max(ground, y0 - 0.5 * G * tt * tt);
  const options = [
    opt("A", cfg.labels[0], [], realMotion(real)),
    opt("B", cfg.labels[1], ["G5"], predicted(real, (tau, s0) => {
      const t1 = cfg.waits[0];
      if (tau < t1) return { ball: { x: s0.ball.x + cfg.v * tau, y: s0.ball.y } };
      return { ball: { x: s0.ball.x + cfg.v * t1, y: fall(s0.ball.y, tau - t1) } };
    })),
    opt("C", cfg.labels[2], ["G5"], predicted(real, (tau, s0) => {
      const t1 = cfg.waits[1];
      const y = tau < t1 ? s0.ball.y : fall(s0.ball.y, tau - t1);
      const tLand = t1 + Math.sqrt((2 * (s0.ball.y - ground)) / G);
      return { ball: { x: s0.ball.x + cfg.v * Math.min(tau, tLand), y } };
    })),
  ];
  if (cfg.labels[3]) {
    options.push(opt("D", cfg.labels[3], ["AF2"], predicted(real, (tau, s0) => ({
      ball: { x: s0.ball.x + 0.02, y: fall(s0.ball.y, tau) },
    }))));
  }
  return withReal(
    {
      id: cfg.id,
      scenario: "tableEdge",
      title: cfg.title,
      prompt: cfg.prompt,
      question: cfg.question,
      brief: {
        givens: [
          { label: "speed at the edge", value: `${fmt(cfg.v)} m/s` },
          { label: "table height", value: `${fmt(cfg.h)} m` },
          { label: "ball mass", value: "0.2 kg" },
          { label: "gravity g", value: "9.81 m/s²" },
        ],
        assumptions: ["No air resistance.", "The ball is treated as a point: its spin is ignored.", "We stop following it when it reaches the floor."],
        read: "White marks every 0.06 s. Horizontal gaps that stay equal mean constant forward speed; vertical gaps that grow mean the fall is speeding up.",
      },
      sim,
      view: "side",
      world: { xMin: -1.3, xMax: 2.3, yMin: -0.15, yMax: 1.55 },
      timeScale: 0.45,
      strobe: 0.06,
      traced: ["ball"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome: cfg.outcome,
    },
    real,
  );
}

const tableEdge = () =>
  tableItem({
    id: "tableEdge",
    v: 2.4,
    h: 1,
    title: "Off the edge",
    prompt: "A ball rolls along a 1 m high table at a steady 2.4 m/s and reaches the edge.",
    question: "What path does it take to the floor?",
    outcome: "It curves from the very first instant: it keeps its forward speed while gravity pulls it down, so the path is a parabola.",
    labels: ["Curves smoothly down to the floor", "Shoots straight out, then drops straight down", "Stays level for a moment, then curves down", "Drops straight down at the edge"],
    waits: [0.375, 0.18],
  });

const lowStep = () =>
  tableItem({
    id: "lowStep",
    v: 3.5,
    h: 0.5,
    title: "Off a low table",
    prompt: "A ball rolls along a low table, only 0.5 m high, at a quick 3.5 m/s and reaches the edge.",
    question: "What does the ball do after the edge?",
    outcome: "It bends down from the first instant. More speed carries it farther, but gravity does not wait for it: the fall takes 0.32 s at any speed.",
    labels: ["Bends down from the very first instant", "Flies level first, then falls straight down", "Flies level for a moment, then bends down"],
    waits: [0.28, 0.14],
  });

// ---------------------------------------------------------------------------------------------------
// 4. Supply drop — a package released from a moving plane (side view)
// ---------------------------------------------------------------------------------------------------

function planeDrop(): Item {
  const sim: ItemSim = {
    params: { v: 12, H: 30, drag: false },
    controls: [
      { key: "v", label: "Plane speed", unit: "m/s", kind: "range", min: 4, max: 20, step: 1 },
      { key: "drag", label: "Air resistance on the package", kind: "toggle" },
    ],
    build: (p) => M.planeDrop({ v: num(p, "v"), H: num(p, "H"), drag: flag(p, "drag") }),
    plot: {
      title: "Horizontal gap: package − plane",
      unit: "m",
      series: [{ label: "gap", get: (f) => (gone(f, "pkg") ? NaN : f.b.pkg.x - f.b.plane.x) }],
      predicted: (oid, t) => {
        const o = options.find((x) => x.id === oid)!;
        const bs = o.motion.bodies(t);
        const pk = bs.find((b) => b.id === "pkg")!;
        const pl = bs.find((b) => b.id === "plane")!;
        if (pk.y <= 0.4 + 1e-6) return [null];
        return [pk.x - pl.x];
      },
    },
    readouts: (now, b) => {
      const f = inFlight(now, b, "pkg");
      const k = f.b.pkg;
      const at = gone(now, "pkg") ? " at landing" : "";
      return [
        { label: "height", value: fmt(k.y - 0.4, 1), unit: "m" },
        { label: `forward vₓ${at}`, value: fmt(k.vx), unit: "m/s" },
        { label: `falling v_y${at}`, value: fmt(k.vy), unit: "m/s" },
        { label: at ? "gap to plane at landing" : "gap to plane", value: fmt(k.x - f.b.plane.x), unit: "m" },
        { label: `drag force${at}`, value: fmt(forceOn(f, "pkg", "drag"), 1), unit: "N", tone: "force" },
      ];
    },
    law: (b, p) => {
      const v = num(p, "v");
      const land = ev(b, "land")!;
      const tf = land.t - b.tDecision;
      const plane = sampleAt(b.traj, land.t).b.plane;
      return {
        name: "Horizontal and vertical motion are independent",
        equation: "no horizontal force → vₓ constant   ·   vertical: a = g",
        numbers: flag(p, "drag")
          ? [
              `With air resistance the drag force slows the package both ways: it lands ${fmt(plane.x - land.x!, 1)} m behind the plane after ${fmt(tf)} s.`,
              "Still not straight down: it keeps most of the plane's forward speed.",
            ]
          : [
              `Released moving at ${fmt(v)} m/s forward, like the plane. No horizontal force acts, so it keeps ${fmt(v)} m/s.`,
              `Fall time √(2 × 29.6 m / 9.81) = ${fmt(tf)} s, forward ${fmt(v)} × ${fmt(tf)} = ${fmt(v * tf, 1)} m — gap to the plane at landing: ${fmt(land.x! - plane.x, 2)} m.`,
            ],
      };
    },
    velocity: ["pkg"],
  };
  const real = lazy(sim);
  const fallY = (y0: number, tt: number) => Math.max(0.4, y0 - 0.5 * G * tt * tt);
  const tFall = (y0: number) => Math.sqrt((2 * (y0 - 0.4)) / G);
  const options = [
    opt("A", "Curves forward and stays under the plane", [], realMotion(real)),
    opt("B", "Falls straight down from where it was released", ["AF2"], predicted(real, (tau, s0) => ({
      pkg: { x: s0.pkg.x, y: fallY(s0.pkg.y, tau) },
    }))),
    opt("C", "Drifts backward as it falls", ["AF2"], predicted(real, (tau, s0) => ({
      pkg: { x: s0.pkg.x - 2.2 * Math.min(tau, tFall(s0.pkg.y)), y: fallY(s0.pkg.y, tau) },
    }))),
    opt("D", "Flies along with the plane, then drops straight down", ["G5"], predicted(real, (tau, s0) => {
      const t1 = 1.0;
      if (tau < t1) return { pkg: { x: s0.pkg.x + 12 * tau, y: s0.pkg.y } };
      return { pkg: { x: s0.pkg.x + 12 * t1, y: fallY(s0.pkg.y, tau - t1) } };
    })),
  ];
  return withReal(
    {
      id: "planeDrop",
      scenario: "planeDrop",
      title: "Supply drop",
      prompt: "A plane flies level at 12 m/s, 30 m up, and releases a 40 kg package. Ignore air resistance.",
      question: "Where does the package go?",
      brief: {
        givens: [
          { label: "plane speed", value: "12 m/s (level)" },
          { label: "release height", value: "30 m" },
          { label: "package mass", value: "40 kg" },
          { label: "gravity g", value: "9.81 m/s²" },
        ],
        assumptions: ["No air resistance on the package (switch it on in Explore after the reveal).", "The plane keeps a constant velocity."],
        read: "White marks every 0.25 s. Watch the horizontal gap between the package and the plane — the graph plots it.",
      },
      sim,
      view: "side",
      world: { xMin: -24, xMax: 36, yMin: -2, yMax: 35.5 },
      timeScale: 1,
      strobe: 0.25,
      traced: ["pkg"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome:
        "The package keeps the plane's forward speed, so it falls in a curve and stays right below the plane the whole way down.",
    },
    real,
  );
}

// ---------------------------------------------------------------------------------------------------
// 5. Drop race — a light and a heavy ball released together (side view)
// ---------------------------------------------------------------------------------------------------

function dropItem(cfg: {
  id: string;
  mHeavy: number;
  H: number;
  world: Item["world"];
  title: string;
  prompt: string;
  question: string;
  outcome: string;
  /** what each option after the right one says, and how fast the light and the heavy ball fall in it (1 = as in reality) */
  wrong: { label: string; signature: Code[]; light: number; heavy: number }[];
  labelA: string;
}): Item {
  const sim: ItemSim = {
    params: { mHeavy: cfg.mHeavy, H: cfg.H, drag: false },
    controls: [
      { key: "mHeavy", label: "Heavy ball mass", unit: "kg", kind: "range", min: 2, max: 100, step: 1 },
      { key: "drag", label: "Air resistance", kind: "toggle" },
    ],
    build: (p) => M.dropRace({ mHeavy: num(p, "mHeavy"), H: num(p, "H"), drag: flag(p, "drag") }),
    plot: {
      title: "Height above the ground",
      unit: "m",
      series: [
        { label: "1 kg", get: (f) => f.b.light.y - 0.16 },
        { label: "heavy", get: (f) => f.b.heavy.y - 0.3 },
      ],
      predicted: (oid, t) => {
        const bs = options.find((x) => x.id === oid)!.motion.bodies(t);
        return [bs.find((b) => b.id === "light")!.y - 0.16, bs.find((b) => b.id === "heavy")!.y - 0.3];
      },
    },
    readouts: (f, b) => {
      const mH = b.traj.masses.heavy;
      return [
        { label: "1 kg height", value: fmt(f.b.light.y - 0.16), unit: "m" },
        { label: `${mH} kg height`, value: fmt(f.b.heavy.y - 0.3), unit: "m" },
        { label: "1 kg weight", value: fmt(G, 1), unit: "N", tone: "force" },
        { label: `${mH} kg weight`, value: fmt(mH * G, 1), unit: "N", tone: "force" },
        {
          label: gone(f, "light") && gone(f, "heavy") ? "accel. of each at landing" : "accel. of each",
          value: `${fmt(-inFlight(f, b, "light").b.light.ay, 2)} · ${fmt(-inFlight(f, b, "heavy").b.heavy.ay, 2)}`,
          unit: "m/s²",
        },
      ];
    },
    law: (b, p) => {
      const mH = num(p, "mHeavy");
      const tl = ev(b, "land", "light")!.t - b.tDecision;
      const th = ev(b, "land", "heavy")!.t - b.tDecision;
      return {
        name: "Newton's second law: a = F / m",
        equation: "a = W / m = (m g) / m = g",
        numbers: flag(p, "drag")
          ? [
              `With air resistance the drag force matters more for the light ball (less weight per unit of drag): the ${mH} kg ball lands ${fmt((tl - th) * 1000, 0)} ms earlier.`,
              `Without air (the question's assumption) both land after ${fmt(Math.sqrt((2 * cfg.H) / G), 3)} s.`,
            ]
          : [
              `1 kg: ${fmt(G, 2)} N ÷ 1 kg = ${fmt(G, 2)} m/s².  ${mH} kg: ${fmt(mH * G, 1)} N ÷ ${mH} kg = ${fmt(G, 2)} m/s².`,
              `Same acceleration, same start → same fall: both land after √(2 × ${cfg.H} / 9.81) = ${fmt(tl, 3)} s (difference ${fmt(Math.abs(tl - th) * 1000, 1)} ms).`,
            ],
      };
    },
    velocity: ["light", "heavy"],
  };
  const real = lazy(sim);
  const mk = (gl: number, gh: number) =>
    predicted(real, (tau, s0) => ({
      light: { x: s0.light.x, y: Math.max(0.16, s0.light.y - 0.5 * gl * tau * tau) },
      heavy: { x: s0.heavy.x, y: Math.max(0.3, s0.heavy.y - 0.5 * gh * tau * tau) },
    }));
  const options = [
    opt("A", cfg.labelA, [], realMotion(real)),
    ...cfg.wrong.map((o, i) => opt("BCD"[i], o.label, o.signature, mk(o.light * G, o.heavy * G))),
  ];
  return withReal(
    {
      id: cfg.id,
      scenario: "dropRace",
      title: cfg.title,
      prompt: cfg.prompt,
      question: cfg.question,
      brief: {
        givens: [
          { label: "masses", value: `1 kg and ${cfg.mHeavy} kg` },
          { label: "drop height", value: `${fmt(cfg.H, 1)} m` },
          { label: "start", value: "at rest, released together" },
          { label: "gravity g", value: "9.81 m/s²" },
        ],
        assumptions: ["No air resistance (switch it on in Explore after the reveal).", "Both are let go at exactly the same instant."],
        read: "White marks every 0.1 s. Compare the two columns: matching gaps mean matching speed at every instant. Blue arrows are the weights.",
      },
      sim,
      view: "side",
      world: cfg.world,
      timeScale: 0.6,
      strobe: 0.1,
      traced: ["light", "heavy"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome: cfg.outcome,
    },
    real,
  );
}

const dropRace = () =>
  dropItem({
    id: "dropRace",
    mHeavy: 10,
    H: 5,
    world: { xMin: -5.6, xMax: 5.6, yMin: -0.5, yMax: 6.5 },
    title: "Drop race",
    prompt: "A 1 kg ball and a 10 kg ball are released at the same instant from 5 m up. Ignore air resistance.",
    question: "How do they land?",
    outcome:
      "They land together. Gravity pulls ten times harder on the heavy ball, but it also has ten times the mass to move, so both accelerate at 9.81 m/s².",
    labelA: "They land at the same moment",
    wrong: [
      { label: "The 10 kg ball lands well before the 1 kg ball", signature: ["G3"], light: 0.35, heavy: 1 },
      { label: "The 10 kg ball lands a little earlier", signature: ["G3"], light: 0.75, heavy: 1 },
      { label: "The 1 kg ball lands first", signature: [], light: 1, heavy: 0.75 },
    ],
  });

const wallDrop = () =>
  dropItem({
    id: "wallDrop",
    mHeavy: 25,
    H: 3,
    world: { xMin: -4.4, xMax: 4.4, yMin: -0.5, yMax: 5 },
    title: "Off the wall",
    prompt: "From the top of a 3 m wall, a 1 kg ball and a 25 kg ball are let go at the same instant. Ignore air resistance.",
    question: "The 25 kg ball hits the ground. Where is the 1 kg ball at that moment?",
    outcome: "On the ground too. The 25 kg ball is pulled 25 times harder, but it has 25 times the mass to move, so both speed up alike and land together.",
    labelA: "On the ground too",
    wrong: [
      { label: "About half way down", signature: ["G3"], light: 0.5, heavy: 1 },
      { label: "Just above the ground", signature: ["G3"], light: 0.85, heavy: 1 },
    ],
  });

// ---------------------------------------------------------------------------------------------------
// 6. Roll race — light and heavy balls roll off identical tables (side view)
// ---------------------------------------------------------------------------------------------------

function rollRace(): Item {
  const edges = { light: -1.6, heavy: 1.4 };
  const radii = { light: 0.06, heavy: 0.1 };
  const sim: ItemSim = {
    params: { v: 2, h: 1.2, mHeavy: 5 },
    controls: [
      { key: "mHeavy", label: "Heavy ball mass", unit: "kg", kind: "range", min: 1, max: 50, step: 1 },
      { key: "v", label: "Speed at the edge", unit: "m/s", kind: "range", min: 1, max: 2.8, step: 0.1 },
    ],
    build: (p) => M.rollRace({ v: num(p, "v"), h: num(p, "h"), mHeavy: num(p, "mHeavy") }),
    plot: {
      title: "Height above the floor",
      unit: "m",
      series: [
        { label: "0.5 kg", get: (f) => (gone(f, "light") ? NaN : f.b.light.y - radii.light) },
        { label: "heavy", get: (f) => (gone(f, "heavy") ? NaN : f.b.heavy.y - radii.heavy) },
      ],
      predicted: (oid, t) => {
        const bs = options.find((x) => x.id === oid)!.motion.bodies(t);
        const l = bs.find((b) => b.id === "light")!.y - radii.light;
        const h = bs.find((b) => b.id === "heavy")!.y - radii.heavy;
        return [l <= 1e-6 ? null : l, h <= 1e-6 ? null : h];
      },
    },
    readouts: (f, b) => [
      { label: "0.5 kg: from table", value: fmt(f.b.light.x - edges.light), unit: "m" },
      { label: `${b.traj.masses.heavy} kg: from table`, value: fmt(f.b.heavy.x - edges.heavy), unit: "m" },
      { label: "0.5 kg height", value: fmt(f.b.light.y - radii.light), unit: "m" },
      { label: `${b.traj.masses.heavy} kg height`, value: fmt(f.b.heavy.y - radii.heavy), unit: "m" },
    ],
    law: (b, p) => {
      const v = num(p, "v");
      const L = ev(b, "land", "light")!;
      const H = ev(b, "land", "heavy")!;
      const tf = L.t - b.tDecision;
      return {
        name: "Fall time depends on height, not mass",
        equation: "t = √(2h / g)   ·   distance = vₓ t",
        numbers: [
          `Both fall 1.20 m: t = √(2 × 1.20 / 9.81) = ${fmt(tf, 3)} s (measured: ${fmt(L.t - b.tDecision, 3)} s and ${fmt(H.t - b.tDecision, 3)} s).`,
          `Both move ${fmt(v)} m/s forward: ${fmt(v)} × ${fmt(tf, 3)} = ${fmt(L.x! - edges.light)} m and ${fmt(H.x! - edges.heavy)} m from their table.`,
        ],
      };
    },
    velocity: ["light", "heavy"],
  };
  const real = lazy(sim);
  const mk = (gH: number, vxH: number) =>
    predicted(real, (tau, s0) => {
      const tLand = Math.sqrt((2 * (s0.heavy.y - radii.heavy)) / gH);
      const tt = Math.min(tau, tLand);
      return { heavy: { x: s0.heavy.x + vxH * tt, y: Math.max(radii.heavy, s0.heavy.y - 0.5 * gH * tt * tt) } };
    });
  const options = [
    opt("A", "Same landing time, same distance from the table", [], realMotion(real)),
    opt("B", "The heavy ball drops sooner and lands closer", ["G3"], mk(1.8 * G, 2)),
    opt("C", "The heavy ball flies farther", [], mk(G, 1.35 * 2)),
  ];
  return withReal(
    {
      id: "rollRace",
      scenario: "rollRace",
      title: "Roll race",
      prompt: "A 0.5 kg ball and a 5 kg ball roll off two identical 1.2 m tables at the same instant, both at 2 m/s. Ignore air resistance.",
      question: "How do their landings compare?",
      brief: {
        givens: [
          { label: "masses", value: "0.5 kg and 5 kg" },
          { label: "table height", value: "1.20 m (both)" },
          { label: "speed at the edge", value: "2.00 m/s (both)" },
          { label: "gravity g", value: "9.81 m/s²" },
        ],
        assumptions: ["No air resistance.", "Balls are treated as points; spin is ignored.", "We stop following each ball when it lands."],
        read: "White marks every 0.06 s. Compare the two arcs: the same shape means the same fall and the same forward speed.",
      },
      sim,
      view: "side",
      world: { xMin: -2.9, xMax: 2.9, yMin: -0.2, yMax: 3.425 },
      timeScale: 0.45,
      strobe: 0.06,
      traced: ["light", "heavy"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome:
        "Mass changes neither the fall nor the forward motion: both take the same 0.49 s to land and travel the same 0.99 m from their table.",
    },
    real,
  );
}

// ---------------------------------------------------------------------------------------------------
// 7-8. Puck on ice (top view)
// ---------------------------------------------------------------------------------------------------

const PUCK_MASS = 0.17;

function puckItem(cfg: {
  id: string;
  v: number;
  title: string;
  prompt: string;
  question: string;
  outcome: string;
  /** the options after the right one: how far from the hit the puck is, tau seconds after it */
  wrong: { label: string; signature: Code[]; travel: (tau: number) => number }[];
  labelA: string;
}): Item {
  const m = PUCK_MASS;
  const sim: ItemSim = {
    params: { v: cfg.v, mu: 0 },
    controls: [
      { key: "mu", label: "Ice friction μ", kind: "range", min: 0, max: 0.15, step: 0.005 },
      { key: "v", label: "Speed after the hit", unit: "m/s", kind: "range", min: 1, max: 3, step: 0.1 },
    ],
    build: (p) => M.icePuck({ v: num(p, "v"), mu: num(p, "mu") }),
    plot: {
      title: "Speed",
      unit: "m/s",
      series: [{ label: "speed", get: (f) => speed(f.b.puck) }],
      predicted: (oid, t) => {
        const k = kinOf(options.find((x) => x.id === oid)!.motion, "puck", t);
        return [Math.hypot(k.vx, k.vy)];
      },
    },
    readouts: (f) => [
      { label: "speed", value: fmt(speed(f.b.puck)), unit: "m/s" },
      { label: "distance", value: fmt(f.b.puck.x), unit: "m" },
      { label: "stick force", value: fmt(forceOn(f, "puck", "hit"), 1), unit: "N", tone: "force" },
      { label: "friction", value: fmt(forceOn(f, "puck", "friction"), 3), unit: "N", tone: "force" },
    ],
    law: (b, p) => {
      const v = num(p, "v");
      const mu = num(p, "mu");
      const F = (m * v) / (M.PUCK_HIT.t1 - M.PUCK_HIT.t0);
      const end = lastFrame(b).b.puck;
      return {
        name: "Impulse, then Newton's first law",
        equation: "F Δt = m Δv   ·   ΣF = 0 → v constant",
        numbers:
          mu > 0
            ? [
                `Hit: ${fmt(F, 1)} N × 0.05 s = ${fmt(F * 0.05, 2)} N·s = ${m} kg × ${fmt(v)} m/s.`,
                `With friction μ = ${fmt(mu, 3)} a backward force of μ m g = ${fmt(mu * m * G, 3)} N slows it at ${fmt(mu * G, 2)} m/s²: it stops after ${fmt(v / (mu * G))} s and ${fmt((v * v) / (2 * mu * G))} m.`,
              ]
            : [
                `Hit: ${fmt(F, 1)} N × 0.05 s = ${fmt(F * 0.05, 2)} N·s of impulse = ${m} kg × ${fmt(v)} m/s.`,
                `After the stick leaves, ΣF = 0 N. Speed at the end of the run: ${fmt(speed(end), 3)} m/s — unchanged. The hit gave it a velocity, not a supply of force.`,
              ],
      };
    },
    velocity: ["puck"],
    slow: () => [{ t0: M.PUCK_HIT.t0 - 0.02, t1: M.PUCK_HIT.t1 + 0.02, rate: 0.15 }],
  };
  const real = lazy(sim);
  const options = [
    opt("A", cfg.labelA, [], realMotion(real)),
    ...cfg.wrong.map((o, i) => opt("BC"[i], o.label, o.signature, predicted(real, (tau, s0) => ({ puck: { x: s0.puck.x + o.travel(tau), y: 0 } })))),
  ];
  return withReal(
    {
      id: cfg.id,
      scenario: "icePuck",
      title: cfg.title,
      prompt: cfg.prompt,
      question: cfg.question,
      brief: {
        givens: [
          { label: "puck mass", value: `${m} kg` },
          { label: "hit", value: `${fmt((m * cfg.v) / (M.PUCK_HIT.t1 - M.PUCK_HIT.t0), 1)} N for 0.05 s` },
          { label: "speed after the hit", value: `${fmt(cfg.v, 1)} m/s` },
          { label: "ice friction μ", value: "0 (none)" },
        ],
        assumptions: ["No friction and no air resistance (add friction in Explore after the reveal).", "The stick touches the puck only during the hit."],
        read: "White marks every 0.25 s. Equal spacing = constant speed; shrinking spacing would mean it is slowing. Blue arrows show any force on the puck.",
      },
      sim,
      view: "top",
      world: { xMin: -0.6, xMax: 7.4, yMin: -2.5, yMax: 2.5 },
      timeScale: 1,
      strobe: 0.25,
      traced: ["puck"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome: cfg.outcome,
    },
    real,
  );
}

/** Slows down evenly from speed v and stays where it stops. */
const slowsDown = (v: number, a: number) => (tau: number) => {
  const tt = Math.min(tau, v / a);
  return v * tt - 0.5 * a * tt * tt;
};

const icePuck = () =>
  puckItem({
    id: "icePuck",
    v: 2,
    title: "Puck on ice",
    prompt: "Seen from above: a 0.17 kg puck rests on ice with no friction at all. A stick hits it once. The hit lasts 0.05 s and leaves it moving at 2 m/s.",
    question: "What happens to its motion after the hit?",
    outcome:
      "The marks are evenly spaced, so its speed is constant. With no friction nothing slows it down — the hit gave it a velocity, not a supply of force that runs out.",
    labelA: "Keeps the same speed, never stops",
    wrong: [
      { label: "Slows down gradually and stops", signature: ["I3"], travel: slowsDown(2, 0.8) },
      {
        label: "Speeds up a little, then slows to a stop",
        signature: ["I3"],
        travel: (tau) => {
          const t1 = 0.5;
          const a1 = (2.6 - 2) / t1;
          if (tau <= t1) return 2 * tau + 0.5 * a1 * tau * tau;
          return 2 * t1 + 0.5 * a1 * t1 * t1 + slowsDown(2.6, 2.6 / 2.5)(tau - t1);
        },
      },
    ],
  });

const harderHit = () =>
  puckItem({
    id: "harderHit",
    v: 3,
    title: "A harder hit",
    prompt: "Seen from above: a 0.17 kg puck lies on ice with no friction at all. One hard hit with a stick, 0.05 s long, sends it off at 3 m/s.",
    question: "What does its speed do once the stick has let go?",
    outcome: "It stays at 3 m/s. A harder hit gives more speed, but nothing on this ice takes speed away, and nothing has to push the puck to keep it going.",
    labelA: "It stays at 3 m/s",
    wrong: [
      { label: "It drops bit by bit until the puck stops", signature: ["I3"], travel: slowsDown(3, 1.5) },
      { label: "It drops to zero as soon as the push is over", signature: ["AF2"], travel: slowsDown(3, 12) },
    ],
  });

function puckForces(): Item {
  const m = PUCK_MASS;
  const claim = 0.1; // N — size of the force the wrong options claim, for the "what would it do" graph
  const sim: ItemSim = {
    params: { v: 2, mu: 0 },
    controls: [{ key: "mu", label: "Ice friction μ", kind: "range", min: 0, max: 0.15, step: 0.005 }],
    build: (p) => M.puckGlide({ v: num(p, "v"), mu: num(p, "mu") }),
    plot: {
      title: "Speed",
      unit: "m/s",
      series: [{ label: "speed", get: (f) => speed(f.b.puck) }],
      // what the speed would do if the claimed horizontal force really acted (v = v₀ + ∫F/m dt)
      predicted: (oid, t) => {
        if (oid === "B") return [2 + (claim / m) * (t - (t * t) / 6)];
        return [2 + (claim / m) * t];
      },
      predictedNote: "Amber: the speed your force would produce if it really acted (0.1 N on 0.17 kg).",
    },
    readouts: (f) => [
      { label: "speed", value: fmt(speed(f.b.puck)), unit: "m/s" },
      { label: "horizontal ΣF", value: fmt(forceOn(f, "puck"), 3), unit: "N", tone: "force", secret: true },
      { label: "acceleration", value: fmt(Math.hypot(f.b.puck.ax, f.b.puck.ay), 3), unit: "m/s²", secret: true },
    ],
    law: (b, p) => {
      const mu = num(p, "mu");
      const f0 = b.traj.frames[0].b.puck;
      const f1 = lastFrame(b);
      const dv = speed(f1.b.puck) - speed(f0);
      return {
        name: "Newton's first law",
        equation: "ΣF = 0  ⇔  constant velocity",
        numbers:
          mu > 0
            ? [`With friction μ = ${fmt(mu, 3)} the only horizontal force points backward (${fmt(mu * m * G, 3)} N): the puck slows. Nothing pushes it forward.`]
            : [
                `Measured over ${fmt(f1.t, 1)} s: speed change ${fmt(dv, 4)} m/s, so ΣF = m Δv / Δt = ${fmt((m * dv) / f1.t, 4)} N.`,
                `A forward force of just ${claim} N would have added ${fmt((claim / m) * f1.t, 2)} m/s in that time.`,
              ],
      };
    },
    velocity: ["puck"],
    forcesAreTheQuestion: true,
  };
  const real = lazy(sim);
  const options = [
    opt("A", "No horizontal force at all while it glides", [], realMotion(real, { arrows: () => [] })),
    opt("B", "A forward force from the hit that fades as it glides", ["I3", "AF2"], realMotion(real, {
      arrows: (t) => [{ bodyId: "puck", fx: claim * Math.max(0.12, 1 - t / 3), fy: 0, label: "force of the hit" }],
    })),
    opt("C", "A steady forward force that keeps it moving", ["AF2"], realMotion(real, {
      arrows: () => [{ bodyId: "puck", fx: claim, fy: 0, label: "forward force" }],
    })),
  ];
  return withReal(
    {
      id: "puckForces",
      scenario: "puckForces",
      title: "Forces on the glide",
      prompt: "Seen from above: a stick hit a 0.17 kg puck a while ago. The puck now glides at a steady 2 m/s on ice with no friction at all.",
      question: "Which horizontal forces act on it while it glides?",
      brief: {
        givens: [
          { label: "puck mass", value: "0.17 kg" },
          { label: "speed", value: "2.0 m/s, steady" },
          { label: "ice friction μ", value: "0 (none)" },
        ],
        assumptions: ["Seen from above: weight and the ice's support act vertically and cancel.", "No friction and no air resistance."],
        read: "White marks every 0.25 s; equal spacing means constant velocity. The graph shows speed — a horizontal force would make it rise or fall.",
      },
      sim,
      view: "top",
      world: { xMin: -0.6, xMax: 7.4, yMin: -2.5, yMax: 2.5 },
      timeScale: 1,
      strobe: 0.25,
      traced: ["puck"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome:
        "None. It keeps moving at constant velocity with zero horizontal force — a force would make it speed up or slow down.",
    },
    real,
  );
}

// ---------------------------------------------------------------------------------------------------
// 9-10. Space probe with a side thruster (top view, no gravity)
// ---------------------------------------------------------------------------------------------------

function probeItem(cfg: {
  id: string;
  scenario: "spaceProbe" | "probeBurn";
  thrust: number;
  burn: number;
  tOn: number;
  world: { xMin: number; xMax: number; yMin: number; yMax: number };
  title: string;
  prompt: string;
  question: string;
  outcome: string;
  wrong: (real: () => Built) => ItemOption[];
  labelA: string;
}): Item {
  const mass = 500;
  const steady = !Number.isFinite(cfg.burn);
  const sim: ItemSim = {
    params: steady ? { thrust: cfg.thrust } : { thrust: cfg.thrust, burn: cfg.burn },
    controls: steady
      ? [{ key: "thrust", label: "Thrust", unit: "N", kind: "range", min: 100, max: 1000, step: 50 }]
      : [
          { key: "thrust", label: "Thrust", unit: "N", kind: "range", min: 200, max: 1200, step: 50 },
          { key: "burn", label: "Burn time", unit: "s", kind: "range", min: 0.4, max: 2, step: 0.1 },
        ],
    build: (p) => M.probe({ thrust: num(p, "thrust"), burn: steady ? Infinity : num(p, "burn") }, cfg.tOn),
    plot: {
      title: "Velocity components",
      unit: "m/s",
      series: [
        { label: "forward vₓ", get: (f) => f.b.probe.vx },
        { label: "sideways v_y", get: (f) => f.b.probe.vy },
      ],
      predicted: (oid, t) => {
        const k = kinOf(options.find((x) => x.id === oid)!.motion, "probe", t);
        return [k.vx, k.vy];
      },
    },
    readouts: (f) => [
      { label: "forward vₓ", value: fmt(f.b.probe.vx), unit: "m/s" },
      { label: "sideways v_y", value: fmt(f.b.probe.vy), unit: "m/s" },
      { label: "speed", value: fmt(speed(f.b.probe)), unit: "m/s" },
      { label: "thrust", value: fmt(forceOn(f, "probe", "thrust"), 0), unit: "N", tone: "force" },
      { label: "acceleration", value: fmt(Math.hypot(f.b.probe.ax, f.b.probe.ay)), unit: "m/s²" },
    ],
    law: (b, p) => {
      const F = num(p, "thrust");
      const a = F / mass;
      const end = lastFrame(b).b.probe;
      if (steady) {
        const tb = lastFrame(b).t - cfg.tOn;
        return {
          name: "Newton's second law with a constant force",
          equation: "a = F / m (constant)  →  v_y = a t,  y = ½ a t²",
          numbers: [
            `a = ${fmt(F, 0)} N ÷ ${mass} kg = ${fmt(a)} m/s², always sideways.`,
            `After ${fmt(tb, 1)} s of thrust: sideways ${fmt(end.vy)} m/s, forward still ${fmt(end.vx)} m/s — the path bends into a parabola, never a sharp turn.`,
          ],
        };
      }
      const burn = num(p, "burn");
      return {
        name: "Newton's second law: a = F / m",
        equation: "Δv = a Δt = (F / m) Δt   ·   engine off → ΣF = 0",
        numbers: [
          `a = ${fmt(F, 0)} N ÷ ${mass} kg = ${fmt(a)} m/s² for ${fmt(burn, 1)} s → gains ${fmt(a * burn)} m/s sideways.`,
          `After the burn: v = (${fmt(end.vx)}, ${fmt(end.vy)}) m/s, a straight line at ${fmt(heading(end.vx, end.vy), 1)}° — kept forever, no slowing down.`,
        ],
      };
    },
    velocity: ["probe"],
  };
  const real = lazy(sim);
  const options = [opt("A", cfg.labelA, [], realMotion(real)), ...cfg.wrong(real)];
  return withReal(
    {
      id: cfg.id,
      scenario: cfg.scenario,
      title: cfg.title,
      prompt: cfg.prompt,
      question: cfg.question,
      brief: {
        givens: [
          { label: "probe mass", value: `${mass} kg` },
          { label: "drift", value: "2.0 m/s to the right" },
          { label: "side thrust", value: steady ? `${cfg.thrust} N, stays on` : `${cfg.thrust} N for ${cfg.burn} s` },
          { label: "acceleration", value: `F/m = ${fmt(cfg.thrust / mass)} m/s²` },
        ],
        assumptions: ["Far from any planet: no gravity, no air.", "The thrust always points 'up' the screen.", "Fuel used is negligible, so the mass stays 500 kg."],
        read: steady
          ? "White marks every 0.3 s. Forward spacing stays equal; sideways spacing keeps growing while the engine fires."
          : "White marks every 0.3 s. During the burn the sideways spacing grows; after it, spacing is equal again — a straight line.",
      },
      sim,
      view: "top",
      world: cfg.world,
      timeScale: 1,
      strobe: 0.3,
      traced: ["probe"],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome: cfg.outcome,
    },
    real,
  );
}

const spaceProbe = () =>
  probeItem({
    id: "spaceProbe",
    scenario: "spaceProbe",
    thrust: 600,
    burn: 1.2,
    tOn: 1,
    world: { xMin: -4.6, xMax: 5.6, yMin: -2.2, yMax: 4.9 },
    title: "Sideways burn",
    prompt: "Seen from above, far from any planet: a 500 kg probe drifts right at 2 m/s. A small engine on its side pushes it 'up' the screen with 600 N for 1.2 s, then switches off.",
    question: "What path does the probe follow?",
    labelA: "Curves during the burn, then goes straight in the new direction",
    outcome:
      "During the burn its velocity bends gradually (a curve). When the engine stops, it keeps that new velocity forever — a straight line, no slowing down.",
    wrong: (real) => {
      const vb = 1.44;
      const on = (tau: number) => tau < 1.2;
      return [
        opt("B", "Turns sharply and heads straight up", ["CI"], predicted(real, (tau, s0) => ({
          probe: { x: s0.probe.x, y: s0.probe.y + vb * tau, active: on(tau) },
        }))),
        opt("C", "Heads off in a straight diagonal line", ["CI"], predicted(real, (tau, s0) => ({
          probe: { x: s0.probe.x + 1.75 * tau, y: s0.probe.y + 1.75 * tau, active: on(tau) },
        }))),
        opt("D", "Curves during the burn, then slows down and stops", ["AF2", "I3"], predicted(real, (tau) => {
          if (tau <= 1.2) return {};
          const e = sampleAt(real().traj, 2.2).b.probe; // state when the engine stops
          const ts = 1.3;
          const tt = Math.min(tau - 1.2, ts);
          const k = tt - (tt * tt) / (2 * ts);
          return { probe: { x: e.x + e.vx * k, y: e.y + e.vy * k, active: false } };
        })),
      ];
    },
  });

const probeBurn = () =>
  probeItem({
    id: "probeBurn",
    scenario: "probeBurn",
    thrust: 500,
    burn: Infinity,
    tOn: 0.8,
    world: { xMin: -4.6, xMax: 5.6, yMin: -2.2, yMax: 4.175 },
    title: "Steady thrust",
    prompt: "Seen from above, far from any planet: the 500 kg probe drifts right at 2 m/s, then a small engine on its side turns on with 500 N and stays on, pushing it 'up' the screen.",
    question: "What path does it follow while the engine keeps firing?",
    labelA: "Bends into a curve that keeps getting steeper",
    outcome:
      "A parabola. Its sideways speed keeps growing while its forward speed stays 2 m/s — so the curve gets steeper but never becomes a sharp turn.",
    wrong: (real) => [
      opt("B", "Turns and heads straight up at a steady speed", ["CI"], predicted(real, (tau, s0) => ({
        probe: { x: s0.probe.x, y: s0.probe.y + 1.6 * tau, active: true },
      }))),
      opt("C", "Heads off in a straight diagonal line", ["CI"], predicted(real, (tau, s0) => ({
        probe: { x: s0.probe.x + 1.5 * tau, y: s0.probe.y + 1.5 * tau, active: true },
      }))),
    ],
  });

const shortBurst = () =>
  probeItem({
    id: "shortBurst",
    scenario: "spaceProbe",
    thrust: 1000,
    burn: 0.6,
    tOn: 1,
    world: { xMin: -4.6, xMax: 5.6, yMin: -2.2, yMax: 4.175 },
    title: "A short burst",
    prompt: "Seen from above, far from any planet: a 500 kg probe drifts right at 2 m/s. An engine on its side gives one short, strong push 'up' the screen, 1000 N for 0.6 s, and is off again.",
    question: "Which way does the probe fly from the start of the push?",
    labelA: "Curves a little, then flies straight on at a slant",
    outcome:
      "The push adds 1.2 m/s of sideways speed and leaves the 2 m/s it already had alone. So the path bends while the engine fires and is a straight slanted line afterwards.",
    wrong: (real) => {
      const on = (tau: number) => tau < 0.6;
      return [
        opt("B", "Turns at once and flies straight up", ["CI"], predicted(real, (tau, s0) => ({
          probe: { x: s0.probe.x, y: s0.probe.y + 1.2 * tau, active: on(tau) },
        }))),
        opt("C", "Turns at once onto a straight diagonal", ["CI"], predicted(real, (tau, s0) => ({
          probe: { x: s0.probe.x + 1.5 * tau, y: s0.probe.y + 1.5 * tau, active: on(tau) },
        }))),
      ];
    },
  });

// ---------------------------------------------------------------------------------------------------
// 11-12. Truck and car (side view, bumper force sensors)
// ---------------------------------------------------------------------------------------------------

function contactGauges(real: () => Built, ratio: [number, number] = [1, 1]) {
  const peak = () => {
    const b = real();
    let pk = 0;
    for (const f of b.traj.frames) pk = Math.max(pk, forceOn(f, "car", "contact"));
    return pk;
  };
  let pkCache: number | null = null;
  return (t: number): Gauge[] => {
    pkCache ??= peak();
    const F = forceOn(sampleAt(real().traj, t), "car", "contact");
    let sofar = 0;
    for (const f of real().traj.frames) {
      if (f.t > t) break;
      sofar = Math.max(sofar, forceOn(f, "car", "contact"));
    }
    const max = pkCache * 1.25;
    return [
      { label: "truck → car", value: F * ratio[0], max, peak: sofar * ratio[0] },
      { label: "car → truck", value: F * ratio[1], max, peak: sofar * ratio[1] },
    ];
  };
}

function truckItem(cfg: {
  id: string;
  scenario: "cartCrash" | "cartPush";
  mCar: number;
  /** the truck's speed, for a crash */
  v?: number;
  title: string;
  prompt: string;
  question: string;
  outcome: string;
  /** both equal, the truck harder, the car harder */
  labels: [string, string, string];
  /** what the two wrong options follow from */
  signatures: [Code[], Code[]];
}): Item {
  const crash = cfg.scenario === "cartCrash";
  const show = (n: number) => (crash ? fmt(n / 1000, 1) : fmt(n, 0));
  const unit = crash ? "kN" : "N";
  const sim: ItemSim = {
    params: crash ? { mCar: cfg.mCar, v: cfg.v!, e: 0.5 } : { mCar: cfg.mCar, drive: 3000 },
    controls: crash
      ? [
          { key: "mCar", label: "Car mass", unit: "kg", kind: "range", min: 500, max: 4000, step: 100 },
          { key: "v", label: "Truck speed", unit: "m/s", kind: "range", min: 1, max: 5, step: 0.5 },
          { key: "e", label: "Bounciness (restitution e)", kind: "range", min: 0.1, max: 0.9, step: 0.05 },
        ]
      : [
          { key: "mCar", label: "Car mass", unit: "kg", kind: "range", min: 250, max: 4000, step: 50 },
          { key: "drive", label: "Road push on the truck", unit: "N", kind: "range", min: 1000, max: 6000, step: 250 },
        ],
    build: (p) =>
      crash
        ? M.crash({ mCar: num(p, "mCar"), v: num(p, "v"), e: num(p, "e") })
        : M.push({ mCar: num(p, "mCar"), drive: num(p, "drive") }),
    plot: {
      title: "Bumper forces",
      unit,
      series: [
        { label: "truck → car", get: (f) => forceOn(f, "car", "contact") / (crash ? 1000 : 1) },
        { label: "car → truck", get: (f) => forceOn(f, "truck", "contact") / (crash ? 1000 : 1) },
      ],
      predicted: (oid, t) => {
        const F = forceOn(sampleAt(real().traj, t), "car", "contact") / (crash ? 1000 : 1);
        const r = oid === "B" ? [1, crash ? 0.5 : 0.45] : oid === "C" ? [crash ? 0.5 : 0.45, 1] : [1, 1];
        return [F * r[0], F * r[1]];
      },
      window: crash
        ? (b) => {
            const c0 = ev(b, "contactStart");
            const c1 = ev(b, "contactEnd");
            return c0 && c1 ? [Math.max(0, c0.t - 0.06), Math.min(b.traj.T, c1.t + 0.12)] : [0, b.traj.T];
          }
        : undefined,
    },
    readouts: (f) => {
      return [
        { label: "truck speed", value: fmt(f.b.truck.vx), unit: "m/s" },
        { label: "car speed", value: fmt(f.b.car.vx), unit: "m/s" },
        { label: "truck → car", value: show(forceOn(f, "car", "contact")), unit, tone: "force" },
        { label: "car → truck", value: show(forceOn(f, "truck", "contact")), unit, tone: "force" },
        ...(crash
          ? []
          : [{ label: "road → truck", value: fmt(forceOn(f, "truck", "drive"), 0), unit: "N", tone: "force" as const }]),
      ];
    },
    law: (b, p) => {
      const mCar = num(p, "mCar");
      const frames = b.traj.frames;
      if (crash) {
        const v = num(p, "v");
        let pk = 0;
        for (const f of frames) pk = Math.max(pk, forceOn(f, "car", "contact"));
        const end = lastFrame(b).b;
        const P0 = M.TRUCK.m * v;
        const P1 = M.TRUCK.m * end.truck.vx + mCar * end.car.vx;
        const c0 = ev(b, "contactStart");
        const c1 = ev(b, "contactEnd");
        return {
          name: "Newton's third law",
          equation: "F(truck → car) = − F(car → truck)  at every instant",
          numbers: [
            `Peak force on each bumper: ${fmt(pk / 1000, 1)} kN, over a ${c0 && c1 ? fmt((c1.t - c0.t) * 1000, 0) : "—"} ms contact. Equal at every instant of the run.`,
            `Equal forces, unequal masses: the car gains ${fmt(end.car.vx)} m/s, the truck loses ${fmt(v - end.truck.vx)} m/s (a = F / m). Momentum ${fmt(P0, 0)} → ${fmt(P1, 0)} kg·m/s.`,
          ],
        };
      }
      const drive = num(p, "drive");
      const a = drive / (M.TRUCK.m + mCar);
      const late = frames[frames.length - 1];
      return {
        name: "Third law for the pair, second law for each",
        equation: "a = F_road / (m_truck + m_car)   ·   push on car = m_car a",
        numbers: [
          `a = ${fmt(drive, 0)} N ÷ ${fmt(M.TRUCK.m + mCar, 0)} kg = ${fmt(a)} m/s². The car needs m a = ${fmt(mCar * a, 0)} N; measured: ${fmt(forceOn(late, "car", "contact"), 0)} N.`,
          `The car pushes back on the truck with the same ${fmt(forceOn(late, "truck", "contact"), 0)} N. Truck: ${fmt(drive, 0)} − ${fmt(mCar * a, 0)} = ${fmt(drive - mCar * a, 0)} N = ${M.TRUCK.m} kg × ${fmt(a)} m/s².`,
        ],
      };
    },
    velocity: ["truck", "car"],
    slow: crash
      ? (b) => {
          const c0 = ev(b, "contactStart");
          const c1 = ev(b, "contactEnd");
          return c0 && c1 ? [{ t0: c0.t - 0.03, t1: c1.t + 0.03, rate: 0.12 }] : [];
        }
      : undefined,
  };
  const real = lazy(sim);
  const r = crash ? 0.5 : 0.45;
  const options = [
    opt("A", cfg.labels[0], [], realMotion(real, { gauges: contactGauges(real) })),
    opt("B", cfg.labels[1], cfg.signatures[0], realMotion(real, { gauges: contactGauges(real, [1, r]) })),
    opt("C", cfg.labels[2], cfg.signatures[1], realMotion(real, { gauges: contactGauges(real, [r, 1]) })),
  ];
  return withReal(
    {
      id: cfg.id,
      scenario: cfg.scenario,
      title: cfg.title,
      prompt: cfg.prompt,
      question: cfg.question,
      brief: {
        givens: crash
          ? [
              { label: "truck", value: `2000 kg at ${fmt(cfg.v!, 1)} m/s` },
              { label: "car", value: `${cfg.mCar} kg, parked` },
              { label: "bumpers", value: "300 kN/m spring, restitution ≈ 0.5" },
            ]
          : [
              { label: "truck", value: "2000 kg" },
              { label: "car", value: `${cfg.mCar} kg, from rest` },
              { label: "road's push on the truck's tyres", value: "3000 N" },
            ],
        assumptions: crash
          ? [
              "Rolling friction and brakes are ignored during the short collision.",
              "Bumpers act like a stiff spring with damping, so some energy is lost (as in real crashes).",
              "Weight and road support act vertically and cancel.",
            ]
          : ["Rolling resistance is ignored.", "Bumpers are stiff and stay in contact.", "Weight and road support act vertically and cancel."],
        read: crash
          ? "The two gauges show the live force on each bumper in kN; the graph traces both through the collision. The collision plays in slow motion."
          : "The two gauges show the live push on each bumper in newtons; the graph traces both as the pair speeds up.",
      },
      sim,
      view: "side",
      world: { xMin: -5, xMax: 5, yMin: -0.6, yMax: 3.4 },
      timeScale: crash ? 0.7 : 1,
      strobe: null,
      traced: [],
      options,
      correctOptionId: "A",
      relevant: relevantOf(options),
      outcome: cfg.outcome,
    },
    real,
  );
}

const cartCrash = () =>
  truckItem({
    id: "cartCrash",
    scenario: "cartCrash",
    mCar: 1000,
    v: 3,
    title: "Truck meets car",
    prompt: "A 2000 kg truck rolling at 3 m/s bumps into a parked 1000 kg car. Force sensors in both bumpers record the push during the collision.",
    question: "How do the two forces compare during the collision?",
    outcome:
      "The sensors read the same. The truck pushes the car exactly as hard as the car pushes back (Newton's third law); the car just speeds up more because it has half the mass.",
    labels: ["Both forces are exactly equal", "The truck pushes on the car harder", "The car pushes on the truck harder"],
    signatures: [["AR1"], []],
  });

const cartPush = () =>
  truckItem({
    id: "cartPush",
    scenario: "cartPush",
    mCar: 1000,
    title: "Push start",
    prompt: "A 2000 kg truck pushes a stalled 1000 kg car from rest; both speed up together along a flat road.",
    question: "While they speed up, how do the two pushes compare?",
    outcome:
      "Equal. Even while speeding up, the car pushes back on the truck exactly as hard. The pair speeds up because the road pushes the truck's tyres forward.",
    labels: ["The two pushes are equal", "The truck pushes harder than the car pushes back", "The car pushes back harder"],
    signatures: [["AR1"], []],
  });

/** Here the parked one is the bigger one, so "bigger pushes harder" points the other way. */
const heavyCar = () =>
  truckItem({
    id: "heavyCar",
    scenario: "cartCrash",
    mCar: 4000,
    v: 4,
    title: "The heavier car",
    prompt: "A 2000 kg truck rolling at 4 m/s bumps into a parked armoured car of 4000 kg, twice its own mass. Sensors in both bumpers measure the push.",
    question: "What do the two sensors show while the bumpers touch?",
    outcome:
      "The same push at every instant (Newton's third law). The truck's speed changes twice as much as the armoured car's, but only because it has half the mass.",
    labels: ["The same push on both, all the time", "The moving truck pushes harder", "The heavier car pushes harder"],
    signatures: [[], ["AR1"]],
  });

// ---------------------------------------------------------------------------------------------------

/**
 * The looping demo on the landing page. It is deliberately not one of the lab's scenarios: a demo of a lab scenario
 * shows its answer to every student before they predict.
 */
function pendulumCut(): Item {
  const { L, m, r, y: top } = M.PENDULUM;
  const sim: ItemSim = {
    params: {},
    controls: [],
    build: () => M.pendulumCut(),
    plot: { title: "Height", unit: "m", series: [{ label: "ball", get: (f) => f.b.ball.y - r }] },
    readouts: (f) => [{ label: "speed", value: fmt(speed(f.b.ball)), unit: "m/s" }],
    law: () => ({
      name: "Speed zero at the top of the swing",
      equation: "v = 0, then only gravity acts",
      numbers: ["At the top of the swing the ball stands still for an instant. Cut there, it falls straight down."],
    }),
    velocity: ["ball"],
  };
  const real = lazy(sim);
  const links = { links: (t: number) => (t < real().tDecision ? [{ ...linkTo(real(), t), y1: top }] : []) };
  const options = [
    opt("A", "Drops straight down", [], realMotion(real, links)),
    opt("B", "Flies on the way it was swinging", [], predicted(real, (tau, s0) => {
      const v = 2.4;
      const vy = v * Math.sin(M.PENDULUM.swing);
      const tLand = (vy + Math.sqrt(vy * vy + 2 * G * (s0.ball.y - r))) / G;
      const tt = Math.min(tau, tLand);
      return { ball: { x: s0.ball.x + v * Math.cos(M.PENDULUM.swing) * tt, y: s0.ball.y + vy * tt - 0.5 * G * tt * tt } };
    }, links)),
  ];
  return withReal(
    {
      id: "pendulumCut",
      scenario: "pendulumCut",
      title: "Cut at the top",
      prompt: `A ${m} kg ball swings on a ${L} m string. The string is cut when the ball reaches the top of its swing.`,
      question: "Where does the ball go?",
      brief: { givens: [], assumptions: [], read: "" },
      sim,
      view: "side",
      world: { xMin: -1.45, xMax: 2.95, yMin: -0.25, yMax: 2.5 },
      timeScale: 0.6,
      strobe: 0.07,
      traced: ["ball"],
      options,
      correctOptionId: "A",
      relevant: [],
      outcome: "It drops straight down: at the top of the swing it stands still for an instant, so there is no motion to carry on.",
    },
    real,
  );
}

export const DEMO_ITEM: Item = pendulumCut();

export const ITEMS: Item[] = [
  brokenString(),
  tableEdge(),
  dropRace(),
  icePuck(),
  spaceProbe(),
  cartCrash(),
  curvedTube(),
  planeDrop(),
  rollRace(),
  puckForces(),
  probeBurn(),
  cartPush(),
];

/**
 * One new test per scenario family, for an intuition the lab has just confirmed. They are kept apart from ITEMS: the lab
 * never picks one as its next scenario, and they are not in the evaluation or in the budget of eight predictions.
 */
export const RETEST_ITEMS: Item[] = [fasterSpin(), lowStep(), wallDrop(), harderHit(), shortBurst(), heavyCar()];

/** Is this one of the new tests? Their answers count for the intuition they test and for nothing else. */
export const isRetest = (id: string) => RETEST_ITEMS.some((i) => i.id === id);

export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries([...ITEMS, ...RETEST_ITEMS].map((i) => [i.id, i]));

export const FIRST_ITEM_ID = "brokenString";

export function getItem(id: string): Item {
  const item = ITEM_BY_ID[id];
  if (!item) throw new Error(`Unknown item: ${id}`);
  return item;
}

/** Build an item's real run for explore-mode parameters (defaults are cached on item.real). */
export function buildWith(item: Item, p: Params): Built {
  const same = Object.keys(item.sim.params).every((k) => item.sim.params[k] === p[k]);
  return same ? item.real : item.sim.build(p);
}
