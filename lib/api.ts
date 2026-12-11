// API client matching PRD §8. With NEXT_PUBLIC_USE_MOCK=true (default until P7) it answers locally
// with the rule-based coach after a short delay, so loading states are real.

import { fallbackExplain } from "@/lib/coach/fallback";
import type { ExplainRequest, ExplainResult } from "@/lib/types";

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== "false";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function explain(req: ExplainRequest, signal?: AbortSignal): Promise<ExplainResult> {
  if (USE_MOCK) {
    await sleep(700 + Math.random() * 500);
    return fallbackExplain(req, "mock");
  }
  try {
    const res = await fetch("/api/explain", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (!res.ok) throw new Error(`explain failed: ${res.status}`);
    return (await res.json()) as ExplainResult;
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    // Network or server failure: answer locally so the lab never stalls.
    return fallbackExplain(req, "fallback");
  }
}

export interface Health {
  ok: boolean;
  providers: { name: string; configured: boolean; model?: string }[];
  version: string;
}

export async function health(): Promise<Health> {
  if (USE_MOCK) return { ok: true, providers: [], version: "mock" };
  const res = await fetch("/api/health");
  return (await res.json()) as Health;
}
