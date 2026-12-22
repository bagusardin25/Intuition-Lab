import { describe, expect, it } from "vitest";
import { ITEMS } from "@/lib/data/items";
import { sampleAt } from "@/lib/physics/core";
import { draw, P } from "@/lib/render/draw";
import { drawPlot, predSeries } from "@/lib/render/plot";
import type { Item } from "@/lib/types";

interface TextBox {
  s: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Records every stroke with its colour and number of points, and every text with the box it fills. */
function recorder() {
  const strokes: { color: string; points: number; dashed: boolean }[] = [];
  const texts: TextBox[] = [];
  let points = 0;
  let dash: number[] = [];
  const state: Record<string, unknown> = {};
  const size = () => Number(/([\d.]+)px/.exec(String(state.font))![1]);
  const width = (s: string) => s.length * size() * (String(state.font).includes("mono") ? 0.7 : 0.5); // as wide as the lab's fonts
  const gradient = { addColorStop: () => {} };
  const methods: Record<string, (...a: never[]) => unknown> = {
    beginPath: () => void (points = 0),
    moveTo: () => void points++,
    lineTo: () => void points++,
    stroke: () => void strokes.push({ color: String(state.strokeStyle), points, dashed: dash.length > 0 }),
    setLineDash: (d: never) => void (dash = d),
    measureText: (s: never) => ({ width: width(s) }),
    fillText: (s: never, x: never, y: never) => {
      const x0 = x - width(s) * (state.textAlign === "right" ? 1 : state.textAlign === "center" ? 0.5 : 0);
      texts.push({ s, x0, y0: y - size() / 2, x1: x0 + width(s), y1: y + size() / 2 });
    },
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
  };
  const ctx = new Proxy(state, {
    get: (t, k: string) => methods[k] ?? (k in t ? t[k] : () => {}),
    set: (t, k: string, v) => ((t[k] = v), true),
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, strokes, texts };
}

/** How one option looks on the plate while the student is choosing it. */
function choosing(item: Item, optionId: string) {
  const { ctx, strokes } = recorder();
  draw(ctx, { item, built: item.real, t: item.real.tDecision, mode: "decide", width: 343, height: 214, selectedId: optionId });
  return {
    paths: strokes.filter((s) => s.dashed && s.points > 20 && s.color === P.you).length,
    marks: strokes.filter((s) => s.color === P.you && !s.dashed && s.points === 0).length,
  };
}

describe("the plate before the answer", () => {
  it.each(ITEMS.map((i) => [i.title, i] as const))("%s: draws the right option like the others", (_, item) => {
    const drawn = item.options.map((o) => ({ id: o.id, ...choosing(item, o.id) }));
    for (const d of drawn) expect(d.paths, `option ${d.id}`).toBe(item.traced.length);
    expect(new Set(drawn.map((d) => d.marks)).size, JSON.stringify(drawn)).toBe(1);
  });
});

/** The texts that leave the picture or run into each other. */
function unreadable(texts: TextBox[], W: number, H: number): string[] {
  const off = texts.filter((a) => a.x0 < 0 || a.y0 < 0 || a.x1 > W || a.y1 > H).map((a) => `cut off: ${a.s}`);
  const hit = texts.flatMap((a, i) =>
    texts
      .slice(i + 1)
      .filter((b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1)
      .map((b) => `${a.s} × ${b.s}`),
  );
  return [...off, ...hit];
}

// the plate on a phone of 320 and of 375 px, and on a laptop
describe.each([
  [288, 180],
  [343, 214],
  [780, 430],
])("labels at %i × %i", (width, height) => {
  it.each(ITEMS.map((i) => [i.title, i] as const))("%s: every label on the finished plate can be read", (_, item) => {
    const bad = item.options.flatMap((o) => {
      const { ctx, texts } = recorder();
      draw(ctx, { item, built: item.real, t: item.real.traj.T, mode: "reveal", width, height, selectedId: o.id });
      return unreadable(texts, width, height).map((x) => `${o.id}: ${x}`);
    });
    expect(bad).toEqual([]);
  });

  it.each(ITEMS.map((i) => [i.title, i] as const))("%s: so can the title, the legend and the axes of its graph", (_, item) => {
    const bad = item.options.flatMap((o) => {
      const { ctx, texts } = recorder();
      drawPlot(ctx, { item, built: item.real, t: item.real.traj.T, mode: "reveal", width, height: 176, selectedId: o.id });
      return unreadable(texts, width, 176).map((x) => `${o.id}: ${x}`);
    });
    expect(bad).toEqual([]);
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

  it("keeps the forward speed of the ball that rolled off the table", () => {
    const item = ITEMS.find((i) => i.id === "tableEdge")!;
    const at = (t: number) => Object.fromEntries(item.sim.readouts(sampleAt(item.real.traj, t), item.real).map((r) => [r.label, r.value]));
    expect(at(item.real.traj.T)["forward vₓ at landing"]).toBe(at(item.real.tDecision)["forward vₓ"]);
  });

  it("keeps the forces and the acceleration hidden while they are the question", () => {
    const item = ITEMS.find((i) => i.sim.forcesAreTheQuestion)!;
    const f = item.real.traj.frames[0];
    const open = item.sim.readouts(f, item.real).filter((r) => !r.secret).map((r) => r.label);
    expect(open).toEqual(["speed"]);
  });
});
