// Calls the coach's two API routes. If the server is unreachable or refuses, the offline coach answers in the browser.
// NEXT_PUBLIC_USE_MOCK=true skips the server entirely (UI work); a short delay keeps the loading states real.

import { fallbackClosing, fallbackExplain } from "@/lib/coach/fallback";
import type { ExplainRequest, ExplainResult, ReplyRequest, ReplyResult } from "@/lib/types";

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";

/** A little longer than the server's own limit (lib/coach/llm.ts), so the server normally answers first. */
const CLIENT_TIMEOUT_MS = 13_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${url} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** The coach reads the student's reason. On a network, timeout or server failure the lab answers locally, so it never stalls. */
export async function explain(req: ExplainRequest): Promise<ExplainResult> {
  if (USE_MOCK) {
    await sleep(700 + Math.random() * 500);
    return fallbackExplain(req, "mock");
  }
  return post<ExplainResult>("/api/explain", req).catch(() => fallbackExplain(req, "fallback"));
}

/** The coach's last word on the student's answer to its question. */
export async function closeWith(req: ReplyRequest): Promise<ReplyResult> {
  if (USE_MOCK) {
    await sleep(500);
    return fallbackClosing("mock");
  }
  return post<ReplyResult>("/api/reply", req).catch(() => fallbackClosing());
}
