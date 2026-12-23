import { AppError, mapHttpStatus } from '../utils/errors';
import type { ProviderRequest, ProviderResult } from './prompt-request';
import { readSseData } from './sse';
import type { StreamDelta } from './types';

export interface ChatCompletionsRequest extends ProviderRequest {
  endpoint: string;
  model: string;
  /** Provider-specific top-level request fields, e.g. thinking switches. */
  extraBody?: Record<string, unknown>;
}

export type ChatCompletionsResult = ProviderResult;

interface ChatMessage {
  content?: string | null;
  reasoning_content?: string | null;
  reasoning?: string | null;
}

interface ChatChoice {
  message?: ChatMessage;
  delta?: ChatMessage;
  finish_reason?: string | null;
}

interface ChatResponse {
  choices?: ChatChoice[];
  error?: { message?: string };
}

interface StreamAccumulator {
  text: string;
  reasoning: string;
  finishReason?: string;
}

function reasoningOf(message: ChatMessage | undefined): string {
  return message?.reasoning_content ?? message?.reasoning ?? '';
}

async function readEventStream(
  response: Response,
  onDelta?: (delta: StreamDelta) => void,
): Promise<StreamAccumulator> {
  const state: StreamAccumulator = { text: '', reasoning: '' };

  await readSseData(response, (data) => {
    if (data === '[DONE]') return true;

    let chunk: ChatResponse;
    try {
      chunk = JSON.parse(data) as ChatResponse;
    } catch {
      throw new AppError('server', 'The response stream contained invalid JSON.');
    }

    if (chunk.error?.message) throw new AppError('server', chunk.error.message);

    const choice = chunk.choices?.[0];
    if (!choice) return;

    const reasoning = reasoningOf(choice.delta);
    if (reasoning) {
      state.reasoning += reasoning;
      onDelta?.({ reasoning });
    }
    if (choice.delta?.content) {
      state.text += choice.delta.content;
      onDelta?.({ text: choice.delta.content });
    }
    if (choice.finish_reason) state.finishReason = choice.finish_reason;
  });

  return state;
}

/**
 * Sends one OpenAI-compatible Chat Completions request. Streaming requests read
 * their SSE body; non-streaming requests read the complete JSON message. OpenAI,
 * Qwen (Qianwen AI platform) and Kimi (Moonshot) share this wire format; their
 * `*-core.ts` files pin the endpoint and provider-specific request fields.
 */
export async function requestChatCompletions(
  request: ChatCompletionsRequest,
): Promise<ChatCompletionsResult> {
  const streaming = request.stream !== false;
  const messages = [
    { role: 'system', content: request.systemPrompt },
    { role: 'user', content: request.userContent },
  ];

  const body = {
    ...request.extraBody,
    model: request.model,
    messages,
    stream: streaming,
  };

  let response: Response;
  try {
    response = await fetch(request.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${request.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: request.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new AppError('network', error instanceof Error ? error.message : '');
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as ChatResponse;
      if (payload?.error?.message) detail = payload.error.message;
    } catch {
      /* keep the status fallback */
    }
    throw new AppError(mapHttpStatus(response.status), detail, response.status);
  }

  let content = '';
  let reasoning: string | undefined;
  let finishReason: string | undefined;

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.toLowerCase().includes('text/event-stream')) {
    const streamed = await readEventStream(response, streaming ? request.onDelta : undefined);
    content = streamed.text.trim();
    reasoning = streamed.reasoning.trim() || undefined;
    finishReason = streamed.finishReason;
  } else {
    // Defensive fallback: a proxy may answer with a plain JSON payload.
    let payload: ChatResponse;
    try {
      payload = (await response.json()) as ChatResponse;
    } catch {
      throw new AppError('server', 'The response was not valid JSON.');
    }
    const choice = payload.choices?.[0];
    content = choice?.message?.content?.trim() ?? '';
    reasoning = reasoningOf(choice?.message).trim() || undefined;
    finishReason = choice?.finish_reason ?? undefined;
  }

  if (!content) {
    if (finishReason === 'content_filter') throw new AppError('filtered');
    throw new AppError('empty');
  }

  return {
    text: content,
    reasoning,
    truncated: finishReason === 'length',
  };
}
