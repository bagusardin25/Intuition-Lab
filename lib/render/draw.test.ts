import { describe, expect, it } from "vitest";
import { ITEMS } from "@/lib/data/items";
import { presentItem } from "@/lib/data/present";
import { draw, P } from "@/lib/render/draw";
import { predSeries } from "@/lib/render/plot";
import type { Item } from "@/lib/types";

/** Records every stroke with its colour and number of points, which is all these tests need from a canvas. */
function recorder() {
  const strokes: { color: string; points: number; dashed: boolean }[] = [];
  let points = 0;
  let dash: number[] = [];
  const state: Record<string, unknown> = {};
  const gradient = { addColorStop: () => {} };
  const methods: Record<string, (...a: never[]) => unknown> = {
    beginPath: () => void (points = 0),
    moveTo: () => void points++,
    lineTo: () => void points++,
    stroke: () => void strokes.push({ color: String(state.strokeStyle), points, dashed: dash.length > 0 }),
    setLineDash: (d: never) => void (dash = d),
    measureText: () => ({ width: 40 }),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
  };
  const ctx = new Proxy(state, {
    get: (t, k: string) => methods[k] ?? (k in t ? t[k] : () => {}),
    set: (t, k: string, v) => ((t[k] = v), true),
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, strokes };
}

function thumbnail(item: Item, optionId: string) {
  const { ctx, strokes } = recorder();
  draw(ctx, { item, built: item.real, t: item.real.traj.T, mode: "thumb", width: 112, height: 70, optionId });
  return {
    paths: strokes.filter((s) => s.dashed && s.points > 20 && s.color.startsWith("rgba(255,176,32")).length,
    marks: strokes.filter((s) => s.color === P.you && !s.dashed && s.points === 0).length,
  };
}

describe("option thumbnails", () => {
  it.each(ITEMS.map((i) => [i.title, i] as const))("%s: the right option is drawn like the others", (_, bank) => {
    const item = presentItem(bank, "seed");
    const drawn = item.options.map((o) => ({ id: o.id, ...thumbnail(item, o.id) }));
    for (const d of drawn) expect(d.paths, `option ${d.id}`).toBe(item.traced.length);
    expect(new Set(drawn.map((d) => d.marks)).size, JSON.stringify(drawn)).toBe(1);
  });
});

describe("prediction line in the graph", () => {
  it.each(ITEMS.map((i) => [i.title, i] as const))("%s: a right prediction lies on the real curve to the end", (_, item) => {
    const b = item.real;
    const s = predSeries(item, b, item.correctOptionId)!;
    s.v.forEach((line, k) => {
      const truth = b.traj.frames.map((f) => item.sim.plot.series[k].get(f, b));
      const lo = Math.min(...truth.filter(Number.isFinite));
      const hi = Math.max(...truth.filter(Number.isFinite));
      for (const v of line.filter(Number.isFinite)) {
        expect(v).toBeGreaterThanOrEqual(lo - 1e-6);
        expect(v).toBeLessThanOrEqual(hi + 1e-6);
      }
      expect(s.t.at(-1)).toBeCloseTo(b.traj.T, 9);
    });
  });

  it("does not halve the speed of a steady prediction at the very end of the run", () => {
    const item = ITEMS.find((i) => i.id === "spaceProbe")!;
    const s = predSeries(item, item.real, "C")!; // straight diagonal at constant speed
    for (const line of s.v) expect(line.at(-1)).toBeCloseTo(line.at(-10)!, 6);
  });
});

describe("numbers after a landing", () => {
  it("reads the last moment of the flight, so the panel agrees with the text", () => {
    const item = ITEMS.find((i) => i.id === "planeDrop")!;
    const end = item.real.traj.frames.at(-1)!;
    const read = Object.fromEntries(item.sim.readouts(end, item.real).map((r) => [r.label, r.value]));
    expect(read["gap to plane at landing"]).toBe("0.00");
    expect(read["forward vₓ at landing"]).toBe("12.00");
  });

  it("keeps the forces and the acceleration hidden while they are the question", () => {
    const item = ITEMS.find((i) => i.sim.forcesAreTheQuestion)!;
    const f = item.real.traj.frames[0];
    const open = item.sim.readouts(f, item.real).filter((r) => !r.secret).map((r) => r.label);
    expect(open).toEqual(["speed"]);
  });
});
