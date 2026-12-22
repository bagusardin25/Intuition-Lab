// Live graph under the stage: the real quantity is drawn progressively as the run plays; the quantity the
// student's prediction implies is drawn dashed in amber, so the disagreement is visible as two curves.

import { sampleAt } from "@/lib/physics/core";
import type { Built } from "@/lib/physics/models";
import type { Item } from "@/lib/types";
import { P, type DrawMode } from "./draw";

export interface PlotOpts {
  item: Item;
  built: Built;
  t: number;
  mode: DrawMode;
  width: number;
  height: number;
  selectedId?: string | null;
  showPrediction?: boolean;
}

interface Series {
  t: number[];
  v: number[][];
}

const realCache = new WeakMap<Built, Series>();
const predCache = new WeakMap<Built, Map<string, Series>>();

function realSeries(item: Item, b: Built): Series {
  const hit = realCache.get(b);
  if (hit) return hit;
  const s: Series = { t: [], v: item.sim.plot.series.map(() => []) };
  for (const f of b.traj.frames) {
    s.t.push(f.t);
    item.sim.plot.series.forEach((se, i) => s.v[i].push(se.get(f, b)));
  }
  realCache.set(b, s);
  return s;
}

const real = (item: Item, b: Built, t: number) => {
  const f = sampleAt(b.traj, t);
  return item.sim.plot.series.map((s) => s.get(f, b));
};

export function predSeries(item: Item, b: Built, oid: string): Series | null {
  const pred = item.sim.plot.predicted;
  if (!pred) return null;
  let m = predCache.get(b);
  if (!m) predCache.set(b, (m = new Map()));
  const hit = m.get(oid);
  if (hit) return hit;
  const s: Series = { t: [], v: item.sim.plot.series.map(() => []) };
  const n = 180;
  const t0 = b.tDecision;
  const t1 = b.traj.T;
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    // the right option is the real run, so its line is read from the run itself
    const vals = oid === item.correctOptionId ? real(item, b, t) : pred(oid, t);
    if (!vals) return null;
    s.t.push(t);
    vals.forEach((v, i) => s.v[i].push(v === null ? NaN : v));
  }
  m.set(oid, s);
  return s;
}

function niceStep(range: number, target = 4) {
  const raw = range / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const r = raw / mag;
  return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
}

let FONT_MONO = "ui-monospace, monospace";
let ready = false;
function fonts() {
  if (ready || typeof document === "undefined") return;
  const mono = getComputedStyle(document.documentElement).getPropertyValue("--font-martian").trim();
  if (mono) FONT_MONO = `${mono}, ui-monospace, monospace`;
  ready = true;
}

const REAL = [P.flash, P.force];

export function drawPlot(ctx: CanvasRenderingContext2D, o: PlotOpts) {
  fonts();
  const { item, built: b, width: W, height: H, mode } = o;
  const plot = item.sim.plot;
  const exploring = mode === "explore" || b !== item.real;
  const run = realSeries(item, b);
  const T = b.traj.T;
  const tD = b.tDecision;
  const t = Math.max(0, Math.min(o.t, T));
  const predAllowed =
    !exploring &&
    !!o.selectedId &&
    (mode === "run" || mode === "reveal" ? o.showPrediction !== false : mode === "decide" && !item.sim.forcesAreTheQuestion);
  const pred = predAllowed ? predSeries(item, b, o.selectedId!) : null;
  const win = plot.window ? plot.window(b) : ([0, T] as [number, number]);

  // y range over the whole run (so the axis doesn't jump while playing) and the prediction
  let lo = 0;
  let hi = 0;
  const scan = (s: Series) =>
    s.v.forEach((arr) =>
      arr.forEach((v, i) => {
        if (!Number.isFinite(v) || s.t[i] < win[0] || s.t[i] > win[1]) return;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }),
    );
  scan(run);
  if (pred) scan(pred);
  if (hi - lo < 1e-6) {
    hi += 1;
    lo -= plot.unit === "°" ? 1 : 0;
  }
  const padY = (hi - lo) * 0.12;
  lo -= lo < 0 ? padY : 0;
  hi += padY;

  const L = 46;
  const R = 12;
  let legend: { label: string; color: string; dash: number[] }[] = plot.series.map((s, i) => ({ label: s.label, color: REAL[i], dash: [] }));
  if (pred) legend.push({ label: "your prediction", color: P.you, dash: [5, 3] });
  const title = `${plot.title.toUpperCase()}  (${plot.unit})`;
  ctx.font = `600 10px ${FONT_MONO}`;
  const titleW = ctx.measureText(title).width;
  ctx.font = `500 9.5px ${FONT_MONO}`;
  const legendW = () => legend.reduce((a, g) => a + ctx.measureText(g.label).width + 32, -12);
  // On a phone the legend gets a row of its own instead of running into the title. There is no room in it for the
  // prediction, which is in the key under the graph as well.
  const stacked = L + titleW + 16 + legendW() > W - R;
  if (stacked) legend = legend.filter((g) => g.color !== P.you);
  const x0 = stacked ? 12 : L;
  const Tp = stacked ? 45 : 30;
  const B = 22;
  const px = (tt: number) => L + ((tt - win[0]) / (win[1] - win[0])) * (W - L - R);
  const py = (v: number) => Tp + (1 - (v - lo) / (hi - lo)) * (H - Tp - B);

  ctx.fillStyle = P.stage;
  ctx.fillRect(0, 0, W, H);

  // grid + ticks
  ctx.font = `500 9px ${FONT_MONO}`;
  ctx.textBaseline = "middle";
  const step = niceStep(hi - lo);
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
    const y = py(v);
    ctx.strokeStyle = Math.abs(v) < 1e-9 ? P.line2 : P.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L, y);
    ctx.lineTo(W - R, y);
    ctx.stroke();
    ctx.fillStyle = P.text;
    ctx.textAlign = "right";
    const dec = step < 0.1 ? 2 : step < 1 ? 1 : 0;
    ctx.fillText(`${(Math.abs(v) < 1e-9 ? 0 : v).toFixed(dec)}`, L - 6, y);
  }
  const tStep = niceStep(win[1] - win[0], 5);
  ctx.textAlign = "center";
  for (let tt = Math.ceil(win[0] / tStep) * tStep; tt <= win[1] + 1e-9; tt += tStep) {
    ctx.fillStyle = P.text;
    if (px(tt) < W - R - 50) ctx.fillText(`${tt.toFixed(tStep < 0.1 ? 2 : tStep < 1 ? 1 : 0)}`, px(tt), H - 10);
  }
  ctx.textAlign = "right";
  ctx.fillText("t (s)", W - R, H - 10);

  // title + legend
  ctx.textAlign = "left";
  ctx.fillStyle = P.text2;
  ctx.font = `600 10px ${FONT_MONO}`;
  ctx.fillText(title, x0, 13);
  const ly = stacked ? 29 : 13;
  ctx.font = `500 9.5px ${FONT_MONO}`;
  let lx = stacked ? x0 + legendW() : W - R;
  for (let i = legend.length - 1; i >= 0; i--) {
    const g = legend[i];
    const w = ctx.measureText(g.label).width;
    ctx.fillStyle = P.text;
    ctx.textAlign = "right";
    ctx.fillText(g.label, lx, ly);
    lx -= w + 6;
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 2;
    ctx.setLineDash(g.dash);
    ctx.beginPath();
    ctx.moveTo(lx - 14, ly);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.setLineDash([]);
    lx -= 26;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(L, Tp - 4, W - L - R, H - Tp - B + 8);
  ctx.clip();

  // decision marker
  if (!exploring && tD > win[0] && tD < win[1]) {
    ctx.strokeStyle = "rgba(255,176,32,0.35)";
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(px(tD), Tp);
    ctx.lineTo(px(tD), H - B);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // prediction (full, dashed)
  if (pred) {
    pred.v.forEach((arr, i) => {
      ctx.strokeStyle = P.you;
      ctx.lineWidth = 2;
      ctx.setLineDash(i === 0 ? [6, 4] : [2, 3]);
      line(ctx, pred.t, arr, px, py, Infinity);
    });
    ctx.setLineDash([]);
  }

  // reality (progressive). Draw the second series first and wider so identical curves stay visible.
  for (let i = run.v.length - 1; i >= 0; i--) {
    ctx.strokeStyle = REAL[i];
    ctx.lineWidth = i === 0 ? 2 : 4;
    ctx.globalAlpha = i === 0 ? 1 : 0.85;
    line(ctx, run.t, run.v[i], px, py, t);
    ctx.globalAlpha = 1;
  }

  // playhead
  if (t >= win[0] && t <= win[1]) {
    ctx.strokeStyle = "rgba(246,243,234,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px(t), Tp);
    ctx.lineTo(px(t), H - B);
    ctx.stroke();
  }
  ctx.restore();
}

function line(ctx: CanvasRenderingContext2D, ts: number[], vs: number[], px: (t: number) => number, py: (v: number) => number, upTo: number) {
  let open = false;
  ctx.beginPath();
  for (let k = 0; k < ts.length; k++) {
    if (ts[k] > upTo + 1e-9) break;
    const v = vs[k];
    if (!Number.isFinite(v)) {
      open = false;
      continue;
    }
    if (!open) {
      ctx.moveTo(px(ts[k]), py(v));
      open = true;
    } else ctx.lineTo(px(ts[k]), py(v));
  }
  ctx.stroke();
}
