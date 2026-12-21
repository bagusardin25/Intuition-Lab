// Force models for the twelve scenarios. Each builder takes physical parameters and returns a Model for
// lib/physics/core.ts plus the scene geometry and the "decision moment" (the instant the student predicts
// from). Only forces are written here — every position and velocity the app shows is integrated from them.

import { simulate, type EventSpec, type Force, type Model, type Snap, type Trajectory } from "./core";

export const G = 9.81; // m/s², standard gravity

export type SceneSpec =
  | { kind: "tables"; tables: { x0: number; x1: number; top: number }[] }
  | { kind: "sky" }
  | { kind: "tower"; H: number }
  | { kind: "pivot"; R: number }
  | { kind: "pendulum"; y: number; L: number; swing: number }
  | { kind: "tube"; R: number }
  | { kind: "ice"; x0: number; x1: number; y0: number; y1: number }
  | { kind: "space" }
  | { kind: "road" };

export interface Built {
  traj: Trajectory;
  tDecision: number;
  scene: SceneSpec;
  /** visual sizes, metres (physics treats bodies as points / rigid blocks) */
  shapes: Record<string, { shape: "ball" | "puck" | "box" | "plane" | "probe"; r?: number; w?: number; h?: number; label?: string }>;
}

export type Params = Record<string, number | boolean>;

// --- force helpers -----------------------------------------------------------------------------

const weight = (body: string, m: number): Force => ({ body, kind: "gravity", label: "mg", fx: 0, fy: -m * G });
const support = (body: string, n: number, label = "N"): Force => ({ body, kind: "normal", label, fx: 0, fy: n });
const hold = (body: string, m: number): Force => ({ body, kind: "hold", label: "hold", fx: 0, fy: m * G });

/** Quadratic air drag  F = −½ ρ C_d A |v| v  (ρ = 1.2 kg/m³). */
function drag(body: string, s: Snap, cd: number, area: number): Force {
  const k = s.get(body);
  const c = 0.5 * 1.2 * cd * area;
  const v = Math.hypot(k.vx, k.vy);
  return { body, kind: "drag", label: "drag", fx: -c * v * k.vx, fy: -c * v * k.vy };
}

/**
 * Kinetic friction μ m g opposite to the direction of sliding (top view: the normal force equals the weight).
 * For straight-line sliding that direction is fixed until the body stops, so it is passed in once rather than
 * re-derived from v each sub-step (which would flip sign inside an RK4 step as v → 0 and stall the stop).
 */
function friction(body: string, dir: { x: number; y: number }, mu: number, m: number): Force {
  return { body, kind: "friction", label: "f", fx: -mu * m * G * dir.x, fy: -mu * m * G * dir.y };
}

const unit = (vx: number, vy: number) => {
  const v = Math.hypot(vx, vy) || 1;
  return { x: vx / v, y: vy / v };
};

const atTime = <M>(kind: EventSpec<M>["kind"], label: string, t0: number, apply?: EventSpec<M>["apply"], body?: string): EventSpec<M> => ({
  kind,
  label,
  body,
  g: (t) => t - t0,
  apply,
});

const run = <M extends object>(m: Model<M>) => simulate(m);

// --- 1. Ball rolls off a table -------------------------------------------------------------------

export function tableEdge(p: { v: number; h: number }, Tmin = 0): Built {
  const r = 0.06;
  const m = 0.2;
  const runUp = 0.9;
  const tEdge = runUp / p.v;
  const tFall = Math.sqrt((2 * p.h) / G);
  const traj = run({
    bodies: [{ id: "ball", m, x: -runUp, y: p.h + r, vx: p.v, vy: 0 }],
    mode: { onTable: true },
    forces: (_t, _s, md) => (md.onTable ? [weight("ball", m), support("ball", m * G)] : [weight("ball", m)]),
    events: [
      { kind: "leave", label: "leaves the table", body: "ball", g: (_t, s) => s.get("ball").x, apply: (_s, md) => (md.onTable = false) },
      { kind: "land", label: "hits the floor", body: "ball", g: (_t, s) => r - s.get("ball").y, apply: (s) => s.rest("ball") },
    ],
    T: Math.max(Tmin, tEdge + tFall + 0.45),
  });
  return {
    traj,
    tDecision: tEdge,
    scene: { kind: "tables", tables: [{ x0: -1.3, x1: 0, top: p.h }] },
    shapes: { ball: { shape: "ball", r } },
  };
}

// --- 2. Package dropped from a plane -------------------------------------------------------------

export function planeDrop(p: { v: number; H: number; drag: boolean }, Tmin = 0): Built {
  const tRel = 0.5;
  const mPkg = 40;
  const side = 0.8;
  const tFall = Math.sqrt((2 * p.H) / G);
  const x0 = -(p.v * (tRel + tFall)) / 2 - 2.5; // keeps the landing near the middle of the frame for any speed
  const traj = run({
    bodies: [
      { id: "plane", m: 5000, x: x0, y: p.H + 1.6, vx: p.v, vy: 0 },
      { id: "pkg", m: mPkg, x: x0, y: p.H, vx: p.v, vy: 0 },
    ],
    mode: { attached: true },
    // The plane flies level at constant velocity: its thrust and drag cancel, so the net force on it is zero.
    forces: (_t, s, md) => {
      const fs: Force[] = [weight("pkg", mPkg)];
      if (md.attached) fs.push(hold("pkg", mPkg));
      else if (p.drag) fs.push(drag("pkg", s, 1.05, side * side));
      return fs;
    },
    events: [
      atTime<{ attached: boolean }>("release", "released", tRel, (_s, md) => (md.attached = false), "pkg"),
      { kind: "land", label: "hits the ground", body: "pkg", g: (_t, s) => side / 2 - s.get("pkg").y, apply: (s) => s.rest("pkg") },
    ],
    T: Math.max(Tmin, tRel + tFall * (p.drag ? 1.25 : 1) + 0.6),
  });
  return {
    traj,
    tDecision: tRel,
    scene: { kind: "sky" },
    shapes: { plane: { shape: "plane", w: 6, h: 1.6 }, pkg: { shape: "box", w: side, h: side } },
  };
}

// --- 3/4. Circular motion, then release (string snaps / marble leaves tube) -----------------------

export function circleRelease(p: { v: number }, kind: "string" | "tube", post: number, Tmin = 0): Built {
  const R = 1;
  const m = kind === "string" ? 0.1 : 0.02;
  const tSnap = (Math.PI * R) / p.v;
  const traj = run({
    // starts on the left of the circle moving down, i.e. counter-clockwise seen from above
    bodies: [{ id: "ball", m, x: -R, y: 0, vx: 0, vy: -p.v }],
    mode: { attached: true },
    forces: (_t, s, md) => {
      if (!md.attached) return [];
      const k = s.get("ball");
      const rr = Math.hypot(k.x, k.y);
      const F = (m * (k.vx * k.vx + k.vy * k.vy)) / rr; // centripetal force m v² / r
      return [
        {
          body: "ball",
          kind: kind === "string" ? "tension" : "wall",
          label: kind === "string" ? "T" : "N",
          fx: (-F * k.x) / rr,
          fy: (-F * k.y) / rr,
        },
      ];
    },
    events: [
      {
        kind: kind === "string" ? "snap" : "exit",
        label: kind === "string" ? "string snaps" : "leaves the tube",
        body: "ball",
        g: (_t, s) => {
          const k = s.get("ball");
          return k.x > 0 ? k.y : -1;
        },
        apply: (_s, md) => (md.attached = false),
      },
    ],
    T: Math.max(Tmin, tSnap + post),
  });
  return {
    traj,
    tDecision: tSnap,
    scene: kind === "string" ? { kind: "pivot", R } : { kind: "tube", R },
    shapes: { ball: { shape: "ball", r: 0.09 } },
  };
}

// --- Landing page only: a pendulum whose string is cut at the top of its swing (side view) ----------------

export const PENDULUM = { m: 0.2, L: 1.2, y: 2.1, r: 0.07, swing: (55 * Math.PI) / 180 };

export function pendulumCut(): Built {
  const { m, L, y: top, r, swing } = PENDULUM;
  const traj = run({
    bodies: [{ id: "ball", m, x: -L * Math.sin(swing), y: top - L * Math.cos(swing), vx: 0, vy: 0 }],
    mode: { attached: true },
    forces: (_t, s, md) => {
      if (!md.attached) return [weight("ball", m)];
      const k = s.get("ball");
      const d = Math.hypot(k.x, k.y - top);
      const ux = -k.x / d;
      const uy = (top - k.y) / d;
      // the string holds the part of the weight along it and supplies the centripetal force
      const T = m * (G * uy + (k.vx * k.vx + k.vy * k.vy) / d);
      return [weight("ball", m), { body: "ball", kind: "tension", label: "T", fx: T * ux, fy: T * uy }];
    },
    events: [
      {
        kind: "snap",
        label: "string cut",
        body: "ball",
        g: (_t, s) => (s.get("ball").x > 0 ? -s.get("ball").vx : -1), // the ball stops for an instant on the right
        apply: (_s, md) => (md.attached = false),
      },
      { kind: "land", label: "", body: "ball", g: (_t, s) => r - s.get("ball").y, apply: (s) => s.rest("ball") },
    ],
    T: 2.15,
  });
  return {
    traj,
    tDecision: traj.events.find((e) => e.kind === "snap")!.t,
    scene: { kind: "pendulum", y: top, L, swing },
    shapes: { ball: { shape: "ball", r } },
  };
}

// --- 5. Two balls dropped together ------------------------------------------------------------------

export function dropRace(p: { mHeavy: number; H: number; drag: boolean }, Tmin = 0): Built {
  const tRel = 0.4;
  const L = { id: "light", m: 1, r: 0.16, x: -1.4 };
  const Hv = { id: "heavy", m: p.mHeavy, r: 0.3, x: 1.4 };
  const balls = [L, Hv];
  const traj = run({
    bodies: balls.map((b) => ({ id: b.id, m: b.m, x: b.x, y: p.H + b.r, vx: 0, vy: 0 })),
    mode: { held: true },
    forces: (_t, s, md) =>
      balls.flatMap((b) => {
        const fs: Force[] = [weight(b.id, b.m)];
        if (md.held) fs.push(hold(b.id, b.m));
        else if (p.drag) fs.push(drag(b.id, s, 0.47, Math.PI * b.r * b.r));
        return fs;
      }),
    events: [
      atTime<{ held: boolean }>("release", "released together", tRel, (_s, md) => (md.held = false)),
      ...balls.map(
        (b): EventSpec<{ held: boolean }> => ({
          kind: "land",
          label: `${b.id === "light" ? "1 kg" : `${p.mHeavy} kg`} ball lands`,
          body: b.id,
          g: (_t, s) => b.r - s.get(b.id).y,
          apply: (s) => s.rest(b.id),
        }),
      ),
    ],
    T: Math.max(Tmin, tRel + Math.sqrt((2 * p.H) / G) * (p.drag ? 1.15 : 1) + 0.4),
  });
  return {
    traj,
    tDecision: tRel,
    scene: { kind: "tower", H: p.H },
    shapes: {
      light: { shape: "ball", r: L.r, label: "1 kg" },
      heavy: { shape: "ball", r: Hv.r, label: `${p.mHeavy} kg` },
    },
  };
}

// --- 6. Two balls roll off identical tables -------------------------------------------------------

export function rollRace(p: { v: number; h: number; mHeavy: number }, Tmin = 0): Built {
  const runUp = 0.6;
  const L = { id: "light", m: 0.5, r: 0.06, edge: -1.6 };
  const Hv = { id: "heavy", m: p.mHeavy, r: 0.1, edge: 1.4 };
  const balls = [L, Hv];
  const traj = run({
    bodies: balls.map((b) => ({ id: b.id, m: b.m, x: b.edge - runUp, y: p.h + b.r, vx: p.v, vy: 0 })),
    mode: { light: true, heavy: true } as Record<string, boolean>,
    forces: (_t, _s, md) => balls.flatMap((b) => (md[b.id] ? [weight(b.id, b.m), support(b.id, b.m * G)] : [weight(b.id, b.m)])),
    events: balls.flatMap((b): EventSpec<Record<string, boolean>>[] => [
      { kind: "leave", label: "leaves the table", body: b.id, g: (_t, s) => s.get(b.id).x - b.edge, apply: (_s, md) => (md[b.id] = false) },
      { kind: "land", label: "lands", body: b.id, g: (_t, s) => b.r - s.get(b.id).y, apply: (s) => s.rest(b.id) },
    ]),
    T: Math.max(Tmin, runUp / p.v + Math.sqrt((2 * p.h) / G) + 0.35),
  });
  return {
    traj,
    tDecision: runUp / p.v,
    scene: { kind: "tables", tables: [{ x0: -2.7, x1: L.edge, top: p.h }, { x0: 0.3, x1: Hv.edge, top: p.h }] },
    shapes: {
      light: { shape: "ball", r: L.r, label: "0.5 kg" },
      heavy: { shape: "ball", r: Hv.r, label: `${p.mHeavy} kg` },
    },
  };
}

// --- 7. Puck hit once on ice ----------------------------------------------------------------------

export const PUCK_HIT = { t0: 0.1, t1: 0.15 };
type PuckMode = { hit: boolean; glide: boolean; dir: { x: number; y: number } };

export function icePuck(p: { v: number; mu: number }, Tmin = 0): Built {
  const m = 0.17; // ice-hockey puck
  const F = (m * p.v) / (PUCK_HIT.t1 - PUCK_HIT.t0); // average stick force giving Δv = v
  const traj = run({
    bodies: [{ id: "puck", m, x: 0, y: 0, vx: 0, vy: 0 }],
    mode: { hit: false, glide: false, dir: { x: 1, y: 0 } } as PuckMode,
    forces: (_t, s, md) => {
      const fs: Force[] = [];
      if (md.hit) fs.push({ body: "puck", kind: "hit", label: "stick", fx: F, fy: 0 });
      if (md.glide && p.mu > 0) fs.push(friction("puck", md.dir, p.mu, m));
      return fs;
    },
    events: [
      atTime<PuckMode>("hitStart", "stick hits", PUCK_HIT.t0, (_s, md) => (md.hit = true), "puck"),
      atTime<PuckMode>("hitEnd", "stick leaves", PUCK_HIT.t1, (s, md) => {
        md.hit = false;
        md.glide = true;
        const k = s.get("puck");
        md.dir = unit(k.vx, k.vy);
      }, "puck"),
      {
        kind: "stop",
        label: "stops",
        body: "puck",
        when: (md) => md.glide && p.mu > 0,
        g: (_t, s, md) => -(s.get("puck").vx * md.dir.x + s.get("puck").vy * md.dir.y), // velocity along the slide reaches zero
        apply: (s) => s.rest("puck"),
      },
    ],
    T: Math.max(Tmin, Math.min(3.4, PUCK_HIT.t1 + 6.8 / p.v)), // stop filming before it leaves the rink
  });
  return {
    traj,
    tDecision: PUCK_HIT.t1,
    scene: { kind: "ice", x0: -0.45, x1: 7.25, y0: -1.15, y1: 1.15 },
    shapes: { puck: { shape: "puck", r: 0.14 } },
  };
}

export function puckGlide(p: { v: number; mu: number }, Tmin = 0): Built {
  const m = 0.17;
  const traj = run({
    bodies: [{ id: "puck", m, x: -0.2, y: 0, vx: p.v, vy: 0 }],
    mode: {},
    forces: () => (p.mu > 0 ? [friction("puck", { x: 1, y: 0 }, p.mu, m)] : []),
    events:
      p.mu > 0
        ? [{ kind: "stop", label: "stops", body: "puck", g: (_t, s) => -s.get("puck").vx, apply: (s) => s.rest("puck") }]
        : [],
    T: Math.max(Tmin, 3),
  });
  return {
    traj,
    tDecision: 0.3,
    scene: { kind: "ice", x0: -0.45, x1: 7.25, y0: -1.15, y1: 1.15 },
    shapes: { puck: { shape: "puck", r: 0.14 } },
  };
}

// --- 9/10. Space probe with a side thruster (no gravity) --------------------------------------------

export function probe(p: { thrust: number; burn: number }, tOn: number, Tmin = 0): Built {
  const m = 500;
  const tOff = tOn + p.burn;
  const events: EventSpec<{ on: boolean }>[] = [atTime("thrustOn", "engine on", tOn, (_s, md) => (md.on = true), "probe")];
  if (Number.isFinite(tOff)) events.push(atTime("thrustOff", "engine off", tOff, (_s, md) => (md.on = false), "probe"));
  const traj = run({
    bodies: [{ id: "probe", m, x: -4, y: -1.5, vx: 2, vy: 0 }],
    mode: { on: false },
    forces: (_t, _s, md) => (md.on ? [{ body: "probe", kind: "thrust", label: "thrust", fx: 0, fy: p.thrust }] : []),
    events,
    T: Math.max(Tmin, Number.isFinite(tOff) ? 4.5 : 3.6),
  });
  return {
    traj,
    tDecision: tOn,
    scene: { kind: "space" },
    shapes: { probe: { shape: "probe", r: 0.22 } },
  };
}

// --- 11. Truck bumps a free-rolling car ----------------------------------------------------------

export const TRUCK = { m: 2000, w: 1.6, h: 0.8 };
export const CAR = { w: 1.0, h: 0.55 };

/**
 * Bumper contact: Hunt–Crossley spring–damper, F = d (k + λ ḋ) for compression d > 0 (never pulling).
 * Unlike a linear spring–dashpot it starts from zero force at first touch, and its hysteresis λ is set from the
 * coefficient of restitution e with the Flores et al. (2011) relation λ = 8 (1 − e) k / (5 e v_impact).
 */
export function crash(p: { mCar: number; v: number; e: number }, Tmin = 0): Built {
  const k = 3e5; // bumper stiffness, N/m
  const lambda = (8 * (1 - p.e) * k) / (5 * p.e * p.v);
  const xT0 = -4;
  const xC0 = 0.6;
  const gap = xC0 - CAR.w / 2 - (xT0 + TRUCK.w / 2);
  const tc = gap / p.v;
  const contact = (s: Snap) => {
    const a = s.get("truck");
    const b = s.get("car");
    const d = a.x + TRUCK.w / 2 - (b.x - CAR.w / 2); // overlap (bumper compression)
    const raw = d * (k + lambda * (a.vx - b.vx));
    return { d, F: d > 0 ? Math.max(0, raw) : 0, raw };
  };
  const traj = run({
    bodies: [
      { id: "truck", m: TRUCK.m, x: xT0, y: TRUCK.h / 2, vx: p.v, vy: 0 },
      { id: "car", m: p.mCar, x: xC0, y: CAR.h / 2, vx: 0, vy: 0 },
    ],
    mode: { touching: false },
    // Weight and road support act vertically and cancel; only the horizontal contact pair matters here.
    forces: (_t, s) => {
      const { F } = contact(s);
      return [
        { body: "car", kind: "contact", label: "F truck→car", fx: F, fy: 0 },
        { body: "truck", kind: "contact", label: "F car→truck", fx: -F, fy: 0 },
      ];
    },
    events: [
      { kind: "contactStart", label: "bumpers touch", body: "car", g: (_t, s) => contact(s).d, apply: (_s, md) => (md.touching = true) },
      { kind: "contactEnd", label: "bumpers separate", body: "car", when: (md) => md.touching, g: (_t, s) => -contact(s).raw, apply: (_s, md) => (md.touching = false) },
    ],
    T: Math.max(Tmin, tc + 0.15 + Math.min(1.0, 3.2 / (((1 + p.e) * TRUCK.m * p.v) / (TRUCK.m + p.mCar)))),
  });
  return {
    traj,
    tDecision: Math.max(0, tc - 0.25), // paused just before the bumpers touch
    scene: { kind: "road" },
    shapes: {
      truck: { shape: "box", w: TRUCK.w, h: TRUCK.h, label: `Truck · ${TRUCK.m} kg` },
      car: { shape: "box", w: CAR.w, h: CAR.h, label: `Car · ${p.mCar} kg` },
    },
  };
}

// --- 12. Truck pushes a stalled car ---------------------------------------------------------------

export const PUSH_ON = 0.3;

export function push(p: { mCar: number; drive: number }, Tmin = 0): Built {
  const k = 2e5;
  const mu = (TRUCK.m * p.mCar) / (TRUCK.m + p.mCar);
  const c = 2 * Math.sqrt(k * mu); // critically damped bumpers
  const xT0 = -3.2;
  const xC0 = xT0 + (TRUCK.w + CAR.w) / 2; // just touching
  const contactF = (s: Snap) => {
    const a = s.get("truck");
    const b = s.get("car");
    const d = a.x + TRUCK.w / 2 - (b.x - CAR.w / 2);
    return d > 0 ? Math.max(0, k * d + c * (a.vx - b.vx)) : 0;
  };
  const traj = run({
    bodies: [
      { id: "truck", m: TRUCK.m, x: xT0, y: TRUCK.h / 2, vx: 0, vy: 0 },
      { id: "car", m: p.mCar, x: xC0, y: CAR.h / 2, vx: 0, vy: 0 },
    ],
    mode: { on: false },
    forces: (_t, s, md) => {
      const F = contactF(s);
      return [
        { body: "truck", kind: "drive", label: "road on tyres", fx: md.on ? p.drive : 0, fy: 0 },
        { body: "car", kind: "contact", label: "F truck→car", fx: F, fy: 0 },
        { body: "truck", kind: "contact", label: "F car→truck", fx: -F, fy: 0 },
      ];
    },
    events: [atTime<{ on: boolean }>("driveOn", "engine engages", PUSH_ON, (_s, md) => (md.on = true), "truck")],
    T: Math.max(Tmin, PUSH_ON + Math.min(2.3, Math.sqrt((2 * 5.2) / (p.drive / (TRUCK.m + p.mCar))))),
  });
  return {
    traj,
    tDecision: PUSH_ON,
    scene: { kind: "road" },
    shapes: {
      truck: { shape: "box", w: TRUCK.w, h: TRUCK.h, label: `Truck · ${TRUCK.m} kg` },
      car: { shape: "box", w: CAR.w, h: CAR.h, label: `Car · ${p.mCar} kg` },
    },
  };
}
