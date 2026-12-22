import { describe, expect, it } from "vitest";
import { CHALLENGES } from "@/lib/data/challenges";
import { getItem } from "@/lib/data/items";
import { forceOn, sampleAt } from "@/lib/physics/core";
import type { Built } from "@/lib/physics/models";
import { CODES, type Code, type Control, type Item } from "@/lib/types";

// The lab asks a student to make their own idea come true. That is only a fair way to show it wrong if it never can:
// here every position of the slider goes through the force model, and the idea is looked for in the run itself.

/** What happens from the decision moment on, in a simulated run or as an option draws it. */
interface Run {
  from: number;
  to: number;
  at: (t: number, body: string) => { x: number; y: number };
  /** the strongest force on the puck that points forward, in newtons */
  forward: (t: number) => number;
  /** truck on car, car on truck, in newtons */
  pushes: (t: number) => number[];
}

const simulated = (b: Built): Run => ({
  from: b.tDecision,
  to: b.traj.T,
  at: (t, body) => sampleAt(b.traj, t).b[body],
  forward: (t) => Math.max(0, ...sampleAt(b.traj, t).f.filter((f) => f.body === "puck").map((f) => f.fx)),
  pushes: (t) => ["car", "truck"].map((body) => forceOn(sampleAt(b.traj, t), body, "contact")),
});

/** The first option that follows from the idea. */
function imagined(item: Item, code: Code): Run {
  const { motion } = item.options.find((o) => o.signature.includes(code))!;
  return {
    from: item.real.tDecision,
    to: item.real.traj.T,
    at: (t, body) => motion.bodies(t).find((b) => b.id === body)!,
    forward: (t) => Math.max(0, ...(motion.arrows?.(t) ?? []).map((a) => a.fx)),
    pushes: (t) => motion.gauges!(t).map((g) => g.value),
  };
}

const times = (r: Run) => Array.from({ length: 301 }, (_, k) => r.from + ((r.to - r.from) * k) / 300);
/** How far a body gets from one instant to the next, 300 times. */
const moves = (r: Run, body: string) => {
  const spots = times(r).map((t) => r.at(t, body));
  return spots.slice(1).map((b, k) => {
    const [dx, dy] = [b.x - spots[k].x, b.y - spots[k].y];
    return { dx, dy, d: Math.hypot(dx, dy) };
  });
};

const cameTrue: Record<Code, (r: Run) => boolean> = {
  // the puck loses more than 1 % of its speed
  I3: (r) => moves(r, "puck").some((m, _, all) => m.d < 0.99 * all[0].d),
  // the direction after the snap turns by more than half a degree
  I5: (r) => moves(r, "ball").some((m, _, [first]) => Math.abs(m.dx * first.dy - m.dy * first.dx) > 0.01 * m.d * first.d),
  // it ends up straight out from where the string snapped, within 8 degrees
  CF: (r) => {
    const [start, end] = [r.at(r.from, "ball"), r.at(r.to, "ball")];
    const [dx, dy] = [end.x - start.x, end.y - start.y];
    return (dx * start.x + dy * start.y) / (Math.hypot(dx, dy) * Math.hypot(start.x, start.y)) > 0.99;
  },
  // the heavy ball gets more than 1 cm ahead
  G3: (r) => {
    const [heavy, light] = ["heavy", "light"].map((body) => moves(r, body));
    let ahead = 0;
    return heavy.some((m, k) => (ahead += light[k].dy - m.dy) > 0.01);
  },
  // a twentieth of a second after the edge it is less than 1 mm lower
  G5: (r) => r.at(r.from, "ball").y - r.at(r.from + 0.05, "ball").y < 0.001,
  AF2: (r) => times(r).some((t) => r.forward(t) > 0),
  // it moves within 1 % of the way the engine pushes, "up" the screen
  CI: (r) => moves(r, "probe").some((m) => Math.abs(m.dx) < 0.01 * m.d),
  // the truck pushes more than 1 % harder than the car
  AR1: (r) => times(r).some((t) => r.pushes(t)[0] > 1.01 * r.pushes(t)[1]),
};

const positions = (c: Control) => Array.from({ length: Math.round((c.max! - c.min!) / c.step!) + 1 }, (_, k) => Number((c.min! + k * c.step!).toFixed(4)));

describe.each(CODES)("the challenge for %s", (code) => {
  const { itemId, key } = CHALLENGES[code];
  const item = getItem(itemId);
  const slider = item.sim.controls.find((c) => c.key === key)!;

  it("does not come true at any position of its slider", () => {
    expect(slider.kind).toBe("range");
    expect(positions(slider).length).toBeGreaterThan(20);
    expect(positions(slider).filter((v) => cameTrue[code](simulated(item.sim.build({ ...item.sim.params, [key]: v }))))).toEqual([]);
  });

  it("would not be missed: the same check finds the idea in the option that draws it", () => {
    expect(cameTrue[code](imagined(item, code))).toBe(true);
  });

  it("shows a moment at which the forces in question act", () => {
    const { at } = CHALLENGES[code];
    if (code !== "AF2") return expect(at).toBeUndefined(); // the end of the run shows it all
    for (const mu of positions(slider).filter((v) => v > 0)) {
      const run = item.sim.build({ ...item.sim.params, mu });
      const friction = sampleAt(run.traj, at!).f.filter((f) => f.body === "puck" && f.fx !== 0);
      expect(friction.map((f) => f.fx < 0), `mu ${mu}`).toEqual([true]);
    }
  });

  it("runs without air resistance, and without friction on the ice unless friction is the slider", () => {
    const { drag = false, mu = 0 } = item.sim.params;
    expect([drag, mu]).toEqual([false, 0]);
    expect(key === "mu").toBe(code === "AF2");
  });
});
