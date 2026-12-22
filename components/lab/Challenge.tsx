"use client";

import { useState } from "react";
import { Stage } from "@/components/sim/Stage";
import { BottomBar, Button, Card } from "@/components/ui";
import { CHALLENGES, tally } from "@/lib/data/challenges";
import { getItem } from "@/lib/data/items";
import type { Code } from "@/lib/types";

const nothing = () => {};

/** "Try to make your idea come true": one scenario, one slider, and a count of the tries that did not do it. */
export function Challenge({ code, tried, onTried, onDone }: { code: Code; tried: number[]; onTried: (value: number) => void; onDone: () => void }) {
  const [numbersOpen, setNumbersOpen] = useState(false);
  const { itemId, key, goal, at, noun } = CHALLENGES[code];
  const item = getItem(itemId);
  return (
    <>
      <p className="mt-2 max-w-4xl font-semibold leading-snug text-ink lg:mt-3 lg:text-lg">{goal}</p>
      <p className="mt-1 max-w-4xl text-sm leading-snug text-ink-2 lg:text-base">Move the slider under the picture. Every {noun[0]} you stop at is one try.</p>
      <div className="mt-2 grid lg:mt-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-8">
        <Stage
          item={item}
          phase="reveal"
          choice={null}
          hover={null}
          onRunDone={nothing}
          numbersOpen={numbersOpen}
          onNumbers={setNumbersOpen}
          challenge={{ key, at, onTried }}
        >
          <section aria-label="Your tries" className="mt-2.5 min-w-0 space-y-4 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0">
            <Card className="px-4 py-3">
              <p className="eyebrow">The setup</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{item.prompt}</p>
            </Card>
            <BottomBar>
              <p role="status" className="w-full bg-paper font-display text-lg font-extrabold leading-tight tracking-tight lg:text-xl">
                {tally(code, tried)}
              </p>
              <Button variant={tried.length > 0 ? "primary" : "secondary"} className="w-full" onClick={onDone}>
                {tried.length > 0 ? "Why does it never happen?" : "Skip"}
              </Button>
            </BottomBar>
          </section>
        </Stage>
      </div>
    </>
  );
}
