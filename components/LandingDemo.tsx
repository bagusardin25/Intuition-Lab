"use client";

import { SimCanvas } from "@/components/SimCanvas";
import { DEMO_ITEM } from "@/lib/data/items";

/** Shows the predict-then-watch idea on a case that is not in the lab, so nobody arrives knowing an answer. */
export function LandingDemo() {
  return (
    <figure className="overflow-hidden rounded-[var(--radius-card)] border border-stage-line bg-stage">
      <SimCanvas
        item={DEMO_ITEM}
        mode="loop"
        selectedId="B"
        label="Looping demo, seen from the side: a ball swings on a string. The run pauses at the top of the swing, where the string is cut. A student predicts the ball flies on the way it was swinging (amber dashed path). Then the real physics plays: it drops straight down (white marks)."
      />
      <figcaption className="grid gap-3 border-t border-stage-line px-4 py-3 text-sm sm:grid-cols-[1fr_auto] sm:items-center">
        <span className="text-stage-text">
          <span className="font-medium text-you">Predicted:</span> flies on the way it was swinging.{" "}
          <span className="font-medium text-flash">Reality:</span> drops straight down.
        </span>
        <span className="chip justify-self-start border border-you/50 text-you">Demo only · not in the lab</span>
      </figcaption>
    </figure>
  );
}
