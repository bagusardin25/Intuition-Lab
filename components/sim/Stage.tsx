"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sampleAt } from "@/lib/physics/core";
import type { Params } from "@/lib/physics/models";
import { buildWith, fmt } from "@/lib/data/items";
import { describeCanvas, draw, initCanvasFonts, type DrawMode } from "@/lib/render/draw";
import { drawPlot } from "@/lib/render/plot";
import type { Item } from "@/lib/types";
import { prepareCanvas, useCanvasBox, usePrefersReducedMotion } from "./canvas";

export type StagePhase = "predict" | "run" | "reveal";

interface Props {
  item: Item;
  phase: StagePhase;
  choice: string | null;
  hover: string | null;
  /** called once when the run reaches its end */
  onRunDone: () => void;
  /** reveal: show the law card (after the student has explained, so it can't be copied) */
  showPhysics?: boolean;
  /** rendered between the instrument and the law card (the outcome and the explanation step) */
  children?: React.ReactNode;
}

const SPEEDS = [0.25, 0.5, 1] as const;

/**
 * The instrument: a black-plate stage, live readouts and a live graph, all driven by one simulated clock.
 * Mount it with key={item.id + phase}: each phase starts from its own initial state.
 */
export function Stage({ item, phase, choice, hover, onRunDone, showPhysics, children }: Props) {
  const reduced = usePrefersReducedMotion();
  const [params, setParams] = useState<Params>(item.sim.params);
  const built = useMemo(() => buildWith(item, params), [item, params]);
  const exploring = built !== item.real;
  const tD = built.tDecision;
  const T = built.traj.T;

  const initialT = phase === "predict" ? (reduced ? tD : 0) : phase === "run" ? (reduced ? T : tD) : T;
  const [t, setT] = useState(initialT);
  const tRef = useRef(initialT);
  const [playing, setPlaying] = useState(!reduced && phase !== "reveal");
  const [speedX, setSpeedX] = useState<number>(1);
  const [showPred, setShowPred] = useState(true);
  const [exploreOpen, setExploreOpen] = useState(false);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onRunDone);
  useEffect(() => {
    onDoneRef.current = onRunDone;
  }, [onRunDone]);

  const setTime = useCallback((v: number) => {
    tRef.current = v;
    setT(v);
  }, []);

  const finishRun = useCallback(() => {
    if (phase === "run" && !doneRef.current) {
      doneRef.current = true;
      onDoneRef.current();
    }
  }, [phase]);

  // reduced motion: no autoplay — the run jumps straight to its end
  useEffect(() => {
    if (phase === "run" && reduced) finishRun();
  }, [phase, reduced, finishRun]);

  const slow = useMemo(() => item.sim.slow?.(built) ?? [], [item, built]);
  const rateAt = useCallback((tt: number) => slow.find((w) => tt >= w.t0 && tt <= w.t1)?.rate ?? 1, [slow]);
  const stopAt = phase === "predict" ? tD : T;

  // the clock: simulated seconds advance at timeScale × speed × slow-motion rate
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      const prev = tRef.current;
      const next = prev + dt * item.timeScale * speedX * rateAt(prev);
      if (next >= stopAt) {
        setTime(stopAt);
        setPlaying(false);
        finishRun();
        return;
      }
      setTime(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speedX, stopAt, item.timeScale, rateAt, setTime, finishRun]);

  // after an explore change t is set to +∞ ("show the whole run"); clamp it to this run's length
  const tc = Math.min(t, T);
  const mode: DrawMode =
    phase === "predict" ? (tc < tD - 1e-6 ? "setup" : "decide") : phase === "run" ? "run" : exploring ? "explore" : "reveal";
  const rate = rateAt(tc);
  const rateLabel = rate < 1 ? `SLOW MOTION ×${rate}` : item.timeScale < 1 ? `PLAYBACK ×${item.timeScale}` : null;

  // ---- drawing
  const [stageRef, stageSize] = useCanvasBox(1.6, 430);
  const [plotRef, plotSize] = useCanvasBox(4, undefined, 176);
  const stageCanvas = useRef<HTMLCanvasElement>(null);
  const plotCanvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initCanvasFonts();
    const ctx = prepareCanvas(stageCanvas.current, stageSize.w, stageSize.h);
    if (ctx) {
      draw(ctx, {
        item,
        built,
        t: tc,
        mode,
        width: stageSize.w,
        height: stageSize.h,
        selectedId: choice,
        hoverId: phase === "predict" ? hover : null,
        showPrediction: showPred,
        rateLabel: playing || phase === "run" ? rateLabel : rate < 1 ? rateLabel : null,
        note: item.scenario === "icePuck" || item.scenario === "puckForces" ? `ice · μ = ${fmt(params.mu as number, 3).replace(/0+$/, "").replace(/\.$/, "")}` : undefined,
      });
    }
    const pctx = prepareCanvas(plotCanvas.current, plotSize.w, plotSize.h);
    if (pctx) drawPlot(pctx, { item, built, t: tc, mode, width: plotSize.w, height: plotSize.h, selectedId: choice, showPrediction: showPred });
  }, [item, built, tc, mode, stageSize, plotSize, choice, hover, phase, showPred, rateLabel, playing, rate, params]);

  // ---- readouts
  const frame = sampleAt(built.traj, tc);
  const secret = item.sim.forcesAreTheQuestion && phase === "predict";
  const readouts = item.sim.readouts(frame, built);

  const law = phase === "reveal" && showPhysics ? item.sim.law(built, params) : null;
  const predShown = !!choice && !exploring && (mode === "run" || (mode === "reveal" && showPred) || (mode === "decide" && !item.sim.forcesAreTheQuestion));

  const replay = () => {
    setTime(0);
    setPlaying(true);
  };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (tRef.current >= stopAt - 1e-6) setTime(0);
    setPlaying(true);
  };
  const setParam = (k: string, v: number | boolean) => {
    setParams((p) => ({ ...p, [k]: v }));
    setPlaying(false);
    setTime(Number.POSITIVE_INFINITY); // show the whole new run at once; press play to watch it
  };
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-stage-line bg-stage text-stage-text">
        {/* plate */}
        <div ref={stageRef} className="relative">
          <canvas
            ref={stageCanvas}
            role="img"
            aria-label={describeCanvas(item, mode, choice)}
            style={{ width: "100%", height: stageSize.h || undefined, display: "block" }}
          />
          {mode === "setup" && (
            <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-[3px] bg-stage/80 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-stage-text">
              Setup · watch what&rsquo;s happening
            </p>
          )}
          {mode === "decide" && (
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2">
              <p className="rounded-[3px] border border-you/60 bg-stage/85 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-you">
                Paused at the decision moment · what happens next?
              </p>
              <button type="button" onClick={replay} className="rounded-[3px] border border-stage-line bg-stage/85 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-stage-text hover:text-flash">
                ↺ Replay setup
              </button>
            </div>
          )}
        </div>

        {/* transport */}
        {phase === "reveal" && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-stage-line px-3 py-2">
            <button type="button" onClick={replay} className="stage-btn" aria-label="Replay from the start">
              ↺ <span className="hidden sm:inline">Replay</span>
            </button>
            <button type="button" onClick={togglePlay} className="stage-btn w-[74px]" aria-label={playing ? "Pause" : "Play"}>
              {playing ? "❚❚ Pause" : "▶ Play"}
            </button>
            <label className="flex min-w-[140px] flex-1 items-center gap-2">
              <span className="sr-only">Time</span>
              <input
                type="range"
                min={0}
                max={T}
                step={0.001}
                value={tc}
                onChange={(e) => {
                  setPlaying(false);
                  setTime(Number(e.target.value));
                }}
                aria-valuetext={`${fmt(tc)} seconds`}
                className="stage-range w-full"
              />
            </label>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="Playback speed">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={speedX === s}
                  onClick={() => setSpeedX(s)}
                  className={`stage-btn px-2 ${speedX === s ? "border-flash text-flash" : ""}`}
                >
                  {s === 0.25 ? "¼×" : s === 0.5 ? "½×" : "1×"}
                </button>
              ))}
            </div>
            {choice && !exploring && choice !== item.correctOptionId && (
              <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em]">
                <input type="checkbox" checked={showPred} onChange={(e) => setShowPred(e.target.checked)} className="accent-[var(--color-you)]" />
                <span className="text-you">my prediction</span>
              </label>
            )}
            <button
              type="button"
              onClick={() => setExploreOpen((v) => !v)}
              aria-expanded={exploreOpen}
              aria-controls={`explore-${item.id}`}
              className={`stage-btn ${exploreOpen ? "border-flash text-flash" : ""}`}
            >
              Explore {exploreOpen ? "▴" : "▾"}
            </button>
          </div>
        )}

        {/* explore: re-run the real physics with other numbers, with the plate still in view */}
        {phase === "reveal" && exploreOpen && (
          <div id={`explore-${item.id}`} className="border-t border-stage-line px-3 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-flash">Explore · change the setup, the physics re-runs</p>
              {exploring && (
                <button
                  type="button"
                  className="font-mono text-[11px] uppercase tracking-[0.06em] text-stage-text underline underline-offset-2 hover:text-flash"
                  onClick={() => {
                    setParams(item.sim.params);
                    setPlaying(false);
                    setTime(item.real.traj.T);
                  }}
                >
                  Reset to the scenario
                </button>
              )}
            </div>
            <div className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {item.sim.controls.map((c) =>
                c.kind === "toggle" ? (
                  <label key={c.key} className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-flash">
                    <span>{c.label}</span>
                    <input type="checkbox" checked={params[c.key] === true} onChange={(e) => setParam(c.key, e.target.checked)} className="h-4 w-4 accent-[var(--color-flash)]" />
                  </label>
                ) : (
                  <label key={c.key} className="block text-[13px] text-flash">
                    <span className="flex items-baseline justify-between gap-3">
                      <span>{c.label}</span>
                      <span className="font-mono text-[12px] tabular-nums">
                        {fmt(params[c.key] as number, decimals(c.step))}
                        {c.unit ? ` ${c.unit}` : ""}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={c.min}
                      max={c.max}
                      step={c.step}
                      value={params[c.key] as number}
                      onChange={(e) => setParam(c.key, Number(e.target.value))}
                      className="stage-range mt-1 w-full"
                    />
                  </label>
                ),
              )}
            </div>
            <p className="mt-2 text-[12px] text-stage-text">The whole new run is drawn at once — press ▶ Play to watch it. Your prediction is hidden while you explore.</p>
          </div>
        )}

        {/* readouts */}
        <dl className="grid grid-cols-2 gap-px border-t border-stage-line bg-stage-line sm:grid-cols-5" aria-label="Live readouts">
          {readouts.map((r) => (
            <div key={r.label} className="bg-stage px-3 py-2">
              <dt className="truncate font-mono text-[10px] uppercase tracking-[0.06em] text-stage-text">{r.label}</dt>
              <dd className={`font-mono text-[15px] tabular-nums ${r.tone === "force" ? "text-force" : "text-flash"}`}>
                {secret && r.secret ? "?" : r.value}
                <span className="ml-1 text-[10px] text-stage-text">{r.unit}</span>
              </dd>
            </div>
          ))}
        </dl>

        {/* live graph */}
        <div ref={plotRef} className="border-t border-stage-line">
          <canvas
            ref={plotCanvas}
            role="img"
            aria-label={`Graph: ${item.sim.plot.title} against time.${predShown ? " Your prediction is drawn dashed." : ""}`}
            style={{ width: "100%", height: plotSize.h || undefined, display: "block" }}
          />
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-stage-line px-3 py-2 font-mono text-[10.5px] text-stage-text">
          <Key color="var(--color-flash)">what really happens</Key>
          <Key color="var(--color-you)" dashed>
            your prediction
          </Key>
          <Key color="var(--color-force)" arrow>
            force
          </Key>
          {item.sim.velocity.length > 0 && (
            <Key color="var(--color-flash)" arrow>
              velocity
            </Key>
          )}
          {item.strobe && <span>exposure every {item.strobe} s</span>}
          {predShown && choice !== item.correctOptionId && item.sim.plot.predictedNote && <span className="text-you">{item.sim.plot.predictedNote}</span>}
        </p>
      </div>

      {children}

      {law && (
        <section className="card p-5" aria-labelledby="law-title">
          <p className="eyebrow">{exploring ? "The physics · your explore settings" : "The physics · this run's numbers"}</p>
          <h3 id="law-title" className="mt-2 font-display text-[24px] font-extrabold uppercase leading-none tracking-tight">
            {law.name}
          </h3>
          <p className="mt-3 inline-block rounded-[3px] bg-stage px-2.5 py-1.5 font-mono text-[12.5px] text-flash">{law.equation}</p>
          <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-ink-2">
            {law.numbers.map((n) => (
              <li key={n} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[11px] h-px w-3 shrink-0 bg-ink-3" />
                <span>{n}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-3">
            Numbers computed live from the simulation: the forces are integrated with a 4th-order Runge–Kutta step every 1 ms.{" "}
            {phase === "reveal" && !exploreOpen && "Open Explore above to change the setup."}
          </p>
        </section>
      )}
    </div>
  );
}

const decimals = (step?: number) => ((step ?? 1) < 0.01 ? 3 : (step ?? 1) < 0.1 ? 2 : (step ?? 1) < 1 ? 1 : 0);

function Key({ color, dashed, arrow, children }: { color: string; dashed?: boolean; arrow?: boolean; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg width="20" height="8" aria-hidden="true">
        <line x1="1" y1="4" x2={arrow ? 14 : 19} y2="4" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "4 3" : undefined} />
        {arrow && <path d="M13 0.5 L19 4 L13 7.5 Z" fill={color} />}
      </svg>
      {children}
    </span>
  );
}
