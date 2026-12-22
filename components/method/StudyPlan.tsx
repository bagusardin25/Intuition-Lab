import { Card } from "@/components/ui";
import type { EvalReport } from "@/lib/eval/simulate";
import { wilson } from "@/lib/study/summary";
import evalJson from "@/evidence/eval-report.json";

// What to expect is worked out from the simulated learners, so it follows evidence/ like the numbers above it.
const simulated = (evalJson as unknown as EvalReport).conditions[0].guessesFromPicks;

/** How many guesses this many people should give, and how far the 95% interval would reach to each side, in points. */
function expected(people: number) {
  const guesses = Math.round(people * simulated.perLearner);
  const [low, high] = wilson(simulated.hit * guesses, guesses);
  return { guesses, points: Math.round((high - low) * 50) };
}

const [FEW, MANY] = [12, 20];

/** The plan of the test with real people, fixed before the first of them. `npm run study` counts exactly this (lib/study/summary.ts). */
export function StudyPlan() {
  const [few, many] = [expected(FEW), expected(MANY)];
  const plan: [string, React.ReactNode][] = [
    ["Question", "Do the lab’s sealed guesses about real people come true more often than a random pick would?"],
    [
      "Who",
      `At least ${FEW} people, ${MANY} if we find them. They are 18 or older, can read English, do not study or teach physics, and have not used the lab before. Each file has a random code and no name.`,
    ],
    ["What they do", "The lab as it is, once: up to eight scenarios with the explanation after each one, and the challenge and the new test if they want them."],
    [
      "Main measure",
      "Guesses that came from picks: the share that came true, with its 95% interval, beside a random pick on the same guesses. They beat chance if the whole interval lies above the random pick.",
    ],
    ["Counted apart", "Guesses that came from a reason, because the AI coach has a say in whether they came true."],
    ["Also reported", "Right picks with a wrong reason, among those the AI coach could judge. What the new tests said. How long it took."],
    ["What counts", "Every file we get, also from people who stopped early, once per person. Our own trial runs are marked and left out."],
    ["What stays fixed", "The physics, the scenarios and the steps do not change after the first person. Each file names the version of the lab it came from."],
  ];
  return (
    <>
      <p>We wrote this plan on 22 December 2026, before anyone took part.</p>
      <Card className="px-4 sm:px-5">
        <dl className="divide-y divide-line text-[15px]">
          {plan.map(([term, text]) => (
            <div key={term} className="grid gap-x-6 py-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <dt className="font-semibold text-ink">{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p>
        This is a small test. Going by the simulated learners, {FEW} people give about {few.guesses} guesses from picks, so the interval would reach about{" "}
        {few.points} points to each side. With {MANY} people it is about {many.guesses} guesses and {many.points} points. The interval treats every guess
        as separate, although one person gives several.
      </p>
      <p>
        A random pick is a low bar, because people do not pick at random. The explanation opens before the next guess, so a guess can also miss because
        someone has just learned something. These are adults and not pupils, and there is no comparison group, so this test says nothing about how much
        anyone learns. We will publish the result either way.
      </p>
    </>
  );
}
