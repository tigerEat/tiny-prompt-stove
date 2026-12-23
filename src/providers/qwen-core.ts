import {
  requestChatCompletions,
  type ChatCompletionsResult,
} from './chat-completions-core';
import type { ModelRequest } from './prompt-request';

// Official OpenAI-compatible endpoint; it supports browser CORS preflight.
export const ENDPOINT =
  'https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/chat/completions';

export type QwenRequest = ModelRequest;

export type QwenResult = ChatCompletionsResult;

/** The Qianwen AI platform toggles reasoning with `enable_thinking`. */
export function requestQwen(request: QwenRequest): Promise<QwenResult> {
  const { thinking, ...rest } = request;
  return requestChatCompletions({
    ...rest,
    endpoint: ENDPOINT,
    extraBody: { enable_thinking: thinking },
  });
}
