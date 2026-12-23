import { expect, type Page, type Route } from '@playwright/test';

const ENDPOINT = 'https://api.deepseek.com/**';
const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-max-age': '600',
};

/** Chunk size for synthesized SSE frames; mirrors a token-by-token stream. */
const SSE_CHUNK = 12;

export interface CapturedDeepSeekCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: any;
}

export interface DeepSeekReply {
  /** HTTP status; defaults to 200. */
  status?: number;
  /** Assistant content; empty string simulates an empty result. */
  text?: string;
  reasoning?: string;
  finishReason?: string;
  /** Error payload message returned for non-2xx statuses. */
  errorMessage?: string;
  /** Raw response body; overrides the generated frames. */
  rawBody?: string;
  /** Content type override; defaults to SSE for streaming 2xx replies and JSON otherwise. */
  contentType?: string;
  /** Delay before fulfilling; useful for loading/cancel assertions. */
  delayMs?: number;
  /** Abort the request to exercise the network-error path. */
  abort?: boolean;
}

export interface DeepSeekSuccess {
  text: string;
  reasoning?: string;
  truncated?: boolean;
  delayMs?: number;
  /** Per-frame delay for `streamSuccess`; frames are released gradually. */
  chunkDelayMs?: number;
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
 * Intercepts DeepSeek traffic for the page. Tests never call the real API:
 * the fixture-level network guard aborts any external request that reaches it.
 *
 * Successful optimization replies are synthesized as `text/event-stream` frames
 * because the app requests `stream: true`. Task analysis and revision request
 * `stream: false`, so those replies mirror the non-streaming JSON message shape.
 * Error replies keep the JSON body the real API returns before a stream starts.
 * Responses are queued in order; the last reply repeats if the app calls more
 * than expected. Every POST is captured for contract assertions.
 */
export class DeepSeekMock {
  readonly calls: CapturedDeepSeekCall[] = [];

  private replies: DeepSeekReply[] = [];
  private replyIndex = 0;
  private installed = false;

  constructor(private readonly page: Page) {}

  async success(options: DeepSeekSuccess): Promise<void> {
    const reply: DeepSeekReply = {
      text: options.text,
      reasoning: options.reasoning,
      finishReason: options.truncated ? 'length' : 'stop',
      delayMs: options.delayMs,
    };
    await this.install();
    this.replies = [reply];
    this.replyIndex = 0;
  }

  /**
   * Serves a success response through an in-page streaming fetch instead of
   * `route.fulfill`, so tests can observe intermediate loading frames.
   * `chunkDelayMs` controls the gap between SSE frames.
   */
  async streamSuccess(options: DeepSeekSuccess): Promise<void> {
    const reply: DeepSeekReply = {
      text: options.text,
      reasoning: options.reasoning,
      finishReason: options.truncated ? 'length' : 'stop',
    };
    const frames = this.buildFrames(reply);
    const delayMs = options.chunkDelayMs ?? 0;

    await this.page.addInitScript(
      ({ frames: chunks, delayMs: gap }) => {
        const originalFetch = window.fetch.bind(window);
        const endpoint = 'https://api.deepseek.com/chat/completions';

        window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
          const url =
            typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
          if (url !== endpoint) return originalFetch(input, init);

          const encoder = new TextEncoder();
          const stream = new ReadableStream<Uint8Array>({
            async start(controller) {
              for (const chunk of chunks) {
                await new Promise((resolve) => window.setTimeout(resolve, gap));
                controller.enqueue(encoder.encode(chunk));
              }
              controller.close();
            },
          });
          return Promise.resolve(
            new Response(stream, {
              status: 200,
              headers: { 'content-type': 'text/event-stream' },
            }),
          );
        };
      },
      { frames, delayMs },
    );
  }

  async sequence(replies: DeepSeekReply[]): Promise<void> {
    await this.install();
    this.replies = replies;
    this.replyIndex = 0;
  }

  async waitForCalls(count = 1): Promise<void> {
    await expect.poll(() => this.calls.length, { message: `expected ${count} DeepSeek request(s)` }).toBe(count);
  }

  private async install(): Promise<void> {
    if (this.installed) return;
    this.installed = true;
    await this.page.route(ENDPOINT, (route) => this.handle(route));
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();

    // The browser sends a CORS preflight because of Authorization + JSON.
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

    const reply = this.nextReply();
    if (reply.delayMs) await new Promise((resolve) => setTimeout(resolve, reply.delayMs));

    if (reply.abort) {
      await route.abort('failed');
      return;
    }

    const status = reply.status ?? 200;
    const successful = status < 400;
    const contentType =
      reply.contentType ??
      (reply.rawBody !== undefined || !successful || !streaming
        ? 'application/json'
        : 'text/event-stream');
    const headers = { ...CORS_HEADERS, 'content-type': contentType };
    const body =
      reply.rawBody ??
      (!successful
        ? JSON.stringify(this.buildError(reply))
        : streaming
          ? this.buildEventStream(reply)
          : JSON.stringify(this.buildMessage(reply)));

    try {
      await route.fulfill({ status, headers, body });
    } catch {
      // The app may abort the request (cancel) while the handler is delayed.
    }
  }

  private nextReply(): DeepSeekReply {
    if (this.replies.length === 0) {
      return { status: 500, errorMessage: 'DeepSeekMock: call api.success() or api.sequence() first' };
    }
    const reply = this.replies[Math.min(this.replyIndex, this.replies.length - 1)];
    this.replyIndex += 1;
    return reply;
  }

  private readJson(raw: string | null): unknown {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  private buildFrames(reply: DeepSeekReply): string[] {
    const frames: string[] = [];
    const push = (payload: unknown): void => {
      frames.push(`data: ${JSON.stringify(payload)}\n\n`);
    };

    for (const part of chunk(reply.reasoning ?? '')) {
      push({ choices: [{ delta: { reasoning_content: part } }] });
    }
    for (const part of chunk(reply.text ?? '')) {
      push({ choices: [{ delta: { content: part } }] });
    }
    push({ choices: [{ delta: {}, finish_reason: reply.finishReason ?? 'stop' }] });
    frames.push('data: [DONE]\n\n');
    return frames;
  }

  private buildEventStream(reply: DeepSeekReply): string {
    return this.buildFrames(reply).join('');
  }

  private buildMessage(reply: DeepSeekReply): unknown {
    const message: Record<string, unknown> = { role: 'assistant', content: reply.text ?? '' };
    if (reply.reasoning) message.reasoning_content = reply.reasoning;
    return {
      choices: [{ message, finish_reason: reply.finishReason ?? 'stop' }],
    };
  }

  private buildError(reply: DeepSeekReply): unknown {
    return { error: { message: reply.errorMessage ?? `HTTP ${reply.status}` } };
  }
}
