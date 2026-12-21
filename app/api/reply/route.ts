import { createRateLimiter } from "@/lib/coach/guard";
import { coachClose } from "@/lib/coach/llm";
import { coachModel } from "@/lib/coach/model";
import { ITEM_BY_ID } from "@/lib/data/items";
import { replyRequestSchema } from "@/lib/schemas";

const allow = createRateLimiter(20, 60_000);

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allow(ip)) return fail(429, "Too many answers in a minute. Try again shortly.");

  const parsed = replyRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "Invalid request.");

  const item = Object.hasOwn(ITEM_BY_ID, parsed.data.itemId) ? ITEM_BY_ID[parsed.data.itemId] : undefined;
  if (!item || !item.options.some((o) => o.id === parsed.data.optionId)) return fail(400, "Unknown scenario or option.");

  return Response.json(await coachClose(parsed.data, coachModel()));
}
