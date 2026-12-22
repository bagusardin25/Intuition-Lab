import { Fold } from "@/components/ui";
import type { Item } from "@/lib/types";

/** The scenario's numbers and idealisations, so the student can check exactly what is being simulated. */
export function ScenarioBrief({ item }: { item: Item }) {
  return (
    <Fold title="Given and assumed">
      <div className="grid gap-x-6 gap-y-3 border-t border-line px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 gap-y-1 text-sm">
          {item.brief.givens.map((g) => (
            <div key={g.label} className="contents">
              <dt className="text-ink-2">{g.label}</dt>
              <dd className="font-mono text-[13px] tabular-nums text-ink">{g.value}</dd>
            </div>
          ))}
        </dl>
        <ul className="space-y-1 text-sm leading-snug text-ink-2">
          {item.brief.assumptions.map((a) => (
            <li key={a} className="flex gap-2">
              <span aria-hidden="true" className="mt-[9px] h-px w-2.5 shrink-0 bg-ink-3" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      </div>
    </Fold>
  );
}
