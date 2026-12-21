import { createCache, createRateLimiter } from "@/lib/coach/guard";
import { coachExplain } from "@/lib/coach/llm";
import { coachModel } from "@/lib/coach/model";
import { ITEM_BY_ID } from "@/lib/data/items";
import { explainRequestSchema } from "@/lib/schemas";
import type { ExplainRequest, ExplainResult } from "@/lib/types";

const allow = createRateLimiter(20, 60_000);
const cache = createCache<ExplainResult>(300);

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allow(ip)) return fail(429, "Too many explanations in a minute. Try again shortly.");

  const parsed = explainRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Invalid request.");

  const item = Object.hasOwn(ITEM_BY_ID, parsed.data.itemId) ? ITEM_BY_ID[parsed.data.itemId] : undefined;
  if (!item || !item.options.some((o) => o.id === parsed.data.optionId)) return fail(400, "Unknown scenario or option.");

  const req: ExplainRequest = { ...parsed.data, correctOptionId: item.correctOptionId };
  const key = JSON.stringify([req.itemId, req.optionId, req.confidence, req.explanation.toLowerCase()]);
  const cached = cache.get(key);
  if (cached) return Response.json(cached);

  const result = await coachExplain(req, coachModel());
  if (result.source === "llm") cache.set(key, result);
  return Response.json(result);
}
