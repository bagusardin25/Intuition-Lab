import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as explain } from "@/app/api/explain/route";
import { POST as reply } from "@/app/api/reply/route";
import { ITEMS, RETEST_ITEMS } from "@/lib/data/items";
import { explainRequestSchema, replyRequestSchema } from "@/lib/schemas";
import type { ExplainResult, Item } from "@/lib/types";

// Without a key the offline coach answers, so nothing here leaves the machine. What counts is which scenarios the routes know.
beforeEach(() => vi.stubEnv("ANTHROPIC_API_KEY", ""));
afterEach(() => vi.unstubAllEnvs());

const post = (route: (r: Request) => Promise<Response>, body: object) =>
  route(new Request("http://localhost/", { method: "POST", headers: { "x-forwarded-for": JSON.stringify(body) }, body: JSON.stringify(body) }));
const explaining = (itemId: string, optionId: string) => post(explain, { itemId, optionId, correctOptionId: "A", confidence: 2, explanation: "I had a feeling" });
const replying = (itemId: string) => post(reply, { itemId, optionId: "A", explanation: "I had a feeling", question: "Why?", answer: "no idea" });

const wrong = (item: Item) => item.options.filter((o) => o.signature.length > 0);

describe("the coach's routes", () => {
  it.each([...ITEMS, ...RETEST_ITEMS].map((i) => [i.title, i] as const))("know “%s”", async (_, item) => {
    for (const o of item.options) {
      const res = await explaining(item.id, o.id);
      expect(res.status, o.id).toBe(200);
      expect(await res.json()).toMatchObject({ source: "fallback", followUp: expect.stringContaining("?") });
    }
    expect((await replying(item.id)).status).toBe(200);
  });

  it("have a question of their own for each new test, after a right pick and after each idea", async () => {
    const asked = await Promise.all(
      RETEST_ITEMS.flatMap((i) => ["A", ...new Set(wrong(i).map((o) => o.signature[0]).map((c) => wrong(i).find((o) => o.signature[0] === c)!.id))].map((id) => explaining(i.id, id))),
    );
    const questions = await Promise.all(asked.map(async (r) => ((await r.json()) as ExplainResult).followUp));
    expect(new Set(questions).size).toBe(6 + 8); // six right picks, eight intuitions
  });

  // the consent for the test with real people, /method and the README list what leaves the browser: change them with this
  it("are sent the scenario, the pick, how sure it was and the student's own sentences, and nothing else", () => {
    expect(Object.keys(explainRequestSchema.shape)).toEqual(["itemId", "optionId", "correctOptionId", "confidence", "explanation"]);
    expect(Object.keys(replyRequestSchema.shape)).toEqual(["itemId", "optionId", "explanation", "question", "answer"]);
  });

  it("refuse a scenario or an option that does not exist", async () => {
    for (const res of [explaining("nope", "A"), explaining("toString", "A"), explaining("fasterSpin", "Z"), replying("nope")]) expect((await res).status).toBe(400);
  });
});
