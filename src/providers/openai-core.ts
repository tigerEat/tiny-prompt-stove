import {
  requestChatCompletions,
  type ChatCompletionsRequest,
  type ChatCompletionsResult,
} from './chat-completions-core';

export const ENDPOINT = 'https://api.openai.com/v1/chat/completions';

export type OpenAIRequest = Omit<ChatCompletionsRequest, 'endpoint' | 'extraBody'>;
export type OpenAIResult = ChatCompletionsResult;

export function requestOpenAI(request: OpenAIRequest): Promise<OpenAIResult> {
  return requestChatCompletions({ ...request, endpoint: ENDPOINT });
}
