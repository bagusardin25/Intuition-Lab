// Runtime validation for the API boundary (PRD §8). The matching TypeScript types live in lib/types.ts.

import { z } from "zod";
import { CODES } from "@/lib/types";

export const MAX_EXPLANATION = 400;

export const explainRequestSchema = z.object({
  itemId: z.string().min(1).max(40),
  optionId: z.string().min(1).max(4),
  // Sent by the client for the offline fallback. The server uses the item bank's own answer instead.
  correctOptionId: z.string().min(1).max(4),
  confidence: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  explanation: z.string().trim().min(1).max(MAX_EXPLANATION),
  topHypotheses: z.array(z.enum(CODES)).max(CODES.length),
});

export const replyRequestSchema = z.object({
  itemId: z.string().min(1).max(40),
  optionId: z.string().min(1).max(4),
  explanation: z.string().trim().min(1).max(MAX_EXPLANATION),
  question: z.string().trim().min(1).max(600),
  answer: z.string().trim().min(1).max(MAX_EXPLANATION),
});

/** What the model must return. Ranges and lengths are enforced in code, because not every provider supports them here. */
export const coachOutputSchema = z.object({
  tags: z.array(z.object({ code: z.enum(CODES), probability: z.number() })),
  reasoning: z.enum(["correct", "incorrect", "overlooked", "unclear"]),
  reply: z.string(),
  question: z.string(),
});

export const closingOutputSchema = z.object({ reply: z.string() });

export type CoachOutput = z.infer<typeof coachOutputSchema>;
