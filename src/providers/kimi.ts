import { AppError } from '../utils/errors';
import { PROMPT_VARIANTS, buildOptimizerUserContent } from '../prompts/optimizer';
import { ENDPOINT as KIMI_ENDPOINT, requestKimi } from './kimi-core';
import { resolvePromptSlot } from './prompt-request';
import type { ModelProvider } from './types';

const DEFAULT_MODEL = 'kimi-k2.6';

export const kimiProvider: ModelProvider = {
  id: 'kimi',
  labelKey: 'models.kimi',
  endpoint: KIMI_ENDPOINT,
  requiresApiKey: true,
  defaultModel: DEFAULT_MODEL,
  supportsThinking: true,
  async optimize(input, signal) {
    const apiKey = input.apiKey?.trim();
    if (!apiKey) throw new AppError('auth');

    const model = input.model?.trim() || DEFAULT_MODEL;
    const promptSlot = resolvePromptSlot(input);
    const variant = PROMPT_VARIANTS[promptSlot];
    const result = await requestKimi({
      apiKey,
      model,
      systemPrompt: variant.systemPrompt,
      userContent: buildOptimizerUserContent(input.prompt, variant),
      thinking: input.thinking,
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
