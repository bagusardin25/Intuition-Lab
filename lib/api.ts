// API client matching PRD §8. If the server is unreachable or refuses, the offline coach answers in the browser.
// NEXT_PUBLIC_USE_MOCK=true skips the server entirely (UI work); a short delay keeps the loading states real.

import { fallbackExplain } from "@/lib/coach/fallback";
import type { ExplainRequest, ExplainResult } from "@/lib/types";

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

/** A little longer than the server's own limit (lib/coach/llm.ts), so the server normally answers first. */
const CLIENT_TIMEOUT_MS = 13_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function explain(req: ExplainRequest): Promise<ExplainResult> {
  if (USE_MOCK) {
    await sleep(700 + Math.random() * 500);
    return fallbackExplain(req, "mock");
  }
  try {
    const res = await fetch("/api/explain", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`explain failed: ${res.status}`);
    return (await res.json()) as ExplainResult;
  } catch {
    // Network, timeout or server failure: answer locally so the lab never stalls.
    return fallbackExplain(req, "fallback");
  }
}

