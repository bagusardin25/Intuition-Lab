import { Stamp } from "@/components/ui";
import type { Retest, Status } from "@/lib/guess";
import type { Misconception } from "@/lib/types";

/** The lab's word on one intuition: a stamp when it means something, plain text when there is nothing to see. */
export function StatusMark({ status, tested }: { status: Status; tested: number }) {
  if (status === "confirmed" || status === "suspected") return <Stamp kind={status} />;
  return <span className="chip bg-surface-2 text-ink-2">{status === "no sign" && tested === 0 ? "not tested" : status}</span>;
}

const NOTE: Record<Retest, string> = {
  passed: "Not seen in 1 new test",
  "still there": "Still there in 1 new test",
  "not decided": "Not decided in 1 new test",
  "not retested": "Not retested",
};
/** What the new test about a confirmed intuition showed. Never "fixed": one test is no proof. */
export const testNote = (result: Retest | undefined, status: Status) => result && NOTE[result] + (result === "passed" && status !== "cleared" ? ", but back since" : "");

export function IntuitionRow({
  mc,
  p,
  status,
  tested,
  note,
  compact,
}: {
  mc: Misconception;
  p: number;
  status: Status;
  /** how many answered scenarios test this intuition */
  tested: number;
  /** what the new test showed */
  note?: string;
  compact?: boolean;
}) {
  const pct = Math.round(p * 100);
  const bar = status === "confirmed" ? "bg-you" : status === "suspected" ? "bg-you/60" : tested === 0 ? "bg-stage-line" : "bg-stage-text";
  return (
    <div className={compact ? "py-2" : "py-3"}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <span className={`min-w-0 font-semibold leading-snug text-ink ${compact ? "text-sm" : "text-[15px]"}`}>{mc.name}</span>
        <div className="flex shrink-0 items-center gap-2.5">
          <StatusMark status={status} tested={tested} />
          {/* a right answer with a right reason says more than the estimate does */}
          {status !== "cleared" && <span className="w-9 text-right font-mono text-sm tabular-nums text-ink">{pct}%</span>}
        </div>
      </div>
      {status !== "cleared" && (
        // a small plate: amber only shows on black
        <div className="relative mt-1.5 h-2 rounded-full bg-stage" aria-hidden="true">
          <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(4, pct)}%` }} />
          {/* the lab is confident below 20 % and above 80 % */}
          <span className="absolute -top-0.5 left-[20%] h-3 w-px bg-line-strong" />
          <span className="absolute -top-0.5 left-[80%] h-3 w-px bg-line-strong" />
        </div>
      )}
      {note && <p className={`text-ink-2 ${compact ? "mt-1 text-xs" : "mt-1.5 text-sm"}`}>{note}</p>}
      {!compact && <p className="mt-1.5 text-sm text-ink-2">“{mc.studentPhrase}”</p>}
    </div>
  );
}
