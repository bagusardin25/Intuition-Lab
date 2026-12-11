"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const RM_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia(RM_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(RM_QUERY).matches,
    () => false,
  );
}

/** Tracks a container's width and derives a canvas height from an aspect ratio (optionally capped). */
export function useCanvasBox(aspect: number, maxHeight?: number, fixedHeight?: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      const h = fixedHeight ?? Math.round(w / aspect);
      setSize({ w, h: maxHeight ? Math.min(h, maxHeight) : h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [aspect, maxHeight, fixedHeight]);
  return [ref, size] as const;
}

/** Size a canvas for the device pixel ratio and return a context drawing in CSS pixels. */
export function prepareCanvas(canvas: HTMLCanvasElement | null, w: number, h: number) {
  if (!canvas || w === 0 || h === 0) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
