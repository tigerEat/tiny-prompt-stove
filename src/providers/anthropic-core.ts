import { AppError, mapHttpStatus } from '../utils/errors';
import type { ModelRequest, ProviderResult } from './prompt-request';
import { readSseData } from './sse';
import type { StreamDelta } from './types';

export const ENDPOINT = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const MAX_TOKENS = 8192;
const THINKING_BUDGET = 4096;

export type AnthropicRequest = ModelRequest;
export type AnthropicResult = ProviderResult;

interface AnthropicContentBlock {
  type?: string;
  text?: string;
  thinking?: string;
}

interface AnthropicMessageResponse {
  content?: AnthropicContentBlock[];
  stop_reason?: string | null;
  error?: { message?: string };
}

interface AnthropicStreamEvent {
  type?: string;
  delta?: {
    type?: string;
    text?: string;
    thinking?: string;
    stop_reason?: string | null;
  };
  content_block?: AnthropicContentBlock;
  error?: { message?: string };
}

interface StreamAccumulator {
  text: string;
  reasoning: string;
  finishReason?: string;
}

async function readEventStream(
  response: Response,
  onDelta?: (delta: StreamDelta) => void,
): Promise<StreamAccumulator> {
  const state: StreamAccumulator = { text: '', reasoning: '' };

  await readSseData(response, (data) => {
    let event: AnthropicStreamEvent;
    try {
      event = JSON.parse(data) as AnthropicStreamEvent;
    } catch {
      throw new AppError('server', 'The response stream contained invalid JSON.');
    }

    if (event.type === 'error') {
      throw new AppError('server', event.error?.message ?? 'The response stream reported an error.');
    }
    if (event.type === 'message_stop') return true;

    if (event.type === 'content_block_start') {
      const block = event.content_block;
      if (block?.type === 'text' && block.text) {
        state.text += block.text;
        onDelta?.({ text: block.text });
      } else if (block?.type === 'thinking' && block.thinking) {
        state.reasoning += block.thinking;
        onDelta?.({ reasoning: block.thinking });
      }
      return;
    }

    if (event.type === 'content_block_delta') {
      const delta = event.delta;
      if (delta?.type === 'text_delta' && delta.text) {
        state.text += delta.text;
        onDelta?.({ text: delta.text });
      } else if (delta?.type === 'thinking_delta' && delta.thinking) {
        state.reasoning += delta.thinking;
        onDelta?.({ reasoning: delta.thinking });
      }
      return;
    }

    if (event.type === 'message_delta') {
      if (event.delta?.stop_reason) state.finishReason = event.delta.stop_reason;
    }
  });

  return state;
}

export async function requestAnthropic(request: AnthropicRequest): Promise<AnthropicResult> {
  const streaming = request.stream !== false;
  const body: Record<string, unknown> = {
    model: request.model,
    max_tokens: MAX_TOKENS,
    system: request.systemPrompt,
    messages: [{ role: 'user', content: request.userContent }],
    stream: streaming,
  };
  if (request.thinking) {
    body.thinking = { type: 'enabled', budget_tokens: THINKING_BUDGET };
  }

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'x-api-key': request.apiKey,
        'anthropic-version': API_VERSION,
        'anthropic-dangerous-direct-browser-access': 'true',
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
      const payload = (await response.json()) as AnthropicMessageResponse;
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
    let payload: AnthropicMessageResponse;
    try {
      payload = (await response.json()) as AnthropicMessageResponse;
    } catch {
      throw new AppError('server', 'The response was not valid JSON.');
    }
    content =
      payload.content
        ?.filter((block) => block.type === 'text')
        .map((block) => block.text ?? '')
        .join('')
        .trim() ?? '';
    reasoning =
      payload.content
        ?.filter((block) => block.type === 'thinking')
        .map((block) => block.thinking ?? '')
        .join('')
        .trim() || undefined;
    finishReason = payload.stop_reason ?? undefined;
  }

  if (!content) {
    if (finishReason === 'refusal') throw new AppError('filtered');
    throw new AppError('empty');
  }

  return {
    text: content,
    reasoning,
    truncated: finishReason === 'max_tokens',
  };
}
