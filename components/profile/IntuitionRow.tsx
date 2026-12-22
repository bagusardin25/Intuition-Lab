import type { Misconception } from "@/lib/types";

/** In words, with the number of scenarios behind it: one scenario is never enough for "likely". */
export function verdict(p: number, tested: number): string {
  if (tested === 0) return "not tested yet";
  if (p >= 0.8) return tested < 2 ? "possible, tested once" : "likely";
  if (p >= 0.6) return "leaning yes";
  if (p > 0.4) return "unsure";
  if (p > 0.2) return "leaning no";
  return "unlikely";
}

export function IntuitionRow({
  mc,
  p,
  tested,
  delta,
  compact,
}: {
  mc: Misconception;
  p: number;
  /** how many answered scenarios test this intuition */
  tested: number;
  delta?: number;
  compact?: boolean;
}) {
  const pct = Math.round(p * 100);
  const d = delta !== undefined ? Math.round(delta * 100) : 0;
  return (
    <div className={compact ? "py-2" : "py-3"}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <span className={`font-semibold text-ink ${compact ? "text-sm" : "text-[15px]"}`}>{mc.name}</span>
          {compact && tested === 0 && <span className="ml-2 text-xs text-ink-3">not tested</span>}
          {compact && tested === 1 && p >= 0.6 && <span className="ml-2 text-xs text-you-text">tested once</span>}
        </div>
        <div className="flex shrink-0 items-baseline gap-2">
          {d !== 0 && (
            <span
              className={`font-mono text-xs ${d > 0 ? "text-you-text" : "text-ink-3"}`}
              aria-label={`${d > 0 ? "up" : "down"} ${Math.abs(d)} points`}
            >
              {d > 0 ? "+" : "−"}
              {Math.abs(d)}
            </span>
          )}
          <span className="font-mono text-sm tabular-nums text-ink">{pct}%</span>
        </div>
      </div>
      {/* a small plate: amber only shows on black */}
      <div className="relative mt-1.5 h-2 rounded-full bg-stage" aria-hidden="true">
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-700 ease-out ${tested === 0 ? "bg-stage-line" : p < 0.6 ? "bg-stage-text" : tested === 1 ? "bg-you/60" : "bg-you"}`}
          style={{ width: `${Math.max(4, pct)}%` }}
        />
        {/* the lab is confident below 20 % and above 80 % */}
        <span className="absolute -top-0.5 left-[20%] h-3 w-px bg-line-strong" />
        <span className="absolute -top-0.5 left-[80%] h-3 w-px bg-line-strong" />
      </div>
      {!compact && <p className="mt-1.5 text-sm text-ink-2">“{mc.studentPhrase}”</p>}
    </div>
  );
}
