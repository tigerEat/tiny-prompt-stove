import { AppError } from '../utils/errors';
import { PROMPT_VARIANTS, buildOptimizerUserContent } from '../prompts/optimizer';
import { ENDPOINT as DEEPSEEK_ENDPOINT, requestDeepSeek } from './deepseek-core';
import { resolvePromptSlot } from './prompt-request';
import type { ModelProvider } from './types';

export const deepseekProvider: ModelProvider = {
  id: 'deepseek-flash',
  labelKey: 'models.deepseek',
  endpoint: DEEPSEEK_ENDPOINT,
  requiresApiKey: true,
  supportsThinking: true,
  async optimize(input, signal) {
    const apiKey = input.apiKey?.trim();
    if (!apiKey) throw new AppError('auth');

    const promptSlot = resolvePromptSlot(input);
    const variant = PROMPT_VARIANTS[promptSlot];

    const result = await requestDeepSeek({
      apiKey,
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
