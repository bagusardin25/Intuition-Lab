// The README quotes evidence/. When a number changes there, the sentence that is now wrong fails here.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import report from "@/evidence/eval-report.json";
import study from "@/evidence/study.json";
import tagger from "@/evidence/tagger-eval.json";

const root = fileURLToPath(new URL("../../", import.meta.url));
const readme = readFileSync(`${root}README.md`, "utf8");
const chart = readFileSync(`${root}docs/screenshots/sealed-guesses.svg`, "utf8");

const pct = (share: number) => Math.round(share * 100);
const points = (share: number) => Math.abs(share * 100).toFixed(1);
const span = (shares: number[], join: string) => `${pct(Math.min(...shares))}${join}${pct(Math.max(...shares))}%`;

const [matched, ...stress] = report.conditions;
const { before, after } = matched.labels;
const { hit, chance, stated } = matched.guessesFromPicks;
const others = (share: (c: (typeof stress)[number]) => number) => span(stress.map(share), "-");
const profile = matched.accuracy.adaptive;
const coach = tagger.claude.test;
const versusFixed = (id: string) =>
  report.conditions.find((c) => c.id === id)!.adaptiveVs.find((v) => v.policy === "fixed" && v.after === 8)!.diff;

describe("the README", () => {
  it.each([
    `In six groups of these simulated learners, ${span(report.conditions.map((c) => c.guessesFromPicks.hit), "-")} of the guesses came true. A random pick gets about ${pct(chance)}%.`,
    `${pct(hit)}% of the sealed guesses came true for simulated learners as the lab assumes them, and ${span(stress.map((c) => c.guessesFromPicks.hit), " to ")} in five groups`,
    `and ${pct(chance)}% on average.`,
    `| When the lab confirms an idea, it is there | **${pct(after.precision)}%** | ${others((c) => c.labels.after.precision)} | ${pct(before.precision)}% |`,
    `| Ideas it confirms, out of all there are | **${pct(after.recall)}%** | ${others((c) => c.labels.after.recall)} | ${pct(before.recall)}% |`,
    `| Learners with no wrong idea who get one confirmed | **${pct(after.falseLabel)}%** | ${others((c) => c.labels.after.falseLabel)} | ${pct(before.falseLabel)}% |`,
    `finds ${pct(coach.recall)}% of the ideas, and ${pct(coach.precision)}% of those it names are there. It accused no one in the ${coach.controls} sentences`,
    `caught **${coach.wrongReasonCaught} of ${coach.wrongReasonTotal}** wrong reasons behind right answers. Simple offline rules caught ${tagger.rules.test.wrongReasonCaught}.`,
    `right about ${pct(profile[8])}% of the ideas**, up from ${pct(profile[0])}% before the first. In the other five groups: ${others((c) => c.accuracy.adaptive[8])}`,
    `They say ${pct(stated)}% on average, and ${pct(hit)}% come true. In the other five groups they say ${others((c) => c.guessesFromPicks.stated)}, and ${others((c) => c.guessesFromPicks.hit)} come true.`,
    `adds ${points(versusFixed("matched"))} points over a fixed order, and loses ${points(versusFixed("priors"))} when`,
    `replies arrive within ${(tagger.claude.latency.medianMs / 1000).toFixed(1)} seconds`,
  ])("still says: %s", (sentence) => {
    expect(readme).toContain(sentence);
  });

  it("puts into words only what the results show", () => {
    expect(report.conditions).toHaveLength(6);
    expect(after.falseLabel, "two out of three false alarms").toBeLessThan(before.falseLabel / 3);
    expect(coach.falseAlarms).toBe(0);
    expect(versusFixed("matched")).toBeGreaterThan(0);
    expect(versusFixed("priors")).toBeLessThan(0);
    expect(study.participants, "real people have taken part: add their results to the README").toBe(0);
  });

  it("shows a chart with the same numbers", () => {
    for (const c of report.conditions) expect(chart, c.id).toContain(`>${pct(c.guessesFromPicks.hit)}%</text>`);
    expect(chart).toContain(`a random pick: ${pct(chance)}%`);
    expect(chart).toContain(`${report.learners.toLocaleString("en-US")} in each group`);
  });

  it("links only to files that exist", () => {
    const local = [...readme.matchAll(/(?:\]\(|src="|href=")(?!https?:)([^)"]+)/g)].map((m) => m[1]);
    expect(local.length).toBeGreaterThan(15);
    expect(local.filter((path) => !existsSync(root + path))).toEqual([]);
  });
});
