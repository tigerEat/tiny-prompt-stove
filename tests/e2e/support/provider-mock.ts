import { expect, type Page, type Route } from '@playwright/test';

export type ProviderKind = 'openai' | 'anthropic' | 'qwen' | 'kimi';

const ENDPOINTS: Record<ProviderKind, string> = {
  openai: 'https://api.openai.com/**',
  anthropic: 'https://api.anthropic.com/**',
  qwen: 'https://cn-beijing.maas.qianwenaiapi.com/**',
  kimi: 'https://api.moonshot.cn/**',
};

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers':
    'authorization, content-type, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access',
  'access-control-max-age': '600',
};

const SSE_CHUNK = 12;

export interface CapturedProviderCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: any;
}

export interface ProviderReply {
  text: string;
  reasoning?: string;
  truncated?: boolean;
}

function chunk(value: string): string[] {
  const codePoints = Array.from(value);
  const parts: string[] = [];
  for (let index = 0; index < codePoints.length; index += SSE_CHUNK) {
    parts.push(codePoints.slice(index, index + SSE_CHUNK).join(''));
  }
  return parts;
}

/**
 * Synthesizes each provider's native streaming or non-streaming success shape
 * without calling the real API. The route is installed only when a reply is
 * queued, so suites that never use a provider never intercept its host. Qwen
 * and Kimi share the OpenAI wire format.
 */
export class ProviderMock {
  readonly calls: CapturedProviderCall[] = [];

  private reply: ProviderReply | null = null;
  private installed = false;

  constructor(
    private readonly page: Page,
    private readonly kind: ProviderKind,
  ) {}

  async success(reply: ProviderReply): Promise<void> {
    this.reply = reply;
    if (this.installed) return;
    this.installed = true;
    await this.page.route(ENDPOINTS[this.kind], (route) => this.handle(route));
  }

  async waitForCalls(count = 1): Promise<void> {
    await expect.poll(() => this.calls.length, { message: `expected ${count} ${this.kind} request(s)` }).toBe(count);
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();

    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const payload = this.readJson(request.postData()) as { stream?: unknown } | null;
    const streaming = payload?.stream !== false;
    this.calls.push({
      url: request.url(),
      method: request.method(),
      headers: request.headers(),
      body: payload,
    });

    const reply = this.reply ?? { text: 'ProviderMock: call api.success() first' };
    const body = streaming ? this.buildEventStream(reply) : this.buildMessage(reply);
    try {
      await route.fulfill({
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'content-type': streaming ? 'text/event-stream' : 'application/json',
        },
        body,
      });
    } catch {
      // The app may abort the request while the handler is running.
    }
  }

  private readJson(raw: string | null): unknown {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  private finishReason(reply: ProviderReply): string {
    if (this.kind !== 'anthropic') return reply.truncated ? 'length' : 'stop';
    return reply.truncated ? 'max_tokens' : 'end_turn';
  }

  private buildEventStream(reply: ProviderReply): string {
    return this.kind === 'anthropic' ? this.buildAnthropic(reply) : this.buildOpenAI(reply);
  }

  private buildMessage(reply: ProviderReply): string {
    if (this.kind === 'anthropic') {
      const content: unknown[] = [];
      if (reply.reasoning) content.push({ type: 'thinking', thinking: reply.reasoning });
      content.push({ type: 'text', text: reply.text });
      return JSON.stringify({ content, stop_reason: this.finishReason(reply) });
    }
    const message: Record<string, unknown> = { content: reply.text };
    if (reply.reasoning) message.reasoning_content = reply.reasoning;
    return JSON.stringify({
      choices: [{ message, finish_reason: this.finishReason(reply) }],
    });
  }

  private buildOpenAI(reply: ProviderReply): string {
    const frames: string[] = [];
    const push = (payload: unknown): void => {
      frames.push(`data: ${JSON.stringify(payload)}\n\n`);
    };

    for (const part of chunk(reply.reasoning ?? '')) {
      push({ choices: [{ delta: { reasoning_content: part } }] });
    }
    for (const part of chunk(reply.text)) {
      push({ choices: [{ delta: { content: part } }] });
    }
    push({
      choices: [{ delta: {}, finish_reason: this.finishReason(reply) }],
    });
    frames.push('data: [DONE]\n\n');
    return frames.join('');
  }

  private buildAnthropic(reply: ProviderReply): string {
    const frames: string[] = [];
    const push = (event: string, payload: unknown): void => {
      frames.push(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    push('message_start', {
      type: 'message_start',
      message: {
        id: 'msg_e2e',
        type: 'message',
        role: 'assistant',
        content: [],
        model: 'claude-e2e',
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    });

    let index = 0;
    if (reply.reasoning) {
      push('content_block_start', {
        type: 'content_block_start',
        index,
        content_block: { type: 'thinking', thinking: '' },
      });
      for (const part of chunk(reply.reasoning)) {
        push('content_block_delta', {
          type: 'content_block_delta',
          index,
          delta: { type: 'thinking_delta', thinking: part },
        });
      }
      push('content_block_stop', { type: 'content_block_stop', index });
      index += 1;
    }

    push('content_block_start', {
      type: 'content_block_start',
      index,
      content_block: { type: 'text', text: '' },
    });
    for (const part of chunk(reply.text)) {
      push('content_block_delta', {
        type: 'content_block_delta',
        index,
        delta: { type: 'text_delta', text: part },
      });
    }
    push('content_block_stop', { type: 'content_block_stop', index });

    push('message_delta', {
      type: 'message_delta',
      delta: { stop_reason: this.finishReason(reply), stop_sequence: null },
      usage: { output_tokens: 1 },
    });
    push('message_stop', { type: 'message_stop' });
    return frames.join('');
  }
}
