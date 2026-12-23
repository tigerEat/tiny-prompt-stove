import {
  requestChatCompletions,
  type ChatCompletionsResult,
} from './chat-completions-core';
import type { ModelRequest } from './prompt-request';

export const ENDPOINT = 'https://api.moonshot.cn/v1/chat/completions';

export type KimiRequest = ModelRequest;

export type KimiResult = ChatCompletionsResult;

/** Moonshot's OpenAI-compatible endpoint toggles reasoning with `thinking.type`. */
export function requestKimi(request: KimiRequest): Promise<KimiResult> {
  const { thinking, ...rest } = request;
  return requestChatCompletions({
    ...rest,
    endpoint: ENDPOINT,
    extraBody: { thinking: { type: thinking ? 'enabled' : 'disabled' } },
  });
}
