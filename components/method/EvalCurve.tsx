"use client";

import { useState } from "react";
import { useCanvasBox } from "@/components/sim/canvas";
import { Card } from "@/components/ui";

export interface CurveSeries {
  key: string;
  label: string;
  values: number[];
}

/** One highlighted line, the comparisons in grey: dash and weight carry identity, not colour alone. */
const STYLE: Record<string, { stroke: string; width: number; dash?: string }> = {
  adaptive: { stroke: "var(--color-ink)", width: 3 },
  fixed: { stroke: "var(--color-line-strong)", width: 2 },
  random: { stroke: "var(--color-line-strong)", width: 2, dash: "2 5" },
};

const HEIGHT = 290;
const Y_MIN = 0.5;
const Y_MAX = 0.9;
const TICKS = [0.5, 0.6, 0.7, 0.8, 0.9];
const PAD = { top: 14, right: 16, bottom: 40, left: 44 };

const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;

function Key({ name }: { name: string }) {
  const s = STYLE[name];
  return (
    <svg width="24" height="8" aria-hidden="true" className="shrink-0">
      <line x1="1" x2="23" y1="4" y2="4" stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" />
    </svg>
  );
}

/** Accuracy of the recovered profile after each prediction. `stopAt` marks where the lab ends. */
export function EvalCurve({ series, stopAt }: { series: CurveSeries[]; stopAt: number }) {
  const [wrapRef, size] = useCanvasBox(2, undefined, HEIGHT);
  const [hover, setHover] = useState<number | null>(null);
  const last = series[0].values.length - 1;
  // Before the first measurement (server HTML) draw at the desktop width, so the chart is never blank.
  const w = size.w || 606;
  const h = HEIGHT;
  const x = (n: number) => PAD.left + (n / last) * (w - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + ((Y_MAX - v) / (Y_MAX - Y_MIN)) * (h - PAD.top - PAD.bottom);

  const pick = (clientX: number, box: DOMRect) =>
    setHover(Math.min(last, Math.max(0, Math.round(((clientX - box.left - PAD.left) / (w - PAD.left - PAD.right)) * last))));
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setHover((n) => Math.min(last, Math.max(0, (n ?? stopAt - step) + step)));
  };

  return (
    <Card as="figure" className="p-4 sm:p-5">
      <figcaption>
        <p className="font-semibold text-ink">Intuitions placed on the right side of 50%</p>
        <p className="mt-0.5 text-sm text-ink-3">Simulated learners who fit the model, by number of predictions</p>
      </figcaption>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <Key name={s.key} />
            {s.label}
          </li>
        ))}
      </ul>
      <div ref={wrapRef} className={`relative mt-3 ${size.w ? "" : "overflow-x-clip"}`} style={{ minHeight: HEIGHT }}>
          <svg
            width={w}
            height={h}
            role="img"
            tabIndex={0}
            aria-label={`Line chart. ${series.map((s) => `${s.label}: ${pct(s.values[0])} at the start, ${pct(s.values[stopAt])} after ${stopAt} predictions`).join(". ")}. Use the left and right arrow keys to read values; the table below lists them all.`}
            className="block touch-pan-y"
            onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={onKey}
          >
            {TICKS.map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={w - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth="1" />
                <text x={PAD.left - 8} y={y(v)} textAnchor="end" dominantBaseline="middle" className="fill-ink-3 font-mono text-[11px]">
                  {pct(v)}
                </text>
              </g>
            ))}
            {Array.from({ length: last / 2 + 1 }, (_, i) => i * 2).map((n) => (
              <text key={n} x={x(n)} y={h - PAD.bottom + 16} textAnchor="middle" className="fill-ink-3 font-mono text-[11px]">
                {n}
              </text>
            ))}
            <text x={PAD.left + (w - PAD.left - PAD.right) / 2} y={h - 6} textAnchor="middle" className="fill-ink-3 text-[12px]">
              predictions made
            </text>
            <line x1={x(stopAt)} x2={x(stopAt)} y1={PAD.top} y2={h - PAD.bottom} stroke="var(--color-ink-3)" strokeWidth="1.5" strokeDasharray="6 4" />
            <text x={x(stopAt) + 6} y={h - PAD.bottom - 8} className="fill-ink-2 text-[12px]">
              lab ends at {stopAt}
            </text>
            {[...series].reverse().map((s) => (
              <polyline
                key={s.key}
                points={s.values.map((v, n) => `${x(n)},${y(v)}`).join(" ")}
                fill="none"
                stroke={STYLE[s.key].stroke}
                strokeWidth={STYLE[s.key].width}
                strokeDasharray={STYLE[s.key].dash}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {hover !== null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={h - PAD.bottom} stroke="var(--color-ink)" strokeWidth="1" />
                {series.map((s) => (
                  <circle key={s.key} cx={x(hover)} cy={y(s.values[hover])} r="4.5" fill={STYLE[s.key].stroke} stroke="var(--color-surface)" strokeWidth="2" />
                ))}
              </g>
            )}
          </svg>
        {hover !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 w-44 rounded-control border-2 border-ink bg-surface px-3 py-2 text-xs text-ink-2"
            style={x(hover) > w / 2 ? { right: w - x(hover) + 10 } : { left: x(hover) + 10 }}
          >
            <p className="mb-1 text-ink-3">{hover === 0 ? "Before any prediction" : `After ${hover} prediction${hover > 1 ? "s" : ""}`}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <Key name={s.key} />
                <span className="font-semibold tabular-nums text-ink">{pct(s.values[hover], 1)}</span>
                <span>{s.label.split(" ")[0]}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-3 text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink">Show the numbers</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="border-b border-line text-ink-3">
              <tr>
                <th scope="col" className="py-1.5 pr-4 font-medium">Predictions</th>
                {series.map((s) => (
                  <th key={s.key} scope="col" className="py-1.5 pr-4 font-medium">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series[0].values.map((_, n) => (
                <tr key={n} className="border-b border-line last:border-0">
                  <td className="py-1 pr-4">{n}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1 pr-4 text-ink">{pct(s.values[n], 1)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
