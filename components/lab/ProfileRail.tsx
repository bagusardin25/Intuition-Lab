import Link from "next/link";
import { IntuitionRow, StatusMark, testNote } from "@/components/profile/IntuitionRow";
import { Card } from "@/components/ui";
import { ITEMS } from "@/lib/data/items";
import { MISCONCEPTIONS, MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { timesTested } from "@/lib/engine";
import { opened, retests, statuses } from "@/lib/guess";
import { answeredIds } from "@/lib/session-state";
import { count } from "@/lib/text";
import type { Session } from "@/lib/types";

/** While the lab runs: how much it has seen, and the lab's word on the intuitions the student has read about. */
export function ProfileCard({ session }: { session: Session | null }) {
  const status = session && statuses(session);
  const codes = session ? opened(session).map((x) => x.code) : [];
  const newTests = session ? retests(session) : {};
  return (
    <Card as="aside" aria-label="Your intuition profile" className="p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="eyebrow">Your intuition profile</h2>
        <span className="text-sm text-ink-3">{count(session?.responses.length ?? 0, "prediction")}</span>
      </div>
      {status && codes.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {codes.map((c) => (
            <li key={c} className="flex min-h-10 items-center justify-between gap-3 text-sm font-semibold text-ink">
              <span className="py-1">
                {MISCONCEPTIONS[c].name}
                <span className="block text-xs font-normal text-ink-2">{testNote(newTests[c], status[c])}</span>
              </span>
              <StatusMark status={status[c]} tested={1} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[13px] leading-relaxed text-ink-3">The whole profile opens after the last scenario.</p>
    </Card>
  );
}

/** The whole profile, once the lab is over. */
export function ProfileRail({ session }: { session: Session }) {
  const status = statuses(session);
  const newTests = retests(session);
  const tested = timesTested(ITEMS, answeredIds(session));
  return (
    <Card as="aside" aria-label="Your intuition profile" className="p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="eyebrow">Your intuition profile</h2>
        <span className="text-sm text-ink-3">{count(session.responses.length, "prediction")}</span>
      </div>
      <ul className="mt-1 divide-y divide-line">
        {MISCONCEPTION_LIST.map((mc) => (
          <li key={mc.code}>
            <IntuitionRow
              mc={mc}
              p={session.profile.marginals[mc.code]}
              status={status[mc.code]}
              tested={tested[mc.code]}
              note={testNote(newTests[mc.code], status[mc.code])}
              compact
            />
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-line pt-3 text-[13px] leading-relaxed text-ink-3">
        Chance you hold each intuition, estimated from your predictions. Starts from assumed averages. Not a grade.{" "}
        <Link href="/method" className="underline decoration-line-strong underline-offset-2 hover:text-ink">
          How?
        </Link>
      </p>
    </Card>
  );
}
