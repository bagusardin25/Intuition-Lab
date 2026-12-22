import { ProfileRail } from "@/components/lab/ProfileRail";
import { HomeLink } from "@/components/SiteHeader";
import { Button } from "@/components/ui";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { DEFAULT_STOP } from "@/lib/engine";
import { statuses } from "@/lib/guess";
import { count } from "@/lib/text";
import type { Session } from "@/lib/types";

/**
 * "Profile ready": the first screen that may name every intuition. Only a guess that came true is called worth a closer look.
 * `study`: the last step of the test with real people, which comes before the profile.
 */
export function Checkpoint({ session, onFinish, restart, study }: { session: Session; onFinish: () => void; restart: React.ReactNode; study?: React.ReactNode }) {
  const m = session.profile.marginals;
  const status = statuses(session);
  const confirmed = MISCONCEPTION_LIST.filter((mc) => status[mc.code] === "confirmed").sort((a, b) => m[b.code] - m[a.code]);
  const suspected = MISCONCEPTION_LIST.filter((mc) => status[mc.code] === "suspected").length;
  const uncertain = MISCONCEPTION_LIST.filter((mc) => m[mc.code] > DEFAULT_STOP.lo && m[mc.code] < DEFAULT_STOP.hi).length;
  const predictions = count(session.responses.length, "prediction");
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-10 pt-2 sm:px-6 lg:pt-10">
      <HomeLink />
      <div className="grid gap-8 max-lg:mt-2 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="self-start rounded-card bg-stage p-6 text-flash sm:p-8">
          <p className="text-sm font-semibold text-stage-text">Profile ready after {predictions}</p>
          <h1 id="now" tabIndex={-1} className="mt-2 font-display text-4xl font-extrabold leading-[1.05] tracking-tight focus:outline-none sm:text-5xl">
            Your intuitions have a shape.
          </h1>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-stage-text">
            {uncertain === 0
              ? `${predictions} gave a clear picture of every intuition.`
              : `After ${predictions}, ${count(uncertain, "intuition")} ${uncertain > 1 ? "are" : "is"} still uncertain.`}
          </p>
          {confirmed.length > 0 ? (
            <div className="mt-6">
              <p className="text-sm font-semibold text-stage-text">Worth a closer look</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {confirmed.map((mc) => (
                  <li key={mc.code} className="chip bg-you text-[13px] font-semibold text-ink">
                    {mc.name}
                    <span className="font-mono text-xs">{Math.round(m[mc.code] * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            suspected > 0 && <p className="mt-6 font-semibold text-you">{count(suspected, "intuition")} suspected, not confirmed yet.</p>
          )}
          {study}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button variant={study ? "ghost" : "flash"} onClick={onFinish}>
              See my profile
            </Button>
            {restart}
          </div>
        </section>
        <ProfileRail session={session} />
      </div>
    </main>
  );
}
