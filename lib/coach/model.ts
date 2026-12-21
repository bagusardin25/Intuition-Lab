// The Claude model behind the coach. Server only.

import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

export const DEFAULT_MODEL = "claude-haiku-5-5";

export interface CoachModel {
  modelId: string;
  model: LanguageModel;
}

type Env = Record<string, string | undefined>;

export function modelStatus(env: Env = process.env) {
  return { configured: Boolean(env.ANTHROPIC_API_KEY?.trim()), model: env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL };
}

/** null when no key is set: the offline coach answers instead. */
export function coachModel(env: Env = process.env): CoachModel | null {
  const { configured, model } = modelStatus(env);
  if (!configured) return null;
  return { modelId: model, model: createAnthropic({ apiKey: env.ANTHROPIC_API_KEY!.trim() })(model) };
}
