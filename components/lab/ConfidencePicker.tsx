"use client";

import type { Confidence } from "@/lib/types";

const LEVELS: { v: Confidence; label: string }[] = [
  { v: 1, label: "Unsure" },
  { v: 2, label: "Fairly sure" },
  { v: 3, label: "Certain" },
];

export function ConfidencePicker({
  value,
  onChange,
  disabled,
}: {
  value: Confidence | null;
  onChange: (v: Confidence) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-ink">How sure are you?</legend>
      <div role="radiogroup" className="grid grid-cols-3 rounded-control border-2 border-ink bg-surface p-0.5">
        {LEVELS.map((l) => {
          const checked = value === l.v;
          return (
            <label
              key={l.v}
              className={`relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold transition-colors ${
                checked ? "bg-you text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <input
                type="radio"
                name="confidence"
                value={l.v}
                checked={checked}
                onChange={() => onChange(l.v)}
                className="peer sr-only"
              />
              <span className="pointer-events-none absolute inset-0 rounded-[inherit] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ink" />
              {l.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
