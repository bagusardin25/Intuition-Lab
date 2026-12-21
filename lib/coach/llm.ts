// AI coach: Claude tags the explanation and replies with a question. If that fails, the offline rules answer. Server only.

import type { AnthropicLanguageModelOptions } from "@ai-sdk/anthropic";
import { generateText, Output } from "ai";
import type { z } from "zod";
import { fallbackClosing, fallbackExplain } from "@/lib/coach/fallback";
import { CLOSING_SYSTEM, COACH_SYSTEM, closingPrompt, coachPrompt } from "@/lib/coach/prompt";
import type { CoachModel } from "@/lib/coach/model";
import { getItem } from "@/lib/data/items";
import { closingOutputSchema, coachOutputSchema, type CoachOutput } from "@/lib/schemas";
import type { ExplainRequest, ExplainResult, ExplainTag, Item, ReplyRequest, ReplyResult } from "@/lib/types";

/** Longest wait for the model, retry included, before the offline coach answers. */
export const COACH_TIMEOUT_MS = 9000;

const MAX_REPLY = 280;
const CLEAR_TAG = 0.7;

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * Does the coach give the answer away: the correct option in full, or the name of the law? The option is only
 * recognised in English; for other languages the lab relies on the instructions in lib/coach/prompt.ts.
 */
export function leaksAnswer(text: string, item: Item): boolean {
  const correct = item.options.find((o) => o.id === item.correctOptionId)!;
  const t = words(text);
  return t.includes(words(correct.label)) || /\bnewton s (first|second|third)\b/.test(t) || /\b(first|second|third) law\b/.test(t) || /\bhukum (ke )?(newton|pertama|kedua|ketiga|[123])\b/.test(t);
}

function toTags(raw: CoachOutput["tags"]): ExplainTag[] {
  const best = new Map<ExplainTag["code"], number>();
  for (const { code, probability } of raw) {
    if (!Number.isFinite(probability)) continue;
    const p = Math.min(1, Math.max(0, probability));
    best.set(code, Math.max(p, best.get(code) ?? 0));
  }
  return [...best].map(([code, p]) => ({ code, p })).sort((a, b) => b.p - a.p);
}

/** Applies the guardrails to a model's answer. Tags are kept; an unusable reply is swapped for the offline one. */
export function finishReply(raw: CoachOutput, req: ExplainRequest): Pick<ExplainResult, "tags" | "reasoningCorrect" | "overlooked" | "coachReply" | "followUp"> {
  const item = getItem(req.itemId);
  const offline = fallbackExplain(req);
  const tags = toTags(raw.tags);
  // "Real physics, but a condition was missed" and "an intuition is speaking" exclude each other: a clear tag wins.
  const overlooked = raw.reasoning === "overlooked" && !tags.some((t) => t.p >= CLEAR_TAG);
  const reply = raw.reply.trim();
  const question = raw.question.trim();
  const replyOk = reply.length > 0 && reply.length <= MAX_REPLY && !leaksAnswer(reply, item);
  const questionOk = question.endsWith("?") && question.length <= MAX_REPLY && !leaksAnswer(question, item);
  return {
    tags: overlooked ? [] : tags,
    reasoningCorrect: raw.reasoning === "correct" ? true : raw.reasoning === "incorrect" ? false : null,
    overlooked,
    coachReply: replyOk ? reply : "Let's test that idea.",
    followUp: questionOk ? question : offline.followUp,
  };
}

/** One call to Claude that must return the given shape; null when it fails, so the caller can answer offline. */
async function ask<T>(coach: CoachModel, schema: z.ZodType<T>, system: string, prompt: string, timeoutMs: number): Promise<T | null> {
  try {
    const { output } = await generateText({
      model: coach.model,
      output: Output.object({ schema }),
      system,
      prompt,
      providerOptions: { anthropic: { effort: "low" } satisfies AnthropicLanguageModelOptions },
      maxOutputTokens: 2000, // includes the model's thinking
      maxRetries: 1,
      timeout: timeoutMs,
    });
    return output;
  } catch (err) {
    // Never log the student's text.
    console.warn(`[coach] ${coach.modelId} failed: ${err instanceof Error ? err.name : "unknown error"}`);
    return null;
  }
}

export async function coachExplain(req: ExplainRequest, coach: CoachModel | null, timeoutMs = COACH_TIMEOUT_MS): Promise<ExplainResult> {
  const output = coach && (await ask(coach, coachOutputSchema, COACH_SYSTEM, coachPrompt(req, getItem(req.itemId)), timeoutMs));
  return output ? { ...finishReply(output, req), source: "llm", model: coach.modelId } : fallbackExplain(req, "fallback");
}

/** The coach's last word, after the student has answered its question. The physics is shown right below it. */
export async function coachClose(req: ReplyRequest, coach: CoachModel | null, timeoutMs = COACH_TIMEOUT_MS): Promise<ReplyResult> {
  const output = coach && (await ask(coach, closingOutputSchema, CLOSING_SYSTEM, closingPrompt(req, getItem(req.itemId)), timeoutMs));
  const reply = output?.reply.trim();
  return reply && reply.length <= MAX_REPLY ? { reply, source: "llm" } : fallbackClosing();
}
