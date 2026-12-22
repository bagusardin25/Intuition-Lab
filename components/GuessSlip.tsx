import { Stamp, type StampKind } from "@/components/ui";
import { getItem } from "@/lib/data/items";
import { MISCONCEPTIONS } from "@/lib/data/misconceptions";
import type { Guess } from "@/lib/guess";

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** The lab's guess about the student, as it was written down before the scenario showed. */
export function GuessSlip({ guess, stamp, animate }: { guess: Guess; stamp: StampKind; animate?: boolean }) {
  const { title, options } = getItem(guess.itemId);
  const picks = options.filter((o) => guess.optionIds.includes(o.id)).map((o) => `“${o.label}”`);
  return (
    <div className="receipt-shadow">
      <div className="receipt px-5 py-8">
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
      </div>
    </div>
  );
}
