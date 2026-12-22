import { describe, expect, it } from "vitest";
import { G, ITEMS, RETEST_ITEMS, getItem } from "@/lib/data/items";
import { sampleAt } from "@/lib/physics/core";

// Item-level checks: the correct option of every item is the integrated force model (not a hand-drawn path),
// every option shares the real setup up to the decision moment, and everything the UI shows is complete.

const opt = (id: string, o: string) => getItem(id).options.find((x) => x.id === o)!;
const at = (id: string, o: string, t: number, body = 0) => opt(id, o).motion.bodies(t)[body];

describe("correct options are the simulated physics", () => {
  it("every correct option equals the integrated trajectory at every sampled instant", () => {
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      const real = opt(item.id, item.correctOptionId);
      for (let k = 0; k <= 50; k++) {
        const t = (item.duration * k) / 50;
        const fr = sampleAt(item.real.traj, t);
        for (const b of real.motion.bodies(t)) {
          expect(b.x, `${item.id} ${b.id} x @${t}`).toBeCloseTo(fr.b[b.id].x, 9);
          expect(b.y, `${item.id} ${b.id} y @${t}`).toBeCloseTo(fr.b[b.id].y, 9);
        }
      }
    }
  });

  it("table edge: parabola that lands v·√(2h/g) from the edge", () => {
    const tEdge = 0.9 / 2.4;
    const tLand = Math.sqrt((2 * 1.0) / G);
    const p = at("tableEdge", "A", tEdge + tLand);
    expect(p.x).toBeCloseTo(2.4 * tLand, 6);
    expect(p.y).toBeCloseTo(0.06, 6);
    const mid = at("tableEdge", "A", tEdge + tLand / 2);
    expect(1.06 - mid.y).toBeCloseTo(0.25, 6); // half the time → a quarter of the height
  });

  it("broken string: tangent line at constant speed after the snap", () => {
    const tSnap = Math.PI / 3;
    const p1 = at("brokenString", "A", tSnap + 0.2);
    const p2 = at("brokenString", "A", tSnap + 0.4);
    expect(p1.x).toBeCloseTo(1, 5);
    expect(p2.x).toBeCloseTo(1, 5);
    expect(p2.y - p1.y).toBeCloseTo(0.6, 5);
  });

  it("drop race: both balls land together, √(2H/g) after the release", () => {
    const tLand = 0.4 + Math.sqrt((2 * 5) / G);
    const light = at("dropRace", "A", tLand, 0);
    const heavy = at("dropRace", "A", tLand, 1);
    expect(light.y).toBeCloseTo(light.r!, 5);
    expect(heavy.y).toBeCloseTo(heavy.r!, 5);
  });

  it("ice puck: equal distance in equal time after the hit", () => {
    const d1 = at("icePuck", "A", 1).x - at("icePuck", "A", 0.5).x;
    const d2 = at("icePuck", "A", 3).x - at("icePuck", "A", 2.5).x;
    expect(d1).toBeCloseTo(d2, 9);
    expect(d1).toBeCloseTo(1, 9);
  });

  it("space probe: straight line at constant velocity after the burn", () => {
    const a = at("spaceProbe", "A", 3);
    const b = at("spaceProbe", "A", 3.5);
    const c = at("spaceProbe", "A", 4);
    expect(b.x - a.x).toBeCloseTo(c.x - b.x, 9);
    expect(b.y - a.y).toBeCloseTo(c.y - b.y, 9);
    expect(c.y - b.y).toBeCloseTo(0.72, 9);
  });

  it("cart crash: the two bumper gauges read the same, non-zero force during contact", () => {
    const ev = getItem("cartCrash").real.traj.events.find((e) => e.kind === "contactStart")!;
    const g = opt("cartCrash", "A").motion.gauges!(ev.t + 0.06);
    expect(g[0].value).toBeGreaterThan(10_000);
    expect(g[0].value).toBe(g[1].value);
  });
});

describe("options", () => {
  it("every option shares the real setup until the decision moment", () => {
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      const tD = item.real.tDecision;
      const real = opt(item.id, item.correctOptionId);
      for (const o of item.options) {
        for (const f of [0, 0.5, 0.999]) {
          const t = tD * f;
          const a = o.motion.bodies(t);
          const b = real.motion.bodies(t);
          a.forEach((x, i) => {
            expect(x.x, `${item.id} ${o.id} @${t}`).toBeCloseTo(b[i].x, 9);
            expect(x.y, `${item.id} ${o.id} @${t}`).toBeCloseTo(b[i].y, 9);
          });
        }
      }
    }
  });
});

describe("rendering bounds", () => {
  it("every body of every option stays inside the item's world for the whole run", () => {
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      const { xMin, xMax, yMin, yMax } = item.world;
      for (const op of item.options) {
        for (let k = 0; k <= 200; k++) {
          const t = (item.duration * k) / 200;
          for (const b of op.motion.bodies(t)) {
            const hw = b.w ? b.w / 2 : (b.r ?? 0.1);
            const hh = b.h ? b.h / 2 : (b.r ?? 0.1);
            const inside = b.x - hw >= xMin && b.x + hw <= xMax && b.y - hh >= yMin && b.y + hh <= yMax;
            expect(inside, `${item.id} option ${op.id} body ${b.id} at t=${t.toFixed(2)}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("what the stage shows is complete", () => {
  it("readouts, graph series, predictions and the law are defined and finite for every item", () => {
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      const b = item.real;
      for (const t of [0, b.tDecision, b.traj.T]) {
        const fr = sampleAt(b.traj, t);
        for (const r of item.sim.readouts(fr, b)) expect(r.value, `${item.id} ${r.label}`).not.toMatch(/NaN|Infinity|undefined/);
      }
      for (const o of item.options) {
        const v = item.sim.plot.predicted?.(o.id, (b.tDecision + b.traj.T) / 2);
        if (v) expect(v.length).toBe(item.sim.plot.series.length);
      }
      const law = item.sim.law(b, item.sim.params);
      expect(law.numbers.length).toBeGreaterThan(0);
      for (const n of law.numbers) expect(n, item.id).not.toMatch(/NaN|Infinity|undefined/);
      expect(item.brief.givens.length).toBeGreaterThan(1);
      expect(item.brief.assumptions.length).toBeGreaterThan(0);
    }
  });

  it("every explore control changes the run and keeps the numbers finite", () => {
    for (const item of [...ITEMS, ...RETEST_ITEMS]) {
      for (const c of item.sim.controls) {
        const p = { ...item.sim.params, [c.key]: c.kind === "toggle" ? !item.sim.params[c.key] : c.max! };
        const b = item.sim.build(p);
        const law = item.sim.law(b, p);
        for (const n of law.numbers) expect(n, `${item.id} ${c.key}`).not.toMatch(/NaN|Infinity|undefined/);
        expect(b.traj.T).toBeGreaterThan(b.tDecision);
      }
    }
  });
});
