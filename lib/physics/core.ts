// Force-based simulation core. Every "real" outcome in Intuition Lab is computed here by integrating
// Newton's second law, a = ΣF / m, with a classical 4th-order Runge–Kutta step (dt = 1 ms by default).
// Discrete events (a string snaps, a ball leaves the table, contact starts) are located to ~1e-9 s by
// bisection on the step size, so mode switches happen at the right instant instead of "near" it.
// Units: SI throughout (m, s, kg, N).

export type ForceKind =
  | "gravity"
  | "normal"
  | "tension"
  | "wall"
  | "thrust"
  | "contact"
  | "drive"
  | "hit"
  | "friction"
  | "drag"
  | "hold";

export interface Force {
  body: string;
  kind: ForceKind;
  /** short label drawn next to the arrow, e.g. "mg", "N", "T" */
  label: string;
  fx: number;
  fy: number;
}

export interface BodyInit {
  id: string;
  m: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Kin {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface BodyFrame extends Kin {
  ax: number;
  ay: number;
  resting: boolean;
}

export interface Frame {
  t: number;
  b: Record<string, BodyFrame>;
  f: Force[];
}

export type EventKind =
  | "release"
  | "snap"
  | "exit"
  | "leave"
  | "land"
  | "contactStart"
  | "contactEnd"
  | "thrustOn"
  | "thrustOff"
  | "hitStart"
  | "hitEnd"
  | "driveOn"
  | "stop";

export interface SimEvent {
  t: number;
  kind: EventKind;
  label: string;
  body?: string;
  x?: number;
  y?: number;
}

/** Read access to the state inside force and event functions. */
export interface Snap {
  get(id: string): Kin;
  resting(id: string): boolean;
}

/** Write access for event handlers (e.g. bring a body to rest). */
export interface MutSnap extends Snap {
  set(id: string, k: Partial<Kin>): void;
  rest(id: string): void;
}

export interface EventSpec<M> {
  kind: EventKind;
  label: string;
  body?: string;
  /** Signed function of the state; the event fires when it crosses from < 0 to ≥ 0. */
  g: (t: number, s: Snap, mode: M) => number;
  /** Only watch this event while the predicate holds. */
  when?: (mode: M) => boolean;
  apply?: (s: MutSnap, mode: M) => void;
}

export interface Model<M> {
  bodies: BodyInit[];
  mode: M;
  forces: (t: number, s: Snap, mode: M) => Force[];
  events?: EventSpec<M>[];
  /** end time, s */
  T: number;
  /** integration step, s (default 0.001) */
  dt?: number;
  /** output sampling interval, s (default 1/240) */
  out?: number;
}

export interface Trajectory {
  frames: Frame[];
  events: SimEvent[];
  T: number;
  dt: number;
  masses: Record<string, number>;
}

// ---------------------------------------------------------------------------------------------

export function simulate<M extends object>(model: Model<M>): Trajectory {
  const dt = model.dt ?? 1e-3;
  const out = model.out ?? 1 / 240;
  const n = model.bodies.length;
  const ids = model.bodies.map((b) => b.id);
  const index = new Map(ids.map((id, i) => [id, i] as const));
  const mass = new Float64Array(model.bodies.map((b) => b.m));
  const resting = new Uint8Array(n);
  const mode = structuredClone(model.mode) as M;
  const events = model.events ?? [];
  const fired = new Uint8Array(events.length);

  let y = new Float64Array(4 * n);
  model.bodies.forEach((b, i) => {
    y[4 * i] = b.x;
    y[4 * i + 1] = b.y;
    y[4 * i + 2] = b.vx;
    y[4 * i + 3] = b.vy;
  });

  const snapOf = (v: Float64Array): Snap => ({
    get(id) {
      const i = index.get(id);
      if (i === undefined) throw new Error(`unknown body ${id}`);
      return { x: v[4 * i], y: v[4 * i + 1], vx: v[4 * i + 2], vy: v[4 * i + 3] };
    },
    resting(id) {
      return resting[index.get(id)!] === 1;
    },
  });

  const accel = (t: number, v: Float64Array) => {
    const fs = model.forces(t, snapOf(v), mode).filter((f) => !resting[index.get(f.body)!]);
    const a = new Float64Array(2 * n);
    for (const f of fs) {
      const i = index.get(f.body)!;
      a[2 * i] += f.fx / mass[i];
      a[2 * i + 1] += f.fy / mass[i];
    }
    return { a, fs };
  };

  const deriv = (t: number, v: Float64Array) => {
    const { a } = accel(t, v);
    const d = new Float64Array(4 * n);
    for (let i = 0; i < n; i++) {
      if (resting[i]) continue;
      d[4 * i] = v[4 * i + 2];
      d[4 * i + 1] = v[4 * i + 3];
      d[4 * i + 2] = a[2 * i];
      d[4 * i + 3] = a[2 * i + 1];
    }
    return d;
  };

  const rk4 = (t: number, v: Float64Array, h: number) => {
    const k1 = deriv(t, v);
    const tmp = new Float64Array(v.length);
    for (let j = 0; j < v.length; j++) tmp[j] = v[j] + 0.5 * h * k1[j];
    const k2 = deriv(t + 0.5 * h, tmp);
    for (let j = 0; j < v.length; j++) tmp[j] = v[j] + 0.5 * h * k2[j];
    const k3 = deriv(t + 0.5 * h, tmp);
    for (let j = 0; j < v.length; j++) tmp[j] = v[j] + h * k3[j];
    const k4 = deriv(t + h, tmp);
    const r = new Float64Array(v.length);
    for (let j = 0; j < v.length; j++) r[j] = v[j] + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
    return r;
  };

  const frames: Frame[] = [];
  const evs: SimEvent[] = [];

  const record = (t: number, v: Float64Array) => {
    const { a, fs } = accel(t, v);
    const b: Record<string, BodyFrame> = {};
    for (let i = 0; i < n; i++) {
      b[ids[i]] = {
        x: v[4 * i],
        y: v[4 * i + 1],
        vx: v[4 * i + 2],
        vy: v[4 * i + 3],
        ax: resting[i] ? 0 : a[2 * i],
        ay: resting[i] ? 0 : a[2 * i + 1],
        resting: resting[i] === 1,
      };
    }
    frames.push({ t, b, f: fs });
  };

  const active = (k: number) => !fired[k] && (!events[k].when || events[k].when!(mode));

  let t = 0;
  record(0, y);
  let nextOut = out;
  let guard = 0;
  while (t < model.T - 1e-12) {
    if (++guard > 5e6) throw new Error("simulate: too many steps");
    const h = Math.min(dt, model.T - t);
    const y2 = rk4(t, y, h);

    // event detection: find the earliest sign change inside this step
    let best = -1;
    let bestH = h;
    const s0 = snapOf(y);
    const s1 = snapOf(y2);
    const g0s = new Float64Array(events.length).fill(NaN);
    for (let k = 0; k < events.length; k++) {
      if (!active(k)) continue;
      const g0 = events[k].g(t, s0, mode);
      g0s[k] = g0;
      const g1 = events[k].g(t + h, s1, mode);
      if (g0 < 0 && g1 >= 0) {
        let lo = 0;
        let hi = h;
        for (let it = 0; it < 60 && hi - lo > 1e-12; it++) {
          const mid = 0.5 * (lo + hi);
          if (events[k].g(t + mid, snapOf(rk4(t, y, mid)), mode) >= 0) hi = mid;
          else lo = mid;
        }
        if (hi < bestH || best === -1) {
          best = k;
          bestH = hi;
        }
      }
    }

    if (best >= 0) {
      y = rk4(t, y, bestH);
      t += bestH;
      record(t, y); // state just before the switch
      // fire the earliest event plus any other that crossed at the same instant (e.g. two balls landing together)
      const due = [best];
      const sNow = snapOf(y);
      for (let k = 0; k < events.length; k++) {
        if (k !== best && active(k) && g0s[k] < 0 && events[k].g(t, sNow, mode) >= -1e-12) due.push(k);
      }
      const ms: MutSnap = {
        ...snapOf(y),
        set(id, k) {
          const i = index.get(id)!;
          if (k.x !== undefined) y[4 * i] = k.x;
          if (k.y !== undefined) y[4 * i + 1] = k.y;
          if (k.vx !== undefined) y[4 * i + 2] = k.vx;
          if (k.vy !== undefined) y[4 * i + 3] = k.vy;
        },
        rest(id) {
          const i = index.get(id)!;
          resting[i] = 1;
          y[4 * i + 2] = 0;
          y[4 * i + 3] = 0;
        },
      };
      for (const k of due) {
        const ev = events[k];
        const at = ev.body ? snapOf(y).get(ev.body) : undefined;
        ev.apply?.(ms, mode);
        fired[k] = 1;
        evs.push({ t, kind: ev.kind, label: ev.label, body: ev.body, x: at?.x, y: at?.y });
      }
      record(t, y); // state just after the switch (forces may jump)
      continue;
    }

    y = y2;
    t += h;
    if (t >= nextOut - 1e-9 || t >= model.T - 1e-12) {
      record(t, y);
      while (nextOut <= t + 1e-9) nextOut += out;
    }
  }

  return {
    frames,
    events: evs,
    T: model.T,
    dt,
    masses: Object.fromEntries(model.bodies.map((b) => [b.id, b.m])),
  };
}

// ---------------------------------------------------------------------------------------------
// Sampling

function frameIndex(frames: Frame[], t: number): number {
  let lo = 0;
  let hi = frames.length - 1;
  if (t <= frames[0].t) return 0;
  if (t >= frames[hi].t) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= t) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** State at any time: cubic Hermite in position (uses the velocities), linear in velocity and acceleration. */
export function sampleAt(traj: Trajectory, t: number): Frame {
  const fr = traj.frames;
  const i = frameIndex(fr, t);
  const f0 = fr[i];
  const f1 = fr[Math.min(i + 1, fr.length - 1)];
  const h = f1.t - f0.t;
  if (h <= 1e-12 || t <= f0.t) return f0;
  if (t >= f1.t) return f1;
  const s = (t - f0.t) / h;
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1;
  const h10 = s ** 3 - 2 * s ** 2 + s;
  const h01 = -2 * s ** 3 + 3 * s ** 2;
  const h11 = s ** 3 - s ** 2;
  const b: Record<string, BodyFrame> = {};
  for (const id of Object.keys(f0.b)) {
    const a = f0.b[id];
    const c = f1.b[id];
    b[id] = {
      x: h00 * a.x + h10 * h * a.vx + h01 * c.x + h11 * h * c.vx,
      y: h00 * a.y + h10 * h * a.vy + h01 * c.y + h11 * h * c.vy,
      vx: a.vx + s * (c.vx - a.vx),
      vy: a.vy + s * (c.vy - a.vy),
      ax: a.ax + s * (c.ax - a.ax),
      ay: a.ay + s * (c.ay - a.ay),
      resting: a.resting,
    };
  }
  let f = f0.f;
  if (f0.f.length === f1.f.length && f0.f.every((x, k) => x.kind === f1.f[k].kind && x.body === f1.f[k].body)) {
    f = f0.f.map((x, k) => ({ ...x, fx: x.fx + s * (f1.f[k].fx - x.fx), fy: x.fy + s * (f1.f[k].fy - x.fy) }));
  }
  return { t, b, f };
}

export function eventOf(traj: Trajectory, kind: EventKind, body?: string): SimEvent | undefined {
  return traj.events.find((e) => e.kind === kind && (body === undefined || e.body === body));
}

export const speed = (k: Kin) => Math.hypot(k.vx, k.vy);

export function forceOn(fr: Frame, body: string, kind?: ForceKind): number {
  return fr.f
    .filter((f) => f.body === body && (kind === undefined || f.kind === kind))
    .reduce((s, f) => s + Math.hypot(f.fx, f.fy), 0);
}

/** Signed x-component of a force of the given kind acting on a body. */
export function forceX(fr: Frame, body: string, kind: ForceKind): number {
  return fr.f.filter((f) => f.body === body && f.kind === kind).reduce((s, f) => s + f.fx, 0);
}

export function netForce(fr: Frame, body: string): { fx: number; fy: number } {
  return fr.f.filter((f) => f.body === body).reduce((s, f) => ({ fx: s.fx + f.fx, fy: s.fy + f.fy }), { fx: 0, fy: 0 });
}
