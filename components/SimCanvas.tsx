"use client";

import { useEffect, useRef } from "react";
import { describeCanvas, draw, initCanvasFonts, type DrawMode } from "@/lib/render/draw";
import type { Item } from "@/lib/types";
import { prepareCanvas, useCanvasBox, usePrefersReducedMotion } from "@/components/sim/canvas";

export { usePrefersReducedMotion } from "@/components/sim/canvas";

interface Props {
  item: Item;
  /** thumb: a static picture of one option; loop: setup → decision pause → run → result, repeating */
  mode: "thumb" | "loop";
  optionId?: string;
  /** loop: the prediction shown as the amber ghost */
  selectedId?: string;
  aspect?: number;
  maxHeight?: number;
  className?: string;
  label?: string;
}

export function SimCanvas({ item, mode, optionId, selectedId, aspect = 1.6, maxHeight, className, label }: Props) {
  const [wrapRef, size] = useCanvasBox(aspect, maxHeight);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    initCanvasFonts();
    const ctx = prepareCanvas(canvasRef.current, size.w, size.h);
    if (!ctx) return;
    const built = item.real;
    const base = { item, built, width: size.w, height: size.h };
    if (mode === "thumb") {
      draw(ctx, { ...base, t: built.traj.T, mode: "thumb", optionId });
      return;
    }
    const tD = built.tDecision;
    const T = built.traj.T;
    if (reduced) {
      draw(ctx, { ...base, t: T, mode: "reveal", selectedId });
      return;
    }
    const setup = tD / item.timeScale;
    const pause = 1.6;
    const runW = (T - tD) / item.timeScale;
    const hold = 1.8;
    const cycle = setup + pause + runW + hold;
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const w = ((now - start) / 1000) % cycle;
      let t: number;
      let m: DrawMode;
      if (w < setup) [t, m] = [w * item.timeScale, "setup"];
      else if (w < setup + pause) [t, m] = [tD, "decide"];
      else if (w < setup + pause + runW) [t, m] = [tD + (w - setup - pause) * item.timeScale, "run"];
      else [t, m] = [T, "reveal"];
      draw(ctx, { ...base, t, mode: m, selectedId });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [item, mode, optionId, selectedId, size, reduced]);

  return (
    <div ref={wrapRef} className={className}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label ?? describeCanvas(item, mode === "thumb" ? "decide" : "reveal", optionId ?? selectedId)}
        style={{ width: "100%", height: size.h || undefined, display: "block" }}
      />
    </div>
  );
}
