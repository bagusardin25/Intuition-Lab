import { describe, expect, it } from "vitest";
import { CHALLENGES } from "@/lib/data/challenges";
import { ITEMS, RETEST_ITEMS, buildWith, getItem } from "@/lib/data/items";
import { sampleAt } from "@/lib/physics/core";
import { draw, P } from "@/lib/render/draw";
import { drawPlot, predSeries } from "@/lib/render/plot";
import { CODES, type Item } from "@/lib/types";

interface TextBox {
  s: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Records every stroke with its colour and number of points, every circle, every ground line, and every text with the box it fills. */
function recorder() {
  const circles: { x: number; y: number; r: number }[] = [];
  const grounds: number[] = [];
  const strokes: { color: string; points: number; dashed: boolean }[] = [];
  const texts: TextBox[] = [];
  let points = 0;
  let from = [0, 0];
  let dash: number[] = [];
  const state: Record<string, unknown> = {};
  const size = () => Number(/([\d.]+)px/.exec(String(state.font))![1]);
  const width = (s: string) => s.length * size() * (String(state.font).includes("mono") ? 0.7 : 0.5); // as wide as the lab's fonts
  const gradient = { addColorStop: () => {} };
  const methods: Record<string, (...a: never[]) => unknown> = {
    beginPath: () => void (points = 0),
    moveTo: (x: never, y: never) => void (points++, (from = [x, y])),
    lineTo: (x: never, y: never) => {
      points++;
      if (from[0] === 0 && x > 200 && from[1] === y && !dash.length) grounds.push(y);
    },
    arc: (x: never, y: never, r: never) => void circles.push({ x, y, r }),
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
  return { ctx, strokes, circles, grounds, texts };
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
  it.each([...ITEMS, ...RETEST_ITEMS].map((i) => [i.title, i] as const))("%s: draws the right option like the others", (_, item) => {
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
  it.each([...ITEMS, ...RETEST_ITEMS].map((i) => [i.title, i] as const))("%s: every label on the finished plate can be read", (_, item) => {
    const bad = item.options.flatMap((o) => {
      const { ctx, texts } = recorder();
      draw(ctx, { item, built: item.real, t: item.real.traj.T, mode: "reveal", width, height, selectedId: o.id });
      return unreadable(texts, width, height).map((x) => `${o.id}: ${x}`);
    });
    expect(bad).toEqual([]);
  });

  it.each([...ITEMS, ...RETEST_ITEMS].map((i) => [i.title, i] as const))("%s: the ground line strikes no label through", (_, item) => {
    const bad = item.options.flatMap((o) =>
      (["decide", "run", "reveal"] as const).flatMap((mode) => {
        const { ctx, grounds, texts } = recorder();
        draw(ctx, { item, built: item.real, t: mode === "decide" ? item.real.tDecision : item.real.traj.T, mode, width, height, selectedId: o.id });
        return texts.filter((b) => b.s.length > 1 && grounds.some((y) => y > b.y0 && y < b.y1)).map((b) => `${o.id} ${mode}: ${b.s}`);
      }),
    );
    expect(bad).toEqual([]);
  });

  it.each([...ITEMS, ...RETEST_ITEMS].map((i) => [i.title, i] as const))("%s: so can the title, the legend and the axes of its graph", (_, item) => {
    const bad = item.options.flatMap((o) => {
      const { ctx, texts } = recorder();
      drawPlot(ctx, { item, built: item.real, t: item.real.traj.T, mode: "reveal", width, height: 176, selectedId: o.id });
      return unreadable(texts, width, 176).map((x) => `${o.id}: ${x}`);
    });
    expect(bad).toEqual([]);
  });
});

describe("prediction line in the graph", () => {
  it.each([...ITEMS, ...RETEST_ITEMS].map((i) => [i.title, i] as const))("%s: a right prediction lies on the real curve to the end", (_, item) => {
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

describe("the label of an explored run", () => {
  it("leaves the right half of a phone's plate to the path", () => {
    const { ctx, texts } = recorder();
    const item = getItem("brokenString");
    draw(ctx, { item, built: item.real, t: item.real.traj.T, mode: "explore", width: 339, height: 212, selectedId: null });
    expect(texts.find((x) => x.s.startsWith("EXPLORE"))!.x1).toBeLessThan(339 / 2);
  });
});

describe.each(CODES)("the plate in the challenge for %s", (code) => {
  const { itemId, key, at } = CHALLENGES[code];
  const item = getItem(itemId);
  const { min, max } = item.sim.controls.find((c) => c.key === key)!;
  const plates = [339, 776].flatMap((width) =>
    [min!, item.sim.params[key] as number, max!].map((value) => {
      const built = buildWith(item, { ...item.sim.params, [key]: value });
      const { ctx, circles, texts } = recorder();
      draw(ctx, { item, built, t: at ?? built.traj.T, mode: "explore", width, height: Math.min(430, width / 1.6), selectedId: null });
      return { name: `${width} px, ${key} ${value}`, circles, texts };
    }),
  );

  it("has no text over another text", () => {
    const over = (a: TextBox, b: TextBox) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    for (const { name, texts } of plates) expect(texts.flatMap((a, i) => texts.slice(i + 1).filter((b) => over(a, b)).map((b) => `${a.s} / ${b.s}`)), name).toEqual([]);
  });

  it("keeps the name of a ball, and what both balls do, clear of the balls", () => {
    for (const { name, circles, texts } of plates) {
      const hidden = texts.filter((b) => /^\d+ kg$|^both /.test(b.s) && circles.some((c) => Math.hypot(c.x - Math.max(b.x0, Math.min(c.x, b.x1)), c.y - Math.max(b.y0, Math.min(c.y, b.y1))) < c.r));
      expect(hidden.map((b) => b.s), name).toEqual([]);
    }
  });
});

describe("the bumper gauges", () => {
  it("read in kilonewtons in the new test too, like the graph beside them", () => {
    const gauges = (id: string) => {
      const { ctx, texts } = recorder();
      const item = getItem(id);
      draw(ctx, { item, built: item.real, t: item.real.traj.T, mode: "reveal", width: 780, height: 430 });
      return texts.map((x) => x.s).filter((s) => /\d k?N$/.test(s));
    };
    for (const id of ["cartCrash", "heavyCar"]) {
      expect(gauges(id), id).not.toEqual([]);
      expect(gauges(id).filter((s) => !s.endsWith(" kN")), id).toEqual([]);
    }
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
