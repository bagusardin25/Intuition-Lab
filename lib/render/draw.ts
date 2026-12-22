// Canvas renderer for the simulations — "Strobe Plate": every stage is a black photographic plate on which
// motion is recorded as multiple flash exposures, the way Edgerton photographed it. Pure drawing, no React.
// World units are metres with y up. Colours: flash white = what really happens, sodium amber = the student's
// prediction, blue = forces.

import { eventOf, sampleAt, speed, type Force, type Frame } from "@/lib/physics/core";
import type { Built, SceneSpec } from "@/lib/physics/models";
import type { Arrow, BodyState, Gauge, Item, ItemOption, Link, World } from "@/lib/types";

export const P = {
  stage: "#0F0E0C",
  stage2: "#171512",
  line: "#34312C",
  line2: "#4A463F",
  text: "#8E8A80",
  text2: "#B9B4A8",
  flash: "#F6F3EA",
  you: "#FFB020",
  force: "#7FB2FF",
  metre: "#E9DFC4",
};

export type DrawMode = "setup" | "decide" | "run" | "reveal" | "explore";

let FONT_SANS = "system-ui, sans-serif";
let FONT_MONO = "ui-monospace, monospace";
let fontsReady = false;
/** Canvas cannot resolve CSS variables, so read the next/font families once from the document. */
export function initCanvasFonts() {
  if (fontsReady || typeof document === "undefined") return;
  const cs = getComputedStyle(document.documentElement);
  const sans = cs.getPropertyValue("--font-archivo").trim();
  const mono = cs.getPropertyValue("--font-martian").trim();
  if (sans) FONT_SANS = `${sans}, system-ui, sans-serif`;
  if (mono) FONT_MONO = `${mono}, ui-monospace, monospace`;
  fontsReady = true;
}

export interface DrawOpts {
  item: Item;
  /** the real run being shown (default parameters, or explore parameters) */
  built: Built;
  t: number;
  mode: DrawMode;
  width: number;
  height: number;
  hoverId?: string | null;
  /** the student's prediction */
  selectedId?: string | null;
  /** reveal: draw the prediction ghost (default true) */
  showPrediction?: boolean;
  /** e.g. "SLOW MOTION ×0.12" */
  rateLabel?: string | null;
  /** explore: the scene label for the ice, e.g. "μ = 0.05" */
  note?: string;
}

interface Tx {
  sx: (x: number) => number;
  sy: (y: number) => number;
  s: number;
}

function makeTx(w: World, W: number, H: number, pad: number): Tx {
  const s = Math.min((W - 2 * pad) / (w.xMax - w.xMin), (H - 2 * pad) / (w.yMax - w.yMin));
  const ox = (W - (w.xMax - w.xMin) * s) / 2 - w.xMin * s;
  const oy = (H - (w.yMax - w.yMin) * s) / 2 - w.yMin * s;
  return { sx: (x) => ox + x * s, sy: (y) => H - (oy + y * s), s };
}

const opById = (item: Item, id?: string | null) => item.options.find((o) => o.id === id);

// --- per-run caches --------------------------------------------------------------------------------

interface RunInfo {
  world: World;
  maxF: number;
  maxV: number;
}
const runCache = new WeakMap<Built, RunInfo>();

/** World that fits the scene and the whole real run (used when explore parameters change the motion). */
function runInfo(item: Item, b: Built): RunInfo {
  const hit = runCache.get(b);
  if (hit) return hit;
  let { xMin, xMax, yMin, yMax } = item.world;
  let maxF = 1e-9;
  let maxV = 1e-9;
  const hidden = new Set(["hold"]);
  for (const f of b.traj.frames) {
    for (const [id, k] of Object.entries(f.b)) {
      const s = b.shapes[id];
      const ext = Math.max(s?.r ?? 0, (s?.w ?? 0) / 2, (s?.h ?? 0) / 2) + 0.1;
      xMin = Math.min(xMin, k.x - ext);
      xMax = Math.max(xMax, k.x + ext);
      yMin = Math.min(yMin, k.y - ext);
      yMax = Math.max(yMax, k.y + ext);
      if (item.sim.velocity.includes(id)) maxV = Math.max(maxV, speed(k));
    }
    for (const fo of f.f) if (!hidden.has(fo.kind)) maxF = Math.max(maxF, Math.hypot(fo.fx, fo.fy));
  }
  const info = { world: { xMin, xMax, yMin, yMax }, maxF, maxV };
  runCache.set(b, info);
  return info;
}

// --- texture: grain and vignette ---------------------------------------------------------------------

let grain: HTMLCanvasElement | null = null;
function grainTile(): HTMLCanvasElement | null {
  if (grain || typeof document === "undefined") return grain;
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const g = c.getContext("2d");
  if (!g) return null;
  const img = g.createImageData(160, 160);
  let seed = 1234567;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const v = seed % 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grain = c;
  return c;
}

function plate(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = P.stage;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.1, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  g.addColorStop(0, "rgba(40, 37, 32, 0.55)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function finish(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const tile = grainTile();
  if (tile) {
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.globalCompositeOperation = "screen";
    const pat = ctx.createPattern(tile, "repeat");
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

// --- primitives ----------------------------------------------------------------------------------------

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color = P.text, size = 10, align: CanvasTextAlign = "left", weight = 500) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT_MONO}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

// What one draw() call has already put on the plate. A new label takes the first of its spots that covers none of it,
// or else the one that covers least.
type Box = [x0: number, y0: number, x1: number, y1: number];
let placed: Box[] = [];
let plateW = Infinity;
let plateH = Infinity;
const onPhone = () => plateW < 520; // room for the names of things, not for every number
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function take(spots: Box[]): Box {
  const covers = (b: Box) =>
    placed.reduce((sum, p) => sum + Math.max(0, Math.min(p[2], b[2]) - Math.max(p[0], b[0])) * Math.max(0, Math.min(p[3], b[3]) - Math.max(p[1], b[1])), 0);
  const best = spots.reduce((a, b) => (covers(b) < covers(a) ? b : a));
  placed.push(best);
  return best;
}

/** A label at (x, y) or (orX, y), or as near above or below as there is room. `dir` is the side it tries first: 1 = below. */
function label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, size = 10, align: CanvasTextAlign = "left", dir: 1 | -1 = 1, orX = x) {
  ctx.font = `500 ${size}px ${FONT_MONO}`;
  const w = ctx.measureText(s).width;
  const half = size / 2 + 1;
  const spots = Array.from({ length: 31 }, (_, k) => y + dir * 4 * (k % 2 ? (k + 1) / 2 : -k / 2)).flatMap((at) =>
    [x, orX].map((side): Box => {
      const x0 = clamp(align === "left" ? side : align === "right" ? side - w : side - w / 2, 6, plateW - 6 - w);
      const mid = clamp(at, half, plateH - half);
      return [x0 - 2, mid - half, x0 + w + 2, mid + half];
    }),
  );
  const [x0, y0] = take(spots);
  text(ctx, s, x0 + 2, y0 + half, color, size);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function strokePts(ctx: CanvasRenderingContext2D, tx: Tx, pts: { x: number; y: number }[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(tx.sx(pts[0].x), tx.sy(pts[0].y));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(tx.sx(pts[i].x), tx.sy(pts[i].y));
  ctx.stroke();
}

function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width: number, head: number) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 3) return;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - Math.cos(ang) * head * 0.6, y1 - Math.sin(ang) * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(ang - 0.42), y1 - head * Math.sin(ang - 0.42));
  ctx.lineTo(x1 - head * Math.cos(ang + 0.42), y1 - head * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();
  ctx.lineCap = "butt";
}

// --- scenes ---------------------------------------------------------------------------------------------

function groundLine(ctx: CanvasRenderingContext2D, tx: Tx, W: number) {
  const y = tx.sy(0);
  placed.push([0, y - 1, W, y + 9]);
  ctx.strokeStyle = P.line2;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(W, y);
  ctx.stroke();
  ctx.strokeStyle = P.line;
  ctx.lineWidth = 1;
  for (let x = -8; x < W + 8; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x - 7, y + 8);
    ctx.stroke();
  }
}

function drawScene(ctx: CanvasRenderingContext2D, tx: Tx, sc: SceneSpec, W: number, H: number, note?: string) {
  switch (sc.kind) {
    case "tables": {
      groundLine(ctx, tx, W);
      for (const tb of sc.tables) {
        const top = tx.sy(tb.top);
        const thick = Math.max(3, 0.045 * tx.s);
        const x0 = tx.sx(tb.x0);
        const x1 = tx.sx(tb.x1);
        ctx.fillStyle = P.stage2;
        ctx.strokeStyle = P.line2;
        ctx.lineWidth = 1.25;
        ctx.fillRect(x0, top, x1 - x0, thick);
        ctx.strokeRect(x0, top, x1 - x0, thick);
        const legW = Math.max(2, 0.035 * tx.s);
        for (const lx of [tb.x0 + 0.1, tb.x1 - 0.1]) {
          ctx.fillRect(tx.sx(lx) - legW / 2, top + thick, legW, tx.sy(0) - top - thick);
          ctx.strokeRect(tx.sx(lx) - legW / 2, top + thick, legW, tx.sy(0) - top - thick);
        }
        // height dimension line
        const dx = x0 - 14;
        ctx.strokeStyle = P.line2;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(dx, top);
        ctx.lineTo(dx, tx.sy(0));
        ctx.stroke();
        ctx.setLineDash([]);
        if (dx > 52 && !onPhone()) label(ctx, `${tb.top.toFixed(2)} m`, dx - 5, (top + tx.sy(0)) / 2, P.text, 10, "right");
      }
      break;
    }
    case "sky":
    case "road":
      groundLine(ctx, tx, W);
      if (sc.kind === "road") {
        ctx.strokeStyle = P.line;
        ctx.setLineDash([14, 12]);
        ctx.beginPath();
        ctx.moveTo(0, tx.sy(0) + 14);
        ctx.lineTo(W, tx.sy(0) + 14);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      break;
    case "tower": {
      groundLine(ctx, tx, W);
      ctx.strokeStyle = P.line2;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(tx.sx(-2.4), tx.sy(sc.H));
      ctx.lineTo(tx.sx(2.4), tx.sy(sc.H));
      ctx.stroke();
      const x = tx.sx(-3.4);
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(x, tx.sy(sc.H));
      ctx.lineTo(x, tx.sy(0));
      ctx.stroke();
      ctx.setLineDash([]);
      label(ctx, `${sc.H} m`, x - 6, tx.sy(sc.H / 2), P.text, 10, "right");
      break;
    }
    case "pivot": {
      ctx.strokeStyle = P.line;
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(tx.sx(0), tx.sy(0), tx.s * sc.R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = P.text2;
      ctx.beginPath();
      ctx.arc(tx.sx(0), tx.sy(0), 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "pendulum": {
      groundLine(ctx, tx, W);
      ctx.strokeStyle = P.line2;
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(tx.sx(0), tx.sy(sc.y), tx.s * sc.L, Math.PI / 2 - sc.swing, Math.PI / 2 + sc.swing);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(tx.sx(-0.35), tx.sy(sc.y));
      ctx.lineTo(tx.sx(0.35), tx.sy(sc.y));
      ctx.stroke();
      ctx.fillStyle = P.text2;
      ctx.beginPath();
      ctx.arc(tx.sx(0), tx.sy(sc.y), 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "tube": {
      ctx.fillStyle = P.stage2;
      ctx.strokeStyle = P.line2;
      ctx.lineWidth = 1.25;
      const cx = tx.sx(0);
      const cy = tx.sy(0);
      ctx.beginPath();
      ctx.arc(cx, cy, tx.s * (sc.R + 0.13), 0, Math.PI, false);
      ctx.arc(cx, cy, tx.s * (sc.R - 0.13), Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "ice": {
      const x0 = tx.sx(sc.x0);
      const x1 = tx.sx(sc.x1);
      const y0 = tx.sy(sc.y1);
      const y1 = tx.sy(sc.y0);
      ctx.fillStyle = "rgba(127, 178, 255, 0.035)";
      ctx.strokeStyle = P.line2;
      ctx.lineWidth = 1;
      roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 14);
      ctx.fill();
      ctx.stroke();
      label(ctx, note ?? "ice · μ = 0", x0 + 12, y1 - 12, P.text, 10);
      break;
    }
    case "space": {
      let seed = 7;
      const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 70; i++) {
        const x = rnd() * W;
        const y = rnd() * H;
        const big = rnd() > 0.88;
        ctx.fillStyle = big ? "rgba(246,243,234,0.55)" : "rgba(246,243,234,0.22)";
        ctx.beginPath();
        ctx.arc(x, y, big ? 1.3 : 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }
}

const stickLength = (tx: Tx) => [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((n) => n * tx.s >= 70) ?? 50;

/** A metre stick in frame — so every distance on the plate can be read off it. */
function metreStick(ctx: CanvasRenderingContext2D, tx: Tx, W: number, H: number) {
  const L = stickLength(tx);
  const px = L * tx.s;
  const x1 = W - 16;
  const x0 = x1 - px;
  const y = H - 16;
  ctx.fillStyle = P.metre;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(x0, y - 5, px, 5);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = P.stage;
  ctx.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    const x = x0 + (px * i) / 10;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x, y - (i === 5 ? 1 : 3));
    ctx.stroke();
  }
  text(ctx, L >= 1 ? `${L} m` : `${Math.round(L * 100)} cm`, x0 - 6, y - 2.5, P.text2, 10, "right");
}

// --- bodies -----------------------------------------------------------------------------------------------

type Style = "real" | "ghost" | "exposure" | "ghostExposure";

/** `beside`: the name of a ball stands beside it, not above it. */
function drawBody(ctx: CanvasRenderingContext2D, tx: Tx, b: BodyState, style: Style, alpha = 1, beside = false) {
  const x = tx.sx(b.x);
  const y = tx.sy(b.y);
  const isGhost = style === "ghost" || style === "ghostExposure";
  const col = isGhost ? P.you : P.flash;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = isGhost ? 1.75 : 1.25;
  if (style === "real" || style === "exposure") {
    ctx.shadowColor = "rgba(246, 243, 234, 0.75)";
    ctx.shadowBlur = style === "real" ? 14 : 7;
  }
  switch (b.shape) {
    case "ball":
    case "puck": {
      const r = Math.max(3.5, (b.r ?? 0.1) * tx.s);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (isGhost) {
        if (style === "ghost") {
          ctx.fillStyle = "rgba(255, 176, 32, 0.16)";
          ctx.fill();
        }
        ctx.stroke();
      } else ctx.fill();
      if (b.shape === "puck" && style === "real") {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = P.stage;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (b.label && style === "real") {
        ctx.shadowBlur = 0;
        if (beside) label(ctx, b.label, x + r + 6, y, P.text2, 10, "left", -1);
        else label(ctx, b.label, x, y - r - 11, P.text2, 10, "center", -1);
      }
      break;
    }
    case "box": {
      const w = (b.w ?? 1) * tx.s;
      const h = (b.h ?? 1) * tx.s;
      const isVehicle = b.id === "truck" || b.id === "car";
      roundRect(ctx, x - w / 2, y - h / 2, w, h, Math.min(5, h / 4));
      if (isVehicle) {
        ctx.fillStyle = isGhost ? "rgba(255,176,32,0.08)" : P.stage2;
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        const wr = Math.max(2.5, 0.12 * tx.s);
        ctx.fillStyle = col;
        for (const fx of [-0.3, 0.3]) {
          ctx.beginPath();
          ctx.arc(x + fx * w, y + h / 2, wr, 0, Math.PI * 2);
          ctx.fill();
        }
        if (b.label && w > 40 && !isGhost) label(ctx, b.label, x, y - h / 2 - 11, P.text2, 10, "center", -1);
      } else if (isGhost) ctx.stroke();
      else ctx.fill();
      break;
    }
    case "plane": {
      const w = (b.w ?? 6) * tx.s;
      const h = (b.h ?? 1.6) * tx.s;
      ctx.shadowBlur = 0;
      ctx.fillStyle = P.stage2;
      ctx.beginPath();
      ctx.ellipse(x, y, w / 2, h / 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + 2, y - h / 6);
      ctx.lineTo(x - w / 2 - 2, y - h * 0.75);
      ctx.lineTo(x - w / 2 + w * 0.16, y - h / 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - w * 0.05, y);
      ctx.lineTo(x - w * 0.18, y + h * 0.55);
      ctx.lineTo(x + w * 0.08, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "probe": {
      const r = Math.max(5, (b.r ?? 0.2) * tx.s);
      if (b.active && (style === "real" || style === "ghost")) {
        // exhaust plume opposite to the thrust ('up' the screen → plume points down)
        ctx.save();
        ctx.shadowBlur = 0;
        const g = ctx.createLinearGradient(x, y + r, x, y + r * 3.2);
        g.addColorStop(0, isGhost ? "rgba(255,176,32,0.7)" : "rgba(170,205,255,0.95)");
        g.addColorStop(1, "rgba(127,178,255,0)");
        ctx.fillStyle = g;
        const flick = 0.85 + 0.15 * Math.sin(performance.now() / 45);
        ctx.beginPath();
        ctx.moveTo(x - r * 0.45, y + r * 0.8);
        ctx.lineTo(x + r * 0.45, y + r * 0.8);
        ctx.lineTo(x, y + r * (1 + 2.2 * flick));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (isGhost) ctx.stroke();
      else ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(x - r * 2.2, y);
      ctx.lineTo(x - r, y);
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + r * 2.2, y);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawLinks(ctx: CanvasRenderingContext2D, tx: Tx, links: Link[]) {
  ctx.strokeStyle = "rgba(246, 243, 234, 0.7)";
  ctx.lineWidth = 1.25;
  for (const l of links) {
    ctx.beginPath();
    ctx.moveTo(tx.sx(l.x1), tx.sy(l.y1));
    ctx.lineTo(tx.sx(l.x2), tx.sy(l.y2));
    ctx.stroke();
  }
}

// --- vectors ----------------------------------------------------------------------------------------------

function vectorLen(info: RunInfo, tx: Tx) {
  const w = info.world;
  return 0.26 * Math.min(w.xMax - w.xMin, w.yMax - w.yMin) * tx.s; // px for the largest value in the run
}

function forceVectors(ctx: CanvasRenderingContext2D, tx: Tx, fr: Frame, info: RunInfo, W: number, H: number, bodies: BodyState[]) {
  const Lmax = vectorLen(info, tx);
  // group by body so labels of opposite forces don't collide
  for (const f of fr.f) {
    const mag = Math.hypot(f.fx, f.fy);
    if (mag < info.maxF * 0.004) continue;
    const k = fr.b[f.body];
    if (!k) continue;
    const box = bodies.find((bb) => bb.id === f.body);
    const x0 = tx.sx(k.x);
    // the road pushes on the tyres: draw that force where it acts, at the bottom of the vehicle
    const y0 = f.kind === "drive" && box?.h ? tx.sy(k.y - box.h / 2) + 2 : tx.sy(k.y);
    const ux = f.fx / mag;
    const uy = -f.fy / mag;
    // keep the arrow head on the plate (the printed value stays exact)
    const L = Math.max(10, Math.min((mag / info.maxF) * Lmax, roomFor(x0, y0, ux, uy, W, H)));
    const x1 = x0 + ux * L;
    const y1 = y0 + uy * L;
    const isHold = f.kind === "hold";
    arrow(ctx, x0, y0, x1, y1, isHold ? "rgba(127,178,255,0.55)" : P.force, 2.25, 8);
    const side = tx.sx(k.x + ((box?.w ?? 0) / 2) * Math.sign(f.fx)); // the name stands beside a vehicle, not on it
    forceLabel(ctx, f, f.kind === "drive" ? x1 : f.fx > 0 ? Math.max(x1, side) : Math.min(x1, side), Math.max(16, Math.min(H - 10, y1)), mag);
  }
}

function forceLabel(ctx: CanvasRenderingContext2D, f: Force, x1: number, y1: number, mag: number) {
  const vertical = Math.abs(f.fy) > Math.abs(f.fx);
  const val = mag >= 1000 ? `${(mag / 1000).toFixed(1)} kN` : mag >= 10 ? `${mag.toFixed(0)} N` : `${mag.toFixed(2)} N`;
  const s = `${f.label} ${val}`;
  if (f.kind === "drive") label(ctx, s, x1 + (f.fx > 0 ? -4 : 4), y1 + 16, P.force, 10, f.fx > 0 ? "right" : "left"); // under the road line
  else if (vertical) label(ctx, s, x1 + 8, y1 + (f.fy > 0 ? -2 : 2), P.force, 10, "left");
  else label(ctx, s, x1 + (f.fx > 0 ? 6 : -6), y1 - 10, P.force, 10, f.fx > 0 ? "left" : "right");
}

/** Longest length (px) an arrow from (x0, y0) along unit (ux, uy) can have and still end inside the plate. */
function roomFor(x0: number, y0: number, ux: number, uy: number, W: number, H: number, m = 10) {
  const rx = ux > 1e-9 ? (W - m - x0) / ux : ux < -1e-9 ? (x0 - m) / -ux : Infinity;
  const ry = uy > 1e-9 ? (H - m - y0) / uy : uy < -1e-9 ? (y0 - m) / -uy : Infinity;
  return Math.min(rx, ry);
}

function velocityVectors(ctx: CanvasRenderingContext2D, tx: Tx, fr: Frame, ids: string[], info: RunInfo, W: number, H: number, bodies: BodyState[]) {
  const Lmax = vectorLen(info, tx) * 0.9;
  for (const id of ids) {
    const k = fr.b[id];
    if (!k || k.resting) continue;
    const v = speed(k);
    if (v < info.maxV * 0.02) continue;
    const box = bodies.find((bb) => bb.id === id);
    const x0 = tx.sx(k.x);
    // vehicles (boxes) carry their velocity arrow above the roof, so it never runs into the other vehicle
    const y0 = box?.h ? tx.sy(k.y + box.h / 2) - 30 : tx.sy(k.y);
    const L = Math.max(10, Math.min((v / info.maxV) * Lmax, roomFor(x0, y0, k.vx / v, -k.vy / v, W, H)));
    const x1 = x0 + (k.vx / v) * L;
    const y1 = y0 - (k.vy / v) * L;
    arrow(ctx, x0, y0, x1, y1, "rgba(246,243,234,0.85)", 1.5, 7);
    if (!(box?.h && onPhone())) {
      const right = k.vx >= 0 && x1 + 64 < W; // flip the label inside when the arrow reaches the edge
      const flipped = !right && k.vx >= 0;
      const ly = Math.max(14, Math.min(H - 8, flipped ? y1 + (box?.h ? -10 : 14) : y1 + (k.vy > 0 ? -8 : 8)));
      label(ctx, `v ${v.toFixed(2)}`, x1 + (right ? 6 : -6), ly, P.text2, 10, right ? "left" : "right", box?.h ? -1 : 1);
    }
  }
}

function claimedArrows(ctx: CanvasRenderingContext2D, tx: Tx, arrows: Arrow[], bodies: BodyState[]) {
  for (const a of arrows) {
    const b = bodies.find((bb) => bb.id === a.bodyId);
    if (!b) continue;
    const mag = Math.hypot(a.fx, a.fy);
    if (mag < 1e-9) continue;
    const L = 110 * Math.min(1.2, mag / 0.1);
    const x0 = tx.sx(b.x) + (b.r ?? 0.1) * tx.s + 3;
    const y0 = tx.sy(b.y);
    const x1 = x0 + (a.fx / mag) * L;
    const y1 = y0 - (a.fy / mag) * L;
    ctx.setLineDash([6, 4]);
    arrow(ctx, x0, y0, x1, y1, P.you, 2.25, 8);
    ctx.setLineDash([]);
    label(ctx, `${a.label} (your claim)`, (x0 + x1) / 2, y0 - 14, P.you, 10, "center", -1);
  }
}

// --- gauges (bumper force sensors) ---------------------------------------------------------------------

function drawGauges(ctx: CanvasRenderingContext2D, W: number, real: Gauge[] | null, ghost: Gauge[] | null, unitKN: boolean) {
  const list = real ?? ghost;
  if (!list) return;
  const x = 18;
  const top = onPhone() ? 40 : 46;
  const bw = Math.min(300, W - 36);
  const gap = onPhone() ? 30 : 38;
  const bh = 9;
  placed.push([x, top - 16, x + bw, top + gap + bh + 4]);
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    const y = top + i * gap;
    text(ctx, `F ${g.label}`, x, y - 9, P.text2, 10);
    if (real) {
      const v = real[i].value;
      const pk = real[i].peak ?? 0;
      const f = (n: number) => (unitKN ? `${(n / 1000).toFixed(1)} kN` : `${n.toFixed(0)} N`);
      text(ctx, pk > v * 1.02 ? `${f(v)} · peak ${f(pk)}` : f(v), x + bw, y - 9, P.flash, 10, "right", 600);
    }
    ctx.fillStyle = P.line;
    roundRect(ctx, x, y, bw, bh, bh / 2);
    ctx.fill();
    if (real) {
      const w = Math.max(0, Math.min(1, real[i].value / real[i].max)) * bw;
      if (w > 0.5) {
        ctx.save();
        ctx.shadowColor = "rgba(246,243,234,0.6)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = P.flash;
        roundRect(ctx, x, y, w, bh, bh / 2);
        ctx.fill();
        ctx.restore();
      }
      const pk = real[i].peak;
      if (pk && pk > 0) {
        const px = x + Math.max(0, Math.min(1, pk / real[i].max)) * bw;
        ctx.fillStyle = P.flash;
        ctx.fillRect(px - 1, y - 3, 2, bh + 6);
      }
    }
    if (ghost) {
      const w = Math.max(0, Math.min(1, ghost[i].value / ghost[i].max)) * bw;
      ctx.strokeStyle = P.you;
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, Math.max(w, bh), bh, bh / 2);
      ctx.stroke();
      ctx.fillStyle = P.you;
      ctx.fillRect(x + w - 1, y - 4, 2.5, bh + 8);
    }
  }
}

// --- sampling helpers --------------------------------------------------------------------------------------

function pathOf(o: ItemOption, id: string, t0: number, t1: number, n = 120) {
  const pts: { x: number; y: number }[] = [];
  if (t1 <= t0) return pts;
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    const b = o.motion.bodies(t).find((bb) => bb.id === id);
    if (b) pts.push({ x: b.x, y: b.y });
  }
  return pts;
}

function realPath(b: Built, id: string, t0: number, t1: number) {
  const pts: { x: number; y: number }[] = [];
  for (const f of b.traj.frames) {
    if (f.t < t0) continue;
    if (f.t > t1) break;
    pts.push({ x: f.b[id].x, y: f.b[id].y });
  }
  const end = sampleAt(b.traj, t1).b[id];
  pts.push({ x: end.x, y: end.y });
  return pts;
}

function bodiesOfRun(b: Built, t: number): BodyState[] {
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

function realGauges(item: Item, b: Built, t: number): Gauge[] | null {
  const real = opById(item, item.correctOptionId)!;
  if (!real.motion.gauges) return null;
  if (b === item.real) return real.motion.gauges(t);
  // explore run: read the contact forces directly
  let pk = 0;
  for (const f of b.traj.frames) pk = Math.max(pk, contact(f, "car"));
  const fr = sampleAt(b.traj, t);
  let sofar = 0;
  for (const f of b.traj.frames) {
    if (f.t > t) break;
    sofar = Math.max(sofar, contact(f, "car"));
  }
  return [
    { label: "truck → car", value: contact(fr, "car"), max: pk * 1.25, peak: sofar },
    { label: "car → truck", value: contact(fr, "truck"), max: pk * 1.25, peak: sofar },
  ];
}

const contact = (f: Frame, body: string) => f.f.filter((x) => x.body === body && x.kind === "contact").reduce((s, x) => s + Math.abs(x.fx), 0);

function stick(ctx: CanvasRenderingContext2D, tx: Tx, b: Built, t: number) {
  const s = eventOf(b.traj, "hitStart");
  const e = eventOf(b.traj, "hitEnd");
  if (!s || !e || t > e.t + 0.25 || t < s.t - 0.25) return;
  const puck = sampleAt(b.traj, Math.min(t, e.t)).b.puck;
  const r = 0.14;
  let gap: number;
  if (t < s.t) gap = ((s.t - t) / 0.25) * 0.6;
  else if (t <= e.t) gap = 0;
  else gap = ((t - e.t) / 0.25) * 0.6;
  const xr = tx.sx(puck.x - r - gap);
  const y = tx.sy(puck.y);
  ctx.save();
  ctx.strokeStyle = "rgba(233, 223, 196, 0.85)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(xr - 1.1 * tx.s, y + 0.5 * tx.s);
  ctx.lineTo(xr - 0.12 * tx.s, y + 0.06 * tx.s);
  ctx.lineTo(xr, y - 0.12 * tx.s);
  ctx.stroke();
  ctx.restore();
}

// --- events ---------------------------------------------------------------------------------------------

const PINNED = new Set(["snap", "exit", "leave", "land", "release", "thrustOn", "thrustOff", "hitEnd", "stop"]);

function eventMarks(ctx: CanvasRenderingContext2D, tx: Tx, item: Item, b: Built, t: number) {
  const seen = new Set<string>();
  const labelled: { kind: string; t: number; x: number; y: number; beside: number; label: string; both?: number }[] = [];
  for (const e of b.traj.events) {
    if (e.t > t + 1e-9 || e.x === undefined || e.y === undefined) continue;
    const dt = t - e.t;
    const x = tx.sx(e.x);
    const y = tx.sy(e.y);
    // flash ring, a few hundred ms after the event
    const life = 0.35 * item.timeScale;
    if (dt < life) {
      const k = dt / life;
      ctx.save();
      ctx.strokeStyle = `rgba(246, 243, 234, ${0.9 * (1 - k)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 6 + k * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (!PINNED.has(e.kind) || !e.label) continue;
    if (e.body && item.traced.length && !item.traced.includes(e.body) && e.kind !== "contactStart") continue;
    const key = `${e.kind}:${e.body}`;
    if (seen.has(key)) continue;
    seen.add(key);
    ctx.fillStyle = P.text2;
    ctx.fillRect(x - 3.5, y - 0.5, 7, 1);
    ctx.fillRect(x - 0.5, y - 3.5, 1, 7);
    const beside = x + Math.max(8, (b.shapes[e.body ?? ""]?.r ?? 0) * tx.s + 6);
    // a second body doing the same thing at the same instant (e.g. both balls land) shares one label, beside either of them
    const twin = labelled.find((l) => l.kind === e.kind && Math.abs(l.t - e.t) < 5e-4 && Math.hypot(l.x - x, l.y - y) < 220);
    if (twin) twin.both = beside;
    else labelled.push({ kind: e.kind, t: e.t, x, y, beside, label: e.label });
  }
  for (const l of labelled) {
    const s = l.both ? `both ${l.kind === "land" ? "land together" : l.label.replace(/s\b/, "")}` : l.label; // "both leave the table"
    // a landing is labelled with the fall time, the number the explanation uses (the clock also counts the run-up)
    const when = l.kind === "land" ? `fell for ${(l.t - b.tDecision).toFixed(2)} s` : `${l.t.toFixed(2)} s`;
    label(ctx, onPhone() && (l.both || l.kind !== "land") ? s : `${s} · ${when}`, l.beside, l.y + 12, P.text, 9.5, "left", 1, l.both);
  }
}

// --- main ---------------------------------------------------------------------------------------------------

export function worldFor(item: Item, b: Built): World {
  return b === item.real ? item.world : runInfo(item, b).world;
}

export function draw(ctx: CanvasRenderingContext2D, o: DrawOpts) {
  plateW = o.width;
  plateH = o.height;
  const { item, built: b, width: W, height: H, mode } = o;
  const info = runInfo(item, b);
  const world = worldFor(item, b);
  const tx = makeTx(world, W, H, 26);
  const tD = b.tDecision;
  const T = b.traj.T;
  const t = Math.max(0, Math.min(o.t, T));
  const realOpt = opById(item, item.correctOptionId)!;
  const exploring = mode === "explore" || b !== item.real;
  const selected = exploring ? undefined : opById(item, o.selectedId);
  const hovered = exploring ? undefined : opById(item, o.hoverId);
  const showGhost = !!selected && (mode === "run" || (mode === "reveal" && o.showPrediction !== false));
  const traced = item.traced;
  const unitKN = item.scenario === "cartCrash";
  const hideForces = !!item.sim.forcesAreTheQuestion && (mode === "setup" || mode === "decide");
  const rate = onPhone() ? null : o.rateLabel;

  // written last, but their places are taken from the start: the view, the clock and the metre stick
  placed = [
    [0, 0, rate ? 230 : 90, exploring ? 42 : 28],
    [W - 108, 0, W, 28],
    [W - 60 - stickLength(tx) * tx.s, H - 25, W, H],
  ];

  plate(ctx, W, H);
  drawScene(ctx, tx, b.scene, W, H, o.note);

  // ---- gauges
  const rg = realGauges(item, b, t);
  if (rg) {
    const before = mode === "decide" || mode === "setup";
    const gOpt = mode === "decide" ? (hovered ?? selected) : showGhost ? selected : undefined;
    const ghost = gOpt?.motion.gauges ? gOpt.motion.gauges(mode === "decide" ? peakTime(b) : t) : null;
    drawGauges(ctx, W, before ? null : rg, ghost ?? (before ? rg.map((g) => ({ ...g, value: 0 })) : null), unitKN);
  }

  // ---- predictions: candidate paths (decide) or the chosen path (run / reveal)
  if (mode === "decide") {
    for (const op of item.options) {
      const isSel = op.id === selected?.id;
      const isHov = op.id === hovered?.id;
      for (const id of traced) {
        const pts = pathOf(op, id, tD, T);
        if (pts.length < 2) continue;
        ctx.setLineDash(isSel ? [7, 5] : [3, 5]);
        ctx.lineWidth = isSel ? 2.25 : isHov ? 1.75 : 1.25;
        ctx.strokeStyle = isSel ? P.you : isHov ? P.text2 : P.line2;
        strokePts(ctx, tx, pts);
        ctx.setLineDash([]);
        if (isSel && item.strobe) {
          for (let tt = Math.ceil(tD / item.strobe) * item.strobe; tt <= T + 1e-9; tt += item.strobe) {
            const bb = op.motion.bodies(tt).find((x) => x.id === id);
            if (bb) drawBody(ctx, tx, bb, "ghostExposure", 0.75);
          }
        }
        const end = pts[pts.length - 1];
        const ex = tx.sx(end.x);
        const ey = tx.sy(end.y);
        ctx.fillStyle = isSel ? P.you : P.stage;
        ctx.strokeStyle = isSel ? P.you : isHov ? P.text2 : P.line2;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(ex, ey, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isSel ? P.stage : P.text2;
        ctx.font = `700 11px ${FONT_SANS}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(op.letter ?? op.id, ex, ey + 0.5);
      }
    }
  } else if (showGhost && selected.id !== realOpt.id) {
    // the white trail already covers a right prediction
    for (const id of traced) {
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 1.75;
      ctx.strokeStyle = mode === "run" ? "rgba(255,176,32,0.45)" : "rgba(255,176,32,0.8)";
      strokePts(ctx, tx, pathOf(selected, id, tD, T));
      ctx.setLineDash([]);
      if (item.strobe) {
        for (let tt = Math.ceil(tD / item.strobe) * item.strobe; tt <= t + 1e-9; tt += item.strobe) {
          const bb = selected.motion.bodies(tt).find((x) => x.id === id);
          if (bb) drawBody(ctx, tx, bb, "ghostExposure", 0.8);
        }
      }
    }
  }

  // ---- reality: trail + flash exposures
  for (const id of traced) {
    ctx.strokeStyle = "rgba(246, 243, 234, 0.28)";
    ctx.lineWidth = 1;
    strokePts(ctx, tx, realPath(b, id, 0, t));
  }
  if (item.strobe) {
    const n = Math.floor(t / item.strobe + 1e-9);
    for (let k = 0; k <= n; k++) {
      const tt = k * item.strobe;
      const age = n === 0 ? 1 : k / n;
      for (const bb of bodiesOfRun(b, tt)) {
        if (!traced.includes(bb.id)) continue;
        drawBody(ctx, tx, bb, "exposure", 0.3 + 0.55 * age);
      }
    }
  }

  // ---- string / link
  const links = realOpt.motion.links;
  if (links && b === item.real) drawLinks(ctx, tx, links(t));
  else if (b.scene.kind === "pivot" && t < tD) {
    const k = sampleAt(b.traj, t).b.ball;
    drawLinks(ctx, tx, [{ x1: 0, y1: 0, x2: k.x, y2: k.y }]);
  }

  if (b.scene.kind === "ice") stick(ctx, tx, b, t);

  // ---- ghost body (run / reveal)
  if (showGhost && selected.id !== realOpt.id) {
    for (const bb of selected.motion.bodies(t)) if (traced.includes(bb.id)) drawBody(ctx, tx, bb, "ghost");
  }

  // ---- real bodies
  const fr = sampleAt(b.traj, t);
  const bodies = bodiesOfRun(b, t);
  const [first, last] = [sampleAt(b.traj, 0).b, sampleAt(b.traj, T).b];
  for (const bb of bodies) drawBody(ctx, tx, bb, "real", 1, first[bb.id].x === last[bb.id].x); // above a ball that falls straight down are its own marks

  // ---- vectors
  if (!hideForces) forceVectors(ctx, tx, fr, info, W, H, bodies);
  velocityVectors(ctx, tx, fr, item.sim.velocity, info, W, H, bodies);
  const arrowOpt = mode === "decide" ? (hovered ?? selected) : showGhost ? selected : undefined;
  if (arrowOpt?.motion.arrows) claimedArrows(ctx, tx, arrowOpt.motion.arrows(t), bodies);

  // Event names and tags also keep off the marks of both paths. While the run plays the coming marks count too, so
  // that nothing has to move out of their way later. Before the answer they would give the real path away.
  for (let tt = 0; item.strobe && tt <= (mode === "setup" || mode === "decide" ? t : T); tt += item.strobe) {
    for (const bb of [...bodiesOfRun(b, tt), ...(showGhost ? selected.motion.bodies(tt) : [])]) {
      if (!traced.includes(bb.id)) continue;
      const r = (bb.r ?? 0.1) * tx.s;
      placed.push([tx.sx(bb.x) - r, tx.sy(bb.y) - r, tx.sx(bb.x) + r, tx.sy(bb.y) + r]);
    }
  }

  eventMarks(ctx, tx, item, b, t);

  // ---- reveal tags
  if (mode === "reveal" && traced.length > 0 && t >= T - 1e-6) {
    const endP = selected?.motion.bodies(T) ?? [];
    const endR = sampleAt(b.traj, T).b;
    const gap = (bid: string) => {
      const pe = endP.find((x) => x.id === bid);
      return pe && endR[bid] ? Math.hypot(pe.x - endR[bid].x, pe.y - endR[bid].y) : 0;
    };
    const id = traced.reduce((a, c) => (gap(c) > gap(a) + 1e-6 ? c : a), traced[traced.length - 1]);
    const re = sampleAt(b.traj, T).b[id];
    if (selected && selected.id === realOpt.id) tag(ctx, tx.sx(re.x), tx.sy(re.y), "as you predicted", P.flash, 1);
    else if (selected && gap(id) < 0.02) {
      // same motion, different claim (e.g. which forces act): the claimed arrows carry the prediction
    } else {
      const pe = o.showPrediction === false ? undefined : endP.find((x) => x.id === id);
      const side = pe && pe.x > re.x + 1e-6 ? -1 : 1; // the two tags stand on the outer sides
      tag(ctx, tx.sx(re.x), tx.sy(re.y), "what happened", P.flash, side);
      if (pe) tag(ctx, tx.sx(pe.x), tx.sy(pe.y), "your prediction", P.you, side === 1 ? -1 : 1);
    }
  }

  metreStick(ctx, tx, W, H);
  finish(ctx, W, H);

  // ---- HUD (drawn after the vignette so it stays crisp)
  const view = item.view === "top" ? "TOP VIEW" : "SIDE VIEW";
  text(ctx, rate ? `${view} · ${rate}` : view, 16, 18, rate ? P.text2 : P.text, 10, "left", 600);
  text(ctx, `t = ${t.toFixed(2)} s`, W - 16, 18, P.text2, 11, "right", 600);
  if (exploring && !rg) text(ctx, onPhone() ? "EXPLORE · your settings" : "EXPLORE · real physics, your settings", 16, 34, P.text, 9.5);
}

function peakTime(b: Built): number {
  let best = 0;
  let tp = b.traj.T;
  for (const f of b.traj.frames) {
    const v = contact(f, "car");
    if (v > best) {
      best = v;
      tp = f.t;
    }
  }
  return tp;
}

/** A framed name for the end of a path. `side`: where it stands if there is room, 1 = right. */
function tag(ctx: CanvasRenderingContext2D, x: number, y: number, s: string, color: string, side: 1 | -1) {
  ctx.font = `600 11px ${FONT_SANS}`;
  const w = ctx.measureText(s).width + 14;
  const spots = [-18, 18, 0, -40, 40, -62, 62, -84, 84, -106, 106].flatMap((dy) =>
    [side, -side].map((d): Box => {
      const x0 = clamp(d > 0 ? x + 18 : x - 18 - w, 8, plateW - 8 - w);
      const y0 = clamp(y + dy - 10, 30, plateH - 24);
      return [x0, y0, x0 + w, y0 + 20];
    }),
  );
  const [x0, y0] = take(spots);
  ctx.fillStyle = "rgba(15, 14, 12, 0.88)";
  roundRect(ctx, x0, y0, w, 20, 3);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(s, x0 + 7, y0 + 10.5);
}

/** What a screen reader says about the plate. It never explains: the explanation opens only when the student asks for it. */
export function describeCanvas(item: Item, mode: DrawMode, selectedId?: string | null): string {
  const sel = item.options.find((op) => op.id === selectedId);
  const real = item.options.find((op) => op.id === item.correctOptionId)!;
  const base = `${item.view === "top" ? "Top" : "Side"} view simulation: ${item.prompt}`;
  if (mode === "setup") return `${base} The setup is playing.`;
  if (mode === "decide") return `${base} Paused at the decision moment. ${sel ? `Your prediction: ${sel.label}.` : "No prediction selected yet."}`;
  if (mode === "reveal") return `${base} Your prediction: ${sel?.label ?? "none"}. What happened: ${real.label}.`;
  if (mode === "explore") return `${base} Explore mode: the real physics with your own settings.`;
  return `${base} The simulation is running.`;
}
