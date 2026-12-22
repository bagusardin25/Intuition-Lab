import type { Metadata } from "next";
import { GuessSlip } from "@/components/GuessSlip";
import { Evaluation } from "@/components/method/Evaluation";
import { StudyPlan } from "@/components/method/StudyPlan";
import { Reveal } from "@/components/Reveal";
import { ButtonLink, Card, SampleTag, Stamp } from "@/components/ui";
import { ITEMS, RETEST_ITEMS, getItem } from "@/lib/data/items";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";
import { SUSPECT_AT, nextGuess } from "@/lib/guess";
import { newSession, predict } from "@/lib/session-state";

export const metadata: Metadata = {
  title: "How it works — Intuition Lab",
};

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="border-t-2 border-ink/10 py-12">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={`${id}-h`} className="mt-1 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      <div className="mt-5 space-y-4 text-[16px] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

/** One guess, made by the same code as in the lab, and what each stamp means. Cached: a session carries the time. */
async function SealedGuess() {
  "use cache";
  const first = getItem("brokenString");
  const pick = first.options.find((o) => o.signature.includes("I5"))!;
  const guess = nextGuess(predict(newSession("example"), first.id, pick.id, 2))!;
  return (
    <div className="grid gap-x-8 gap-y-6 pt-2 sm:grid-cols-2">
      <div>
        <SampleTag>Example, computed by the lab’s own model</SampleTag>
        <Reveal className="mt-3">
          <GuessSlip guess={guess} stamp="sealed" animate />
        </Reveal>
        <p className="mt-3 text-sm text-ink-3">
          Written after one prediction, in “{first.title}”: the student picked “{pick.label}” and was fairly sure.
        </p>
      </div>
      <dl className="space-y-3.5 text-sm">
        <div>
          <dt><Stamp kind="suspected" /></dt>
          <dd className="mt-1">At {Math.round(SUSPECT_AT * 100)}% or more, or the AI coach heard the idea in a reason.</dd>
        </div>
        <div>
          <dt><Stamp kind="sealed" /></dt>
          <dd className="mt-1">The guess is written down before the scenario shows.</dd>
        </div>
        <div>
          <dt><Stamp kind="confirmed" /></dt>
          <dd className="mt-1">The guess came true.</dd>
        </div>
        <div>
          <dt><Stamp kind="missed" /></dt>
          <dd className="mt-1">The guess did not come true.</dd>
        </div>
        <div>
          <dt><Stamp kind="not decided" /></dt>
          <dd className="mt-1">The guess was about your reason, and there was none the AI coach could read.</dd>
        </div>
      </dl>
    </div>
  );
}

export default function MethodPage() {
  const counts = Object.fromEntries(MISCONCEPTION_LIST.map((m) => [m.code, ITEMS.filter((i) => i.relevant.includes(m.code)).length]));
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="eyebrow">Method &amp; evaluation</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
        How Intuition Lab decides <mark className="marker marker-draw">what you think.</mark>
      </h1>
      <p className="mt-5 text-[17px] leading-relaxed text-ink-2">
        A short, honest account of the model, the evaluation, and what it can’t tell you yet. Everything here can be
        reproduced from the repository.
      </p>
      <nav aria-label="On this page" className="mb-12 mt-8 flex flex-wrap gap-2 text-sm">
        {[
          ["#idea", "The idea"],
          ["#measures", "What it measures"],
          ["#engine", "The model"],
          ["#physics", "The physics"],
          ["#evaluation", "Evaluation"],
          ["#limits", "Limits"],
          ["#study", "First test"],
          ["#pilot", "Pilot plan"],
          ["#sources", "Sources"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-full border-2 border-ink/15 bg-surface px-4 font-semibold text-ink-2 hover:border-ink hover:text-ink">
            {label}
          </a>
        ))}
      </nav>

      <Section id="idea" eyebrow="01" title="Predict, observe, explain — with a diagnosis underneath.">
        <p>
          Physics education research has shown for three decades that students can pass mechanics while keeping
          pre-Newtonian intuitions (Hestenes, Wells &amp; Swackhamer, 1992). Asking for a prediction before showing the
          outcome is a classic way to surface them (Predict–Observe–Explain; White &amp; Gunstone, 1992), and a
          confidently wrong prediction is an especially good moment to learn (the hypercorrection effect).
        </p>
        <p>
          Intuition Lab adds one thing: each choice is treated as <em>evidence</em> about specific intuitions, so the lab
          can suspect the ones a student holds, then pick a scenario that puts the suspicion to the test.
        </p>
      </Section>

      <Section id="measures" eyebrow="02" title="Eight intuitions from the FCI taxonomy.">
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line text-ink-3">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Intuition</th>
                <th scope="col" className="px-4 py-2.5 font-medium">FCI code</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">Prior</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2.5 font-medium">Items</th>
              </tr>
            </thead>
            <tbody>
              {MISCONCEPTION_LIST.map((m) => (
                <tr key={m.code} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-4 py-2.5 text-ink">{m.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{m.fciRef}</td>
                  <td className="px-4 py-2.5 font-mono">{Math.round(m.prior * 100)}%</td>
                  <td className="px-4 py-2.5 font-mono">{counts[m.code]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="text-sm text-ink-3">
          Priors are assumed, literature-informed starting points — not measured prevalence. CI groups CI2 (force
          compromise) and CI3 (last force determines motion). {ITEMS.length} prediction items in 6 scenario families, and{" "}
          {RETEST_ITEMS.length} more scenarios kept for the new tests, one per family. The situations are classic mechanics
          contexts drawn by us, and no FCI item is reproduced.
        </p>
      </Section>

      <Section id="engine" eyebrow="03" title="A small Bayesian model, fully deterministic.">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            <span className="text-ink">Belief.</span> For each intuition the lab keeps the probability that you hold it. It
            never goes below 5% or above 95%: two to four scenarios per intuition cannot support more.
          </li>
          <li>
            <span className="text-ink">Response model.</span> Someone holding an intuition usually picks the option that
            intuition predicts; someone holding none usually picks the correct one; a 12% slip covers the rest. Your
            confidence sets how much the answer counts: an unsure pick is mixed with random guessing (weight 0.55), a
            certain pick almost not at all (0.92).
          </li>
          <li>
            <span className="text-ink">Update.</span> After each prediction the lab computes the exact posterior over
            the 2–8 combinations of intuitions that item touches, then folds it back into the per-intuition
            probabilities.
          </li>
          <li>
            <span className="text-ink">Explanations.</span> You give your reason before you see what happens. The AI
            coach tags it, and a tag counts as evidence (it multiplies the odds by at most 10). A right answer with a wrong
            reason is not counted in your favour. A wrong answer with real physics that misses a stated condition, such as
            friction on ice that has none, is not counted against you. Your answer to the coach’s question changes nothing.
            When the AI is unavailable, a simpler offline coach replies and the profile stays as it was.
          </li>
          <li>
            <span className="text-ink">Next scenario.</span> When the lab suspects an intuition (60% or more, or the AI
            coach heard it in a reason), it writes down a guess about your next answer before you see the scenario, once per
            intuition. Otherwise it picks the unanswered item with the largest expected information gain — the one whose
            answer is expected to shrink uncertainty the most. From the sixth scenario on, an intuition that looks likely
            after a single scenario is tested again first. The lab stops after 8 scenarios, or after 5 to 7 when it has no
            guess left to make, every probability is below 20% or above 80% and nothing likely was tested only once.
          </li>
          <li>
            <span className="text-ink">Words.</span> The profile calls an intuition confirmed only after a sealed guess about
            it came true. Until then the word is suspected. A right answer with a right reason, in a scenario that tests the
            intuition, clears a suspected one. Only a new test can clear a confirmed one.
          </li>
          <li>
            <span className="text-ink">Repair.</span> When a sealed guess about you came true, two optional steps come before the
            explanation. First you try to make your idea come true with one slider. It cannot: a test runs every position of
            that slider. Then you can take one new test, a scenario of the same family that the lab has not shown yet. A right
            answer with a right reason clears the intuition, and your profile says “Not seen in 1 new test”. If the idea is
            still in your answer or your reason, it stays confirmed. It also stays confirmed when your answer is right but there
            is no reason the AI coach could judge. A new test changes no percentage.
          </li>
        </ol>
        <SealedGuess />
        <p className="text-sm text-ink-3 [&_.font-mono]:text-xs">
          Code: <span className="font-mono">lib/engine/index.ts</span>, <span className="font-mono">lib/guess.ts</span>,{" "}
          <span className="font-mono">lib/data/challenges.ts</span> · tests: <span className="font-mono">lib/engine/engine.test.ts</span>,{" "}
          <span className="font-mono">lib/guess.test.ts</span>, <span className="font-mono">lib/data/challenges.test.ts</span>
        </p>
      </Section>

      <Section id="physics" eyebrow="04" title="The physics: computed from forces, checked against the textbook.">
        <p>
          Each scenario is a list of bodies and the forces acting on them. At every step the engine adds up the forces,
          sets a&nbsp;=&nbsp;ΣF&nbsp;/&nbsp;m for each body, and advances position and velocity with a 4th-order
          Runge–Kutta step of 1&nbsp;ms. Moments that change the rules — the string snaps, the ball leaves the table,
          the bumpers touch or separate, the puck stops — are found by root-finding to within 10⁻¹² s, and the forces
          switch at that exact instant. The arrows, gauges, readouts and graph on the stage are read from the same run.
        </p>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-line text-ink-3">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Scenario</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Law on the stage</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Simplifications</th>
              </tr>
            </thead>
            <tbody>
              {ITEMS.map((it) => (
                <tr key={it.id} className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-2.5 text-ink">{it.title}</td>
                  <td className="px-4 py-2.5 font-mono text-xs leading-relaxed">{it.sim.law(it.real, it.sim.params).equation}</td>
                  <td className="px-4 py-2.5 text-[13px] leading-relaxed">{it.brief.assumptions.join(" ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p>Constants and contact models:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>g = 9.81 m/s². Air resistance is off unless a scenario’s Explore panel switches it on; then it is quadratic drag, F = ½ ρ C<sub>d</sub> A v² with ρ = 1.2 kg/m³.</li>
          <li>Bodies are point masses for their motion (no rotation). Strings and tubes are massless and frictionless; a snapped string pulls with zero force from that instant.</li>
          <li>The crash uses a Hunt–Crossley bumper, F = d (k + λ ḋ) with k = 3×10⁵ N/m and λ set from the coefficient of restitution, so the force starts and ends at zero. The push uses critically damped bumpers (k = 2×10⁵ N/m).</li>
          <li>The ice-hockey stick is a constant force for 50 ms (impulse F·Δt). Friction, when switched on, is μ m g against the direction of sliding.</li>
        </ul>
        <p>What the automated tests check (each against a closed-form answer):</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Ball off a table: leaves the edge at d / v, lands after √(2h/g), follows y = y₀ − g x² / (2v²), conserves energy.</li>
          <li>String or tube: radius and speed stay constant, tension equals m v² / r at every frame, the ball leaves along the tangent.</li>
          <li>Drop race: 1 kg and 10–100 kg balls land at the same instant without air; with air the denser one leads by less than 0.1 s.</li>
          <li>Puck: the hit’s impulse gives exactly Δv; frictionless ice keeps it constant; with friction it stops after v/(μg) over v²/(2μg).</li>
          <li>Space probe: a 600 N, 1.2 s burn on 500 kg adds 1.44 m/s; a steady burn traces y = y₀ + ½ a τ².</li>
          <li>Crash and push: forces equal and opposite at every instant, momentum conserved, no energy created, restitution within ±0.05 of the setting, push on the car = m<sub>car</sub> a.</li>
          <li>Every option shares the real setup until the decision moment, and every correct option is the simulated run itself.</li>
        </ul>
        <p className="text-sm text-ink-3 [&_.font-mono]:text-xs">
          Code: <span className="font-mono">lib/physics/core.ts</span>, <span className="font-mono">lib/physics/models.ts</span> · tests:{" "}
          <span className="font-mono">lib/physics/models.test.ts</span>, <span className="font-mono">lib/physics/physics.test.ts</span> · run with{" "}
          <span className="font-mono">npm test</span>
        </p>
      </Section>

      <Section id="evaluation" eyebrow="05" title="Evaluation">
        <Evaluation />
      </Section>

      <Section id="limits" eyebrow="06" title="Honest limits">
        <ul className="list-disc space-y-2 pl-5">
          <li>Simulated learners show the engine works as designed. They do not show that students learn more. They never take the challenge or a new test, so nothing shows yet that those help.</li>
          <li>Intuitions are situation-dependent. “Confirmed” means that one guess came true, not that you always think this way. “Not seen in 1 new test” does not mean that the idea is gone.</li>
          <li>Priors are assumptions. Eight intuitions, twelve items and six new tests cover a slice of mechanics only.</li>
          <li>The offline coach (used when AI is unavailable) recognises only common phrasings.</li>
          <li>The coach replies in your language. Its replies are checked for giving the answer away, but that check reads English best.</li>
          <li>No real student data has been collected. Your explanation and your answer to the coach, with the scenario, your prediction and how sure you were, are sent to the AI coach (Claude, by Anthropic). Everything else stays in your browser.</li>
        </ul>
      </Section>

      <Section id="study" eyebrow="07" title="First test with real people (planned, not run)">
        <StudyPlan />
      </Section>

      <Section id="pilot" eyebrow="08" title="Pilot plan (proposed, not run)">
        <p>
          Two weeks in an intro physics class or tutoring program. Pre/post conceptual test using items that are not in
          the lab’s bank. A comparison group uses the same simulations without predictions or the profile. Anonymous
          session codes, no personal data, teacher consent.
        </p>
        <p>
          Success means a higher normalized gain on the targeted intuitions and fewer high-confidence errors on the
          post-test. We will publish the result either way.
        </p>
      </Section>

      <Section id="sources" eyebrow="09" title="Sources">
        <ul className="space-y-2 text-[15px]">
          <li>Hestenes, Wells &amp; Swackhamer (1992). Force Concept Inventory. <em>The Physics Teacher</em> 30, 141–158 (Table II).</li>
          <li>Hake (1998). Interactive-engagement versus traditional methods. <em>Am. J. Phys.</em> 66(1), 64–74.</li>
          <li>Newcombe (1998). Two-sided confidence intervals for the single proportion. <em>Statistics in Medicine</em> 17, 857–872.</li>
          <li>Bastani et al. (2025). Generative AI without guardrails can harm learning. <em>PNAS</em> 122(26). doi:10.1073/pnas.2422633122</li>
          <li>White &amp; Gunstone (1992). <em>Probing Understanding.</em> Falmer Press.</li>
          <li>Butterfield &amp; Metcalfe (2001). Errors committed with high confidence are hypercorrected. <em>JEP: LMC</em> 27(6).</li>
        </ul>
      </Section>

      <div className="border-t-2 border-ink/10 pt-8">
        <ButtonLink href="/lab">Try the lab</ButtonLink>
      </div>
    </main>
  );
}
