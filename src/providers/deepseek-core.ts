import {
  requestChatCompletions,
  type ChatCompletionsResult,
} from './chat-completions-core';
import type { ProviderRequest } from './prompt-request';

export const ENDPOINT = 'https://api.deepseek.com/chat/completions';
const MODEL = 'deepseek-flash';

export interface DeepSeekRequest extends ProviderRequest {
  thinking: boolean;
}

export type DeepSeekResult = ChatCompletionsResult;

/** DeepSeek shares the OpenAI-compatible wire format with a fixed model. */
export async function requestDeepSeek(request: DeepSeekRequest): Promise<DeepSeekResult> {
  const { thinking, ...rest } = request;
  return requestChatCompletions({
    ...rest,
    endpoint: ENDPOINT,
    model: MODEL,
    extraBody: { thinking: { type: thinking ? 'enabled' : 'disabled' } },
  });
}
