import { AppError } from '../utils/errors';
import { PROMPT_VARIANTS, buildOptimizerUserContent } from '../prompts/optimizer';
import { ENDPOINT as OPENAI_ENDPOINT, requestOpenAI } from './openai-core';
import { resolvePromptSlot } from './prompt-request';
import type { ModelProvider } from './types';

const DEFAULT_MODEL = 'gpt-5-mini';

export const openaiProvider: ModelProvider = {
  id: 'openai',
  labelKey: 'models.openai',
  endpoint: OPENAI_ENDPOINT,
  requiresApiKey: true,
  defaultModel: DEFAULT_MODEL,
  // Chat Completions does not stream a reasoning trace, so the toggle stays disabled.
  supportsThinking: false,
  async optimize(input, signal) {
    const apiKey = input.apiKey?.trim();
    if (!apiKey) throw new AppError('auth');

    const model = input.model?.trim() || DEFAULT_MODEL;
    const promptSlot = resolvePromptSlot(input);
    const variant = PROMPT_VARIANTS[promptSlot];
    const result = await requestOpenAI({
      apiKey,
      model,
      systemPrompt: variant.systemPrompt,
      userContent: buildOptimizerUserContent(input.prompt, variant),
      stream: input.stream,
      signal,
      onDelta: input.onDelta,
    });

    return {
      text: result.text,
      reasoning: result.reasoning,
      truncated: result.truncated,
    };
  },
};
