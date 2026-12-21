"use client";

import { SimCanvas } from "@/components/SimCanvas";
import type { Item } from "@/lib/types";

interface Props {
  item: Item;
  value: string | null;
  onChange: (id: string) => void;
  onHover: (id: string | null) => void;
  disabled?: boolean;
}

/**
 * Radio cards. Below lg each card carries a thumbnail of its path, because the main canvas scrolls out of view
 * on small screens. On lg+ the main canvas (with paths labelled A–D) stays beside the cards, so they are compact
 * and hovering one highlights its path there.
 */
export function PredictionOptions({ item, value, onChange, onHover, disabled }: Props) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-ink">Your prediction</legend>
      <div role="radiogroup" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1" onMouseLeave={() => onHover(null)}>
        {item.options.map((o) => {
          const checked = value === o.id;
          return (
            <label
              key={o.id}
              onMouseEnter={() => onHover(o.id)}
              className={`group relative flex cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border p-2 transition-colors lg:px-3 lg:py-2.5 ${
                checked ? "border-ink bg-you-wash shadow-[inset_3px_0_0_var(--color-you)]" : "border-line bg-surface hover:border-line-strong"
              }`}
            >
              <input
                type="radio"
                name={`pred-${item.id}`}
                value={o.id}
                checked={checked}
                onChange={() => onChange(o.id)}
                onFocus={() => onHover(o.id)}
                onBlur={() => onHover(null)}
                className="peer sr-only"
              />
              <SimCanvas
                item={item}
                mode="thumb"
                optionId={o.id}
                className="w-28 shrink-0 overflow-hidden rounded-[3px] border border-stage-line lg:hidden"
                label={`Option ${o.letter ?? o.id}: ${o.label}`}
              />
              <span className="flex min-w-0 items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={`mt-px grid size-5 shrink-0 place-items-center rounded-[3px] border font-mono text-[11px] font-semibold ${
                    checked ? "border-ink bg-you text-ink" : "border-line-strong text-ink-2"
                  }`}
                >
                  {o.letter ?? o.id}
                </span>
                <span className="text-sm leading-snug text-ink">{o.label}</span>
              </span>
              <span className="pointer-events-none absolute inset-0 rounded-[var(--radius-card)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
