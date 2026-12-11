import Link from "next/link";
import { LandingDemo } from "@/components/LandingDemo";
import { StrobeRule } from "@/components/brand/StrobeRule";
import { MISCONCEPTION_LIST } from "@/lib/data/misconceptions";

const STEPS = [
  { n: "01", title: "Predict", body: "The setup plays and freezes at the decision moment. Pick what happens next and how sure you are." },
  { n: "02", title: "Watch", body: "The real physics runs over your prediction, with live forces, speeds and a graph. The gap is the lesson." },
  { n: "03", title: "Explain", body: "Say why in one sentence. A coach answers your reasoning with a question — never the answer." },
  { n: "04", title: "Upgrade", body: "Your profile shows which intuitions to work on, and the predictions behind each one." },
];

const ENGINE = [
  {
    k: "Forces in, motion out",
    body: "Every run is computed from the forces on each body — weight, tension, contact, thrust, drag — and a = ΣF / m, stepped every millisecond (4th-order Runge–Kutta). Nothing is a pre-drawn animation.",
  },
  {
    k: "Exact moments",
    body: "The instant a string snaps, a ball leaves the table or two bumpers touch is found by root-finding, so the numbers on screen are the moment itself, not the nearest frame.",
  },
  {
    k: "Checked against the textbook",
    body: "Automated tests compare each run with closed-form answers: landing time √(2h/g), tension m v²/r, stopping distance v²/(2μg), conserved momentum, equal and opposite forces.",
  },
];

const EVIDENCE = [
  {
    stat: "0.23",
    body: "Average conceptual gain after traditional intro mechanics — interactive teaching roughly doubles it.",
    cite: "Hake 1998 · 6,542 students",
    href: "https://web.mit.edu/jrankin/www/Active_Learning/hake_active_phys.pdf",
  },
  {
    stat: "17%",
    body: "Lower exam scores once high-school students lost an unguarded AI tutor that had boosted their practice scores.",
    cite: "Bastani et al. · PNAS 2025",
    href: "https://doi.org/10.1073/pnas.2422633122",
  },
  {
    stat: "8",
    body: "Intuitions the lab looks for, taken from the Force Concept Inventory's taxonomy of misconceptions.",
    cite: "Hestenes, Wells & Swackhamer 1992",
    href: "https://davidhestenes.net/modeling/R&E/FCI.PDF",
  },
];

export default function Home() {
  return (
    <main>
      {/* Hero: the product's idea in one frame */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-16">
        <div>
          <p className="eyebrow">A physics lab that checks intuitions, not answers</p>
          <h1 className="mt-4 font-display text-[48px] font-extrabold uppercase leading-[0.95] sm:text-[72px]">
            Your grade says you understand physics.{" "}
            <span className="mt-2 block">
              <mark className="bg-you px-1.5 text-ink [box-decoration-break:clone]">Your intuition</mark> might disagree.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
            Predict what happens before each simulation runs. Intuition Lab reads your predictions for the
            pre-Newtonian ideas that grades never catch — then runs the real physics over your guess.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/lab" className="btn-primary h-11 px-5">
              Start the 5-minute lab
            </Link>
            <Link href="/method" className="btn-secondary h-11 px-5">
              How it’s evaluated
            </Link>
          </div>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">
            No signup · 5–8 predictions · answers stay in your browser
          </p>
        </div>
        <LandingDemo />
      </section>

      {/* The loop, on a plate */}
      <section className="bg-stage text-flash" aria-labelledby="how">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-stage-text">How a scenario works</p>
          <h2 id="how" className="mt-3 font-display text-[40px] font-extrabold uppercase leading-none sm:text-[52px]">
            Predict. Watch. Explain.
          </h2>
          <StrobeRule className="mt-8 h-auto w-full max-w-4xl" />
          <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t border-stage-line pt-4">
                <span className="font-mono text-xs text-you">{s.n}</span>
                <h3 className="mt-1 font-display text-2xl font-bold uppercase">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-stage-text">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Physics credibility */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="engine">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <p className="eyebrow">The simulation</p>
            <h2 id="engine" className="mt-3 font-display text-[36px] font-extrabold uppercase leading-none sm:text-[44px]">
              Computed, not animated.
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              A lab that diagnoses physics intuitions has to get the physics right. Open Explore after any run to change the
              mass, speed, friction or air resistance and watch the same laws produce a new answer.
            </p>
            <Link href="/method#physics" className="mt-5 inline-block font-mono text-[12px] uppercase tracking-[0.06em] text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              Models, parameters and tests →
            </Link>
          </div>
          <ul className="grid gap-x-8 sm:grid-cols-3">
            {ENGINE.map((e) => (
              <li key={e.k} className="border-t-2 border-ink pt-4">
                <h3 className="font-display text-xl font-bold uppercase leading-tight">{e.k}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{e.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* The intuitions */}
      <section className="border-y border-line bg-surface" aria-labelledby="intuitions">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <p className="eyebrow">What the lab listens for</p>
            <h2 id="intuitions" className="mt-3 font-display text-[36px] font-extrabold uppercase leading-none sm:text-[44px]">
              Eight intuitions a grade can’t see.
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              Students can solve F&nbsp;=&nbsp;ma problems and still believe these. Each prediction you make is
              evidence for or against them. The lab chooses the next scenario that best tells them apart.
            </p>
          </div>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {MISCONCEPTION_LIST.map((m) => (
              <li key={m.code} className="border-b border-line py-3.5">
                <p className="text-[15px] text-ink">“{m.studentPhrase}”</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-3">
                  <span className="rounded-[2px] bg-ink px-1.5 py-px font-mono text-[10.5px] text-paper" title={`FCI taxonomy: ${m.fciRef}`}>{m.code}</span>
                  {m.name}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Evidence */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="why">
        <p className="eyebrow">The research behind it</p>
        <h2 id="why" className="mt-3 font-display text-[36px] font-extrabold uppercase leading-none sm:text-[44px]">
          Why intuitions, not answers.
        </h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {EVIDENCE.map((e) => (
            <div key={e.stat} className="border-t border-line pt-5">
              <p className="font-display text-[64px] font-extrabold leading-none">{e.stat}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{e.body}</p>
              <a href={e.href} target="_blank" rel="noreferrer" className="mt-2 inline-block font-mono text-[11px] text-ink-3 underline decoration-line-strong underline-offset-2 hover:text-ink">
                {e.cite}
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Closing call */}
      <section className="bg-ink text-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-4 py-12 sm:px-6">
          <p className="max-w-2xl font-display text-[28px] font-bold uppercase leading-tight sm:text-[34px]">
            Five minutes, five to eight predictions, one honest picture of how you think about motion.
          </p>
          <Link href="/lab" className="btn-flash h-11 px-5">
            Start the lab
          </Link>
        </div>
      </section>

      <footer>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3 sm:px-6">
          <span>Intuition Lab · built for ConstructEd 2026</span>
          <span className="flex gap-4">
            <Link href="/method" className="hover:text-ink">How it works</Link>
            <Link href="/method#limits" className="hover:text-ink">Honest limits</Link>
          </span>
        </div>
      </footer>
    </main>
  );
}
