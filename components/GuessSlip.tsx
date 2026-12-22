import type { ReactNode } from "react";
import { Stamp, type StampKind } from "@/components/ui";
import { getItem } from "@/lib/data/items";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import type { Guess } from "@/lib/guess";

const pct = (x: number) => `${Math.round(x * 100)}%`;
/** 24 hours, with the seconds: the two moments on a slip can be close. */
const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-GB");

function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="receipt-shadow">
      <div className="receipt px-5 py-8">{children}</div>
    </div>
  );
}

/** The slip while it is closed: that there is a guess, and since when. Never what it says. */
export function SealedSlip({ sealedAt, answeredAt }: { sealedAt: number; answeredAt: number }) {
  return (
    <Paper>
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-lg font-bold leading-snug text-ink">The lab had already sealed a guess about you</p>
        <Stamp kind="sealed" />
      </div>
      <p className="mt-4 border-t-2 border-dashed border-line pt-4 text-sm text-ink-2">
        Sealed at <span className="font-mono text-[13px] text-ink">{clock(sealedAt)}</span>. You answered at{" "}
        <span className="font-mono text-[13px] text-ink">{clock(answeredAt)}</span>.
      </p>
    </Paper>
  );
}

/** The lab's guess about the student, as it was written down before the scenario showed. */
export function GuessSlip({ guess, stamp, animate }: { guess: Guess; stamp: StampKind; animate?: boolean }) {
  const { title, options } = getItem(guess.itemId);
  const picks = options.filter((o) => guess.optionIds.includes(o.id)).map((o) => `“${o.label}”`);
  return (
    <Paper>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink-2">
          Guess for <span className="font-semibold text-ink">{title}</span>
        </p>
        <Stamp kind={stamp} animate={animate} />
      </div>
      <p className="mt-4 border-t-2 border-dashed border-line pt-4 font-display text-lg font-bold leading-snug text-ink">
        {guess.kind === "A" ? `You will pick ${picks.join(" or ")}.` : "You will use this idea again, in your pick or in your reason."}
      </p>
      {/* a guess that came from a reason has no odds: the lab has no chance level for it */}
      {guess.kind === "A" && (
        <p className="mt-3 font-mono text-[13px] text-ink">
          {pct(guess.p)} sure, {pct(guess.chance)} by chance
        </p>
      )}
      <p className="mt-3 text-sm text-ink-2">Because the lab suspects: {MISCONCEPTIONS[guess.code].name}</p>
    </Paper>
  );
}
