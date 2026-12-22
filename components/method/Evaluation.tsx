import { EvalCurve } from "@/components/method/EvalCurve";
import { Card } from "@/components/ui";
import type { TaggerMetrics } from "@/lib/coach/metrics";
import { DEFAULT_STOP } from "@/lib/engine";
import type { EvalReport } from "@/lib/eval/simulate";
import evalJson from "@/evidence/eval-report.json";
import taggerJson from "@/evidence/tagger-eval.json";

// Every number below is read from evidence/ at build time. Regenerate with `npm run eval` and `npm run eval:tagger`.

const report = evalJson as unknown as EvalReport;
const tagger = taggerJson as unknown as {
  dataset: { rows: number; test: number };
  rules: { test: TaggerMetrics };
  claude: { model: string; test: TaggerMetrics; latency: { medianMs: number } } | null;
};

const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
const points = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(1)}`;
const share = (x: number | null) => (x === null ? "–" : pct(x));

const END = DEFAULT_STOP.maxItems;
const main = report.conditions[0];

function gain(c: EvalReport["conditions"][number], after: number) {
  return c.adaptiveVs.find((d) => d.policy === "fixed" && d.after === after)!;
}

const th = "px-4 py-2.5 font-medium";
const td = "px-4 py-2.5";

export function Evaluation() {
  const worse = report.conditions.filter((c) => gain(c, 5).high < 0 || gain(c, END).high < 0);
  const { before, after } = main.labels;
  const hard = report.conditions.find((c) => c.id === "overconfident")!.labels.after;
  const taggers: [string, TaggerMetrics][] = [
    ["Offline rules", tagger.rules.test],
    ...(tagger.claude ? ([[`AI coach (${tagger.claude.model})`, tagger.claude.test]] as [string, TaggerMetrics][]) : []),
  ];
  return (
    <>
      <p>
        Can the lab find intuitions we planted ourselves? We gave {report.learners.toLocaleString("en-US")} simulated students a known set of
        intuitions and let them answer. Before any prediction, the assumed averages get {pct(main.accuracy.adaptive[0])} of the eight intuitions
        right. After {END} predictions the profile gets <span className="font-semibold text-ink">{pct(main.accuracy.adaptive[END])}</span> right.
      </p>
      <EvalCurve
        stopAt={END}
        series={[
          { key: "adaptive", label: "Adaptive order", values: main.accuracy.adaptive },
          { key: "fixed", label: "Fixed order", values: main.accuracy.fixed },
          { key: "random", label: "Random order", values: main.accuracy.random },
        ]}
      />
      <p>
        Most of that gain comes from the predictions themselves, not from their order. The lab’s order puts what it suspects to the test. For
        accuracy that makes a difference of {points(gain(main, END).diff)} points compared with our own mixed fixed order and{" "}
        {points(main.adaptiveVs.find((d) => d.policy === "random" && d.after === END)!.diff)} compared with a random one.
        {worse.length > 0 && (
          <>
            {" "}
            It can also hurt: it trails the fixed order for {worse.map((c) => `“${c.label.toLowerCase()}”`).join(" and ")} (below).
          </>
        )}
      </p>

      <h3 className="pt-2 font-display text-xl font-bold text-ink">When students don’t fit the model</h3>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <caption className="sr-only">Accuracy of the profile for six kinds of simulated learners</caption>
          <thead className="border-b border-line text-ink-3">
            <tr>
              <th scope="col" className={th}>Simulated learners</th>
              <th scope="col" className={th}>Start</th>
              <th scope="col" className={th}>After {END}</th>
              <th scope="col" className={th}>Adaptive vs fixed, points</th>
            </tr>
          </thead>
          <tbody>
            {report.conditions.map((c) => {
              const g = gain(c, END);
              return (
                <tr key={c.id} className="border-b border-line align-top last:border-0">
                  <td className={td}>
                    <span className="text-ink">{c.label}</span>
                    <span className="block text-[13px] text-ink-3">{c.description}</span>
                  </td>
                  <td className={`${td} tabular-nums`}>{pct(c.accuracy.adaptive[0])}</td>
                  <td className={`${td} font-semibold tabular-nums text-ink`}>{pct(c.accuracy.adaptive[END])}</td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    {points(g.diff)} <span className="text-ink-3">({points(g.low)} to {points(g.high)})</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <p className="text-sm text-ink-3">
        “Right” means on the correct side of 50%. Brackets show the 95% interval. Only {pct(main.stopping.stoppedBeforeMax)} of simulated learners
        reach a clear profile before prediction {END}, so expect to make all {END}.
      </p>

      <h3 className="pt-2 font-display text-xl font-bold text-ink">Why a guess has to come true first</h3>
      <p>
        One wrong answer can be a slip, so the lab confirms an intuition only after a guess about it came true. For the simulated learners, a
        confirmed intuition was really there <span className="font-semibold text-ink">{pct(after.precision)}</span> of the time. Naming everything
        at 60% or more would be right {pct(before.precision)} of the time. Of the simulated learners who held none of the eight,{" "}
        {pct(after.falseLabel)} still got a wrong name, instead of {pct(before.falseLabel)}. Overconfident ones are the hardest case, with{" "}
        {pct(hard.precision)} and {pct(hard.falseLabel)}.
      </p>
      <p>
        The price: the lab confirms only {pct(after.recall)} of the intuitions that are there, instead of {pct(before.recall)}. We chose to be wrong
        less often when we name an idea.
      </p>

      <h3 className="pt-2 font-display text-xl font-bold text-ink">Reading explanations</h3>
      <p>
        We scored the coach on {tagger.dataset.test} sentences we wrote from the FCI descriptions. They are not real student text, and we wrote
        the offline rules too, so expect lower scores in a classroom.
      </p>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">How well each coach recognises an intuition in a written explanation</caption>
          <thead className="border-b border-line text-ink-3">
            <tr>
              <th scope="col" className={th}>Coach</th>
              <th scope="col" className={th}>Tags that were right</th>
              <th scope="col" className={th}>Intuitions found</th>
              <th scope="col" className={th}>False alarms</th>
              <th scope="col" className={th}>Right answer, wrong reason</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {taggers.map(([name, m]) => (
              <tr key={name} className="border-b border-line last:border-0">
                <td className={`${td} text-ink`}>{name}</td>
                <td className={td}>{share(m.precision)}</td>
                <td className={td}>{share(m.recall)}</td>
                <td className={td}>{m.falseAlarms} of {m.controls}</td>
                <td className={td}>{m.wrongReasonCaught} of {m.wrongReasonTotal} caught</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="text-sm text-ink-3">
        {tagger.claude ? "" : "The AI coach has not been scored yet. "}
        The offline rules find only {share(tagger.rules.test.recall)} of the intuitions, so they never change your profile.
      </p>
      <p className="text-sm text-ink-3 [&_.font-mono]:text-xs">
        Reproduce: <span className="font-mono">npm run eval</span> · <span className="font-mono">npm run eval:tagger</span> · raw results in{" "}
        <span className="font-mono">evidence/</span>
      </p>
    </>
  );
}
