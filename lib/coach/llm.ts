// AI coach: Claude tags the explanation and replies with a question. If that fails, the offline rules answer. Server only.

import type { AnthropicLanguageModelOptions } from "@ai-sdk/anthropic";
import { generateText, Output } from "ai";
import { fallbackExplain } from "@/lib/coach/fallback";
import { COACH_SYSTEM, coachPrompt } from "@/lib/coach/prompt";
import type { CoachModel } from "@/lib/coach/model";
import { getItem } from "@/lib/data/items";
import { coachOutputSchema, type CoachOutput } from "@/lib/schemas";
import type { ExplainRequest, ExplainResult, ExplainTag, Item } from "@/lib/types";

/** Longest wait for the model, retry included, before the offline coach answers. */
export const COACH_TIMEOUT_MS = 9000;

const MAX_REPLY = 280;

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** Does the coach give the answer away: the correct option in full, or the name of the law? */
export function leaksAnswer(text: string, item: Item): boolean {
  const correct = item.options.find((o) => o.id === item.correctOptionId)!;
  const t = words(text);
  return t.includes(words(correct.label)) || /\bnewton s (first|second|third)\b/.test(t) || /\b(first|second|third) law\b/.test(t);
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
export function finishReply(raw: CoachOutput, req: ExplainRequest): Pick<ExplainResult, "tags" | "reasoningCorrect" | "coachReply" | "followUp"> {
  const item = getItem(req.itemId);
  const offline = fallbackExplain(req);
  const reply = raw.reply.trim();
  const question = raw.question.trim();
  const replyOk = reply.length > 0 && reply.length <= MAX_REPLY && !leaksAnswer(reply, item);
  const questionOk = question.endsWith("?") && question.length <= MAX_REPLY && !leaksAnswer(question, item);
  return {
    tags: toTags(raw.tags),
    reasoningCorrect: raw.reasoning === "unclear" ? null : raw.reasoning === "correct",
    coachReply: replyOk ? reply : "Let's test that idea.",
    followUp: questionOk ? question : offline.followUp,
  };
}

export async function coachExplain(req: ExplainRequest, coach: CoachModel | null, timeoutMs = COACH_TIMEOUT_MS): Promise<ExplainResult> {
  if (coach) {
    try {
      const { output } = await generateText({
        model: coach.model,
        output: Output.object({ schema: coachOutputSchema }),
        system: COACH_SYSTEM,
        prompt: coachPrompt(req, getItem(req.itemId)),
        providerOptions: { anthropic: { effort: "low" } satisfies AnthropicLanguageModelOptions },
        maxOutputTokens: 2000, // includes the model's thinking
        maxRetries: 1,
        timeout: timeoutMs,
      });
      return { ...finishReply(output, req), source: "llm", model: coach.modelId };
    } catch (err) {
      // Never log the student's text.
      console.warn(`[coach] ${coach.modelId} failed: ${err instanceof Error ? err.name : "unknown error"}`);
    }
  }
  return fallbackExplain(req, "fallback");
}
