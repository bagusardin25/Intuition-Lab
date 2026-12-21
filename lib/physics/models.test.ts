import { describe, expect, it } from "vitest";
import { eventOf, forceOn, sampleAt, speed, type Trajectory } from "./core";
import { CAR, G, PENDULUM, PUCK_HIT, PUSH_ON, TRUCK, circleRelease, crash, dropRace, icePuck, pendulumCut, planeDrop, probe, push, rollRace, tableEdge } from "./models";

// Every model is integrated numerically (RK4, dt = 1 ms) from its forces. These tests check the integrated
// result against closed-form solutions and conservation laws, so the animation is not merely plausible.

const after = (tr: Trajectory, t0: number, t1 = Infinity) => tr.frames.filter((f) => f.t > t0 + 1e-9 && f.t < t1 - 1e-9);

describe("projectile off a table", () => {
  const p = { v: 2.4, h: 1.0 };
  const { traj } = tableEdge(p);
  const tEdge = 0.9 / p.v;
  const tFall = Math.sqrt((2 * p.h) / G);

  it("leaves the edge at t = d / v and lands after √(2h/g)", () => {
    expect(eventOf(traj, "leave")!.t).toBeCloseTo(tEdge, 9);
    expect(eventOf(traj, "land")!.t).toBeCloseTo(tEdge + tFall, 9);
    expect(eventOf(traj, "land")!.x).toBeCloseTo(p.v * tFall, 7);
  });

  it("follows the parabola y = y₀ − g x² / (2v²) between the edge and the floor", () => {
    for (const f of after(traj, tEdge, tEdge + tFall)) {
      const b = f.b.ball;
      expect(b.y).toBeCloseTo(p.h + 0.06 - (G * b.x * b.x) / (2 * p.v * p.v), 7);
      expect(b.vx).toBeCloseTo(p.v, 9);
    }
  });

  it("conserves mechanical energy in flight", () => {
    const E = (f: (typeof traj.frames)[number]) => 0.5 * (f.b.ball.vx ** 2 + f.b.ball.vy ** 2) + G * f.b.ball.y;
    const fl = after(traj, tEdge, tEdge + tFall);
    for (const f of fl) expect(E(f)).toBeCloseTo(E(fl[0]), 8);
  });

  it("feels zero net force on the table (normal force = weight)", () => {
    const f = sampleAt(traj, 0.1);
    expect(f.b.ball.ax).toBeCloseTo(0, 12);
    expect(f.b.ball.ay).toBeCloseTo(0, 12);
  });
});

describe("pendulum cut at the top of its swing (landing demo)", () => {
  const { traj, tDecision } = pendulumCut();
  const { L, y: top, r, swing } = PENDULUM;

  it("keeps the string length and the energy while it swings", () => {
    const E = (f: (typeof traj.frames)[number]) => 0.5 * speed(f.b.ball) ** 2 + G * f.b.ball.y;
    for (const f of traj.frames.filter((f) => f.t < tDecision - 1e-9)) {
      expect(Math.hypot(f.b.ball.x, f.b.ball.y - top)).toBeCloseTo(L, 6);
      expect(E(f)).toBeCloseTo(E(traj.frames[0]), 6);
    }
  });

  it("is cut at rest, as high as it started, and then falls straight down", () => {
    const cut = sampleAt(traj, tDecision).b.ball;
    expect(speed(cut)).toBeLessThan(1e-6);
    expect(cut.x).toBeCloseTo(L * Math.sin(swing), 5);
    const land = eventOf(traj, "land")!;
    expect(land.x).toBeCloseTo(cut.x, 6);
    expect(land.t - tDecision).toBeCloseTo(Math.sqrt((2 * (cut.y - r)) / G), 6);
  });
});

describe("package dropped from a plane", () => {
  it("without air resistance stays exactly under the plane and lands after √(2Δh/g)", () => {
    const { traj } = planeDrop({ v: 12, H: 30, drag: false });
    for (const f of traj.frames.filter((f) => !f.b.pkg.resting)) expect(f.b.pkg.x - f.b.plane.x).toBeCloseTo(0, 9);
    expect(eventOf(traj, "land")!.t).toBeCloseTo(0.5 + Math.sqrt((2 * (30 - 0.4)) / G), 8);
  });

  it("with air resistance falls behind the plane and lands later", () => {
    const a = planeDrop({ v: 12, H: 30, drag: false }).traj;
    const b = planeDrop({ v: 12, H: 30, drag: true }).traj;
    const land = eventOf(b, "land")!;
    const plane = sampleAt(b, land.t).b.plane;
    expect(land.t).toBeGreaterThan(eventOf(a, "land")!.t);
    expect(plane.x - land.x!).toBeGreaterThan(1);
  });
});

describe("circular motion, then release", () => {
  for (const kind of ["string", "tube"] as const) {
    it(`${kind}: radius and speed stay constant, then it leaves along the tangent`, () => {
      const v = 3;
      const { traj } = circleRelease({ v }, kind, 0.7);
      const tSnap = Math.PI / v;
      for (const f of traj.frames.filter((f) => f.t < tSnap - 1e-9)) {
        expect(Math.hypot(f.b.ball.x, f.b.ball.y)).toBeCloseTo(1, 6);
        expect(speed(f.b.ball)).toBeCloseTo(v, 6);
      }
      const ev = traj.events[0];
      expect(ev.t).toBeCloseTo(tSnap, 6);
      expect(ev.x).toBeCloseTo(1, 5);
      for (const f of after(traj, tSnap)) {
        expect(f.b.ball.x).toBeCloseTo(1, 5); // straight line x = R
        expect(f.b.ball.vx).toBeCloseTo(0, 5);
        expect(f.b.ball.vy).toBeCloseTo(v, 5);
      }
      // tension (or wall force) equals m v² / R while attached
      const m = kind === "string" ? 0.1 : 0.02;
      for (const fr of traj.frames.filter((f) => f.t < tSnap - 1e-9)) {
        expect(Math.hypot(fr.f[0].fx, fr.f[0].fy)).toBeCloseTo(m * v * v, 6);
      }
    });
  }
});

describe("drop race", () => {
  for (const mHeavy of [10, 100]) {
    it(`without air: 1 kg and ${mHeavy} kg land at the same instant, √(2H/g) after release`, () => {
      const { traj } = dropRace({ mHeavy, H: 5, drag: false });
      const tl = eventOf(traj, "land", "light")!.t;
      const th = eventOf(traj, "land", "heavy")!.t;
      expect(tl).toBeCloseTo(th, 9);
      expect(tl).toBeCloseTo(0.4 + Math.sqrt(10 / G), 8);
    });
  }

  it("with air resistance the denser ball lands first, by a small margin", () => {
    const { traj } = dropRace({ mHeavy: 10, H: 5, drag: true });
    const dt = eventOf(traj, "land", "light")!.t - eventOf(traj, "land", "heavy")!.t;
    expect(dt).toBeGreaterThan(0);
    expect(dt).toBeLessThan(0.1);
  });
});

describe("roll race", () => {
  it("mass changes neither the landing time nor the distance", () => {
    const p = { v: 2, h: 1.2, mHeavy: 5 };
    const { traj } = rollRace(p);
    const tFall = Math.sqrt((2 * p.h) / G);
    const L = eventOf(traj, "land", "light")!;
    const H = eventOf(traj, "land", "heavy")!;
    expect(L.t).toBeCloseTo(0.3 + tFall, 9);
    expect(H.t).toBeCloseTo(0.3 + tFall, 9);
    expect(L.x! - -1.6).toBeCloseTo(p.v * tFall, 7);
    expect(H.x! - 1.4).toBeCloseTo(p.v * tFall, 7);
  });
});

describe("puck on ice", () => {
  it("the hit's impulse F·Δt gives exactly Δv, then speed stays constant on frictionless ice", () => {
    const { traj } = icePuck({ v: 2, mu: 0 });
    for (const f of after(traj, PUCK_HIT.t1)) expect(f.b.puck.vx).toBeCloseTo(2, 9);
  });

  it("with friction μ it stops after v/(μg) over v²/(2μg)", () => {
    const mu = 0.1;
    const { traj } = icePuck({ v: 2, mu });
    const stop = eventOf(traj, "stop")!;
    expect(stop.t).toBeCloseTo(PUCK_HIT.t1 + 2 / (mu * G), 3);
    const xHit = sampleAt(traj, PUCK_HIT.t1).b.puck.x;
    expect(stop.x! - xHit).toBeCloseTo(4 / (2 * mu * G), 3);
  });
});

describe("space probe", () => {
  it("a 1.2 s burn of 600 N on 500 kg adds exactly 1.44 m/s sideways, then it coasts straight", () => {
    const { traj } = probe({ thrust: 600, burn: 1.2 }, 1.0);
    for (const f of after(traj, 2.2)) {
      expect(f.b.probe.vy).toBeCloseTo(1.44, 9);
      expect(f.b.probe.vx).toBeCloseTo(2, 9);
    }
  });

  it("a steady burn gives the parabola y = y₀ + ½ a τ²", () => {
    const { traj } = probe({ thrust: 500, burn: Infinity }, 0.8);
    for (const f of after(traj, 0.8)) expect(f.b.probe.y).toBeCloseTo(-1.5 + 0.5 * 1.0 * (f.t - 0.8) ** 2, 8);
  });
});

describe("truck bumps a car", () => {
  const p = { mCar: 1000, v: 3, e: 0.5 };
  const { traj } = crash(p);
  const p0 = TRUCK.m * p.v;

  it("the contact forces are equal and opposite at every instant (Newton's third law)", () => {
    for (const f of traj.frames) {
      const onCar = f.f.find((x) => x.body === "car")!.fx;
      const onTruck = f.f.find((x) => x.body === "truck")!.fx;
      expect(onCar + onTruck).toBe(0);
    }
  });

  it("conserves momentum and does not create energy", () => {
    const E0 = 0.5 * TRUCK.m * p.v ** 2;
    for (const f of traj.frames) {
      const P = TRUCK.m * f.b.truck.vx + p.mCar * f.b.car.vx;
      expect(Math.abs(P - p0) / p0).toBeLessThan(1e-9);
      const E = 0.5 * TRUCK.m * f.b.truck.vx ** 2 + 0.5 * p.mCar * f.b.car.vx ** 2;
      expect(E).toBeLessThanOrEqual(E0 * (1 + 1e-9));
    }
  });

  it("separates with roughly the chosen coefficient of restitution", () => {
    const end = traj.frames[traj.frames.length - 1].b;
    const e = (end.car.vx - end.truck.vx) / p.v;
    expect(e).toBeGreaterThan(0.4);
    expect(e).toBeLessThan(0.6);
    expect(end.car.vx).toBeGreaterThan(end.truck.vx);
  });

  it("the contact force starts and ends at zero (no jump at first touch)", () => {
    const c0 = traj.events.find((e) => e.kind === "contactStart")!;
    const F = (f: (typeof traj.frames)[number]) => forceOn(f, "car", "contact");
    const peak = Math.max(...traj.frames.map(F));
    const first = traj.frames.find((f) => f.t >= c0.t)!;
    expect(F(first)).toBeLessThan(0.01 * peak); // zero at first touch, not a jump to c·v
    for (const f of traj.frames.filter((f) => f.t > c0.t && f.t < c0.t + 0.002)) expect(F(f)).toBeLessThan(0.1 * peak);
    const last = traj.events.find((e) => e.kind === "contactEnd")!;
    expect(F(traj.frames.find((f) => f.t >= last.t)!)).toBeLessThan(0.01 * peak);
  });

  for (const e of [0.2, 0.5, 0.8]) {
    it(`restitution e = ${e} comes out within ±0.05`, () => {
      const end = crash({ mCar: 1000, v: 3, e }).traj.frames.at(-1)!.b;
      expect((end.car.vx - end.truck.vx) / 3).toBeCloseTo(e, 1);
    });
  }

  it("bumpers never pass through each other by more than a few centimetres", () => {
    for (const f of traj.frames) expect(f.b.truck.x + TRUCK.w / 2 - (f.b.car.x - CAR.w / 2)).toBeLessThan(0.15);
  });
});

describe("truck pushes a car", () => {
  it("both pushes are equal; once settled they equal m_car · a with a = F_drive / (m_truck + m_car)", () => {
    const p = { mCar: 1000, drive: 3000 };
    const { traj } = push(p);
    const a = p.drive / (TRUCK.m + p.mCar);
    for (const f of traj.frames) {
      const fs = f.f.filter((x) => x.kind === "contact");
      expect(fs[0].fx + fs[1].fx).toBe(0);
    }
    for (const f of traj.frames.filter((f) => f.t > PUSH_ON + 0.8)) {
      expect(f.f.find((x) => x.body === "car" && x.kind === "contact")!.fx).toBeCloseTo(p.mCar * a, 0);
      expect(f.b.car.ax).toBeCloseTo(a, 2);
      expect(f.b.truck.ax).toBeCloseTo(a, 2);
    }
  });
});
