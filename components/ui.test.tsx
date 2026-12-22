import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuessSlip } from "@/components/GuessSlip";
import { Button, Stamp, TopBar } from "@/components/ui";
import type { Guess } from "@/lib/guess";

const read = (el: React.ReactElement) =>
  renderToStaticMarkup(el)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

describe("Stamp", () => {
  it.each(["sealed", "suspected", "confirmed", "missed", "not decided"] as const)("says %s in words, not by colour alone", (kind) => {
    expect(read(<Stamp kind={kind} />)).toBe(kind);
  });

  it("lands only when asked to", () => {
    expect(renderToStaticMarkup(<Stamp kind="sealed" />)).not.toContain("animate-thunk");
    expect(renderToStaticMarkup(<Stamp kind="sealed" animate />)).toContain("animate-thunk");
  });
});

describe("Button", () => {
  it("does not submit a form unless it says so", () => {
    expect(renderToStaticMarkup(<Button>Skip</Button>)).toContain('type="button"');
    expect(renderToStaticMarkup(<Button type="submit">Send</Button>)).toContain('type="submit"');
  });
});

describe("TopBar", () => {
  it("marks one step as the current one", () => {
    const html = renderToStaticMarkup(<TopBar caption="Scenario 2 of up to 8" title="Off the edge" steps={["Predict", "Watch", "Explain", "Physics"]} step={2} />);
    expect(html.match(/<li[^>]*aria-current="step"[^>]*>.*?<\/li>/g)).toEqual([expect.stringContaining("Watch")]);
  });
});

describe("GuessSlip", () => {
  const guess: Guess = { itemId: "rollRace", code: "G3", kind: "A", optionIds: ["B", "C"], p: 0.636, chance: 2 / 3 };

  it("a guess about the pick names every option it covers and gives both odds", () => {
    const slip = read(<GuessSlip guess={guess} stamp="sealed" />);
    expect(slip).toContain("You will pick");
    expect(slip.match(/“[^”]+”/g)).toHaveLength(2);
    expect(slip).toContain("64% sure, 67% by chance");
  });

  it("a guess from a reason has no odds, because the lab has none to give", () => {
    const slip = read(<GuessSlip guess={{ ...guess, kind: "B" }} stamp="not decided" />);
    expect(slip).toContain("You will use this idea again, in your pick or in your reason.");
    expect(slip).not.toContain("%");
  });
});
