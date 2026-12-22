import { ChevronDown } from "lucide-react";
import { Button, Card } from "@/components/ui";
import type { Item } from "@/lib/types";

/** The scenario's numbers and idealisations, so the student knows exactly what is being simulated. */
export function ScenarioBrief({ item }: { item: Item }) {
  return (
    <Card>
      <details className="group lg:pointer-events-none" open>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 lg:hidden">
          <span className="eyebrow">Given and assumed</span>
          <ChevronDown aria-hidden="true" className="size-5 text-ink-3 group-open:rotate-180" />
        </summary>
        <div className="grid gap-x-6 gap-y-3 border-t border-line px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pointer-events-auto lg:border-t-0 lg:py-2.5">
          <div>
            <p className="eyebrow hidden lg:block">Given</p>
            <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
              {item.brief.givens.map((g) => (
                <div key={g.label} className="contents">
                  <dt className="text-ink-2">{g.label}</dt>
                  <dd className="font-mono text-[13px] tabular-nums text-ink">{g.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <p className="eyebrow hidden lg:block">Assume</p>
            <ul className="mt-1.5 space-y-1 text-sm leading-snug text-ink-2">
              {item.brief.assumptions.map((a) => (
                <li key={a} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[9px] h-px w-2.5 shrink-0 bg-ink-3" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>
    </Card>
  );
}

/** First-visit explanation of the loop and of what the profile means. */
export function LabIntro({ onClose }: { onClose: () => void }) {
  const steps = [
    ["Watch", "the setup plays and pauses at the decision moment."],
    ["Predict", "what happens next, and how sure you are."],
    ["Compare", "the real physics runs against your prediction, with live numbers and a graph."],
    ["Explain", "in one sentence. The coach replies, and your Intuition Profile updates."],
  ];
  return (
    <section aria-labelledby="intro-title" className="mb-5 rounded-card bg-ink px-4 py-3 text-paper sm:px-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="intro-title" className="font-display text-xl font-extrabold tracking-tight">
          How the lab works
        </h2>
        <Button variant="ghost" className="-mr-2" onClick={onClose}>
          Got it
        </Button>
      </div>
      <ol className="mt-1 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(([k, v], i) => (
          <li key={k} className="flex gap-2">
            <span className="font-mono text-xs leading-5 text-paper/70">{i + 1}</span>
            <span>
              <span className="font-semibold">{k}</span> <span className="text-paper/75">{v}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="my-2 text-sm text-paper/70">
        Wrong predictions are useful: each one points to an intuition (from the Force Concept Inventory) the lab then tests again. Nothing is graded.
      </p>
    </section>
  );
}
