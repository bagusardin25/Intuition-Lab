"use client";

import { SimCanvas } from "@/components/SimCanvas";
import { getItem } from "@/lib/data/items";

export function LandingDemo() {
  const item = getItem("brokenString");
  return (
    <figure className="overflow-hidden rounded-[var(--radius-card)] border border-stage-line bg-stage">
      <SimCanvas
        item={item}
        mode="loop"
        selectedId="B"
        label="Looping demo, seen from above: a ball on a string slides in a circle; the run pauses at the moment the string snaps, a student predicts it keeps curving (amber dashed path), then the real physics plays: it flies off in a straight line (white exposures)."
      />
      <figcaption className="grid gap-3 border-t border-stage-line px-4 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
        <span className="text-stage-text">
          <span className="font-medium text-you">Predicted:</span> keeps curving after the string snaps.{" "}
          <span className="font-medium text-flash">Reality:</span> a straight line along the tangent.
        </span>
        <span className="chip justify-self-start border border-you/50 text-you">
          Curves keep curving <span className="font-mono text-[10px]">FCI I5</span>
        </span>
      </figcaption>
    </figure>
  );
}
