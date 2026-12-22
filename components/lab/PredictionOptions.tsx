"use client";

import type { Item } from "@/lib/types";

/** The question and its answers. The plate shows every answer as a path with the same letter, and highlights the hovered one. */
export function PredictionOptions({
  item,
  value,
  onChange,
  onHover,
}: {
  item: Item;
  value: string | null;
  onChange: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-display text-lg font-bold leading-snug text-ink lg:mb-3 lg:text-xl">{item.question}</legend>
      <div className="grid gap-1.5 sm:max-lg:grid-cols-2 lg:gap-2" onMouseLeave={() => onHover(null)}>
        {item.options.map((o) => {
          const checked = value === o.id;
          return (
            <label
              key={o.id}
              onMouseEnter={() => onHover(o.id)}
              className={`relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control border-2 px-2.5 py-1 transition-[background-color,border-color,box-shadow] lg:min-h-12 lg:py-2 ${
                checked ? "border-ink bg-you-wash shadow-[0_3px_0_0_var(--color-ink)]" : "border-ink/15 bg-surface hover:border-ink/50"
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
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full border-2 font-mono text-[11px] font-semibold ${
                  checked ? "border-ink bg-you text-ink" : "border-line-strong text-ink-2"
                }`}
              >
                {o.letter ?? o.id}
              </span>
              <span className="text-[15px] leading-snug text-ink">{o.label}</span>
              <span className="pointer-events-none absolute inset-0 rounded-[inherit] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
