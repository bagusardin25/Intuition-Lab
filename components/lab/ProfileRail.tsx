"use client";

import Link from "next/link";
import { IntuitionRow } from "@/components/profile/IntuitionRow";
import { Card } from "@/components/ui";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { count } from "@/lib/text";
import type { Code, Marginals } from "@/lib/types";

export function ProfileRail({
  marginals,
  previous,
  answered,
  tested,
}: {
  marginals: Marginals;
  previous?: Marginals | null;
  answered: number;
  tested: Record<Code, number>;
}) {
  const top = [...MISCONCEPTION_LIST].sort((a, b) => marginals[b.code] - marginals[a.code])[0];
  const body = (
    <div className="divide-y divide-line">
      {MISCONCEPTION_LIST.map((mc) => (
        <IntuitionRow
          key={mc.code}
          mc={mc}
          p={marginals[mc.code]}
          tested={tested[mc.code]}
          delta={previous ? marginals[mc.code] - previous[mc.code] : undefined}
          compact
        />
      ))}
    </div>
  );
  return (
    <Card as="aside" aria-label="Your intuition profile" className="p-4">
      {/* Mobile: collapsible */}
      <details className="lg:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
          <span>
            <span className="eyebrow block">Intuition profile</span>
            <span className="text-sm text-ink">
              {answered === 0 ? (
                "Updates after your first prediction"
              ) : (
                <>
                  Top: {top.name}, <span className="font-mono">{Math.round(marginals[top.code] * 100)}%</span>
                </>
              )}
            </span>
          </span>
          <span className="text-sm font-semibold text-ink underline underline-offset-2">Show</span>
        </summary>
        <div className="mt-2">{body}</div>
      </details>
      <div className="hidden lg:block">
        <div className="flex items-baseline justify-between">
          <h2 className="eyebrow">Intuition profile</h2>
          <span className="text-sm text-ink-3">{count(answered, "prediction")}</span>
        </div>
        <div className="mt-1">{body}</div>
      </div>
      <p className="mt-3 border-t border-line pt-3 text-[13px] leading-relaxed text-ink-3">
        Chance you hold each intuition, estimated from your predictions. Starts from assumed averages. Not a grade.{" "}
        <Link href="/method" className="underline decoration-line-strong underline-offset-2 hover:text-ink">
          How?
        </Link>
      </p>
    </Card>
  );
}
