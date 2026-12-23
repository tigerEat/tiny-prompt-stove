import type { PromptMode, PromptSlot } from '../prompts/optimizer';

export const PROVIDER_IDS = [
  'deepseek-flash',
  'openai',
  'anthropic',
  'qwen',
  'kimi',
  'mock',
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === 'string' && (PROVIDER_IDS as readonly string[]).includes(value);
}

/** Incremental chunk pushed to the UI while an optimization streams in. */
export interface StreamDelta {
  /** New slice of the optimized prompt. */
  text?: string;
  /** New slice of the reasoning trace. */
  reasoning?: string;
}

export interface OptimizeInput {
  prompt: string;
  apiKey?: string;
  /** API model ID for providers that expose one (DeepSeek-Flash is fixed). */
  model?: string;
  thinking: boolean;
  /** Which system prompt variant to run; defaults to expression. */
  mode?: PromptMode;
  /** Optional prompt slot override for task analysis / revision requests. */
  promptSlot?: PromptSlot;
  /** Whether the provider should stream increments; defaults to true. */
  stream?: boolean;
  /** Receives every chunk as it arrives; ignored when streaming is disabled. */
  onDelta?: (delta: StreamDelta) => void;
}

export interface OptimizeResult {
  text: string;
  reasoning?: string;
  truncated?: boolean;
}

export interface ModelProvider {
  readonly id: ProviderId;
  readonly labelKey: string;
  /** Request endpoint shown read-only in settings; absent for local providers. */
  readonly endpoint?: string;
  readonly requiresApiKey: boolean;
  /** Default API model, shown and editable in settings; absent when fixed. */
  readonly defaultModel?: string;
  /** Whether deep thinking produces a reasoning trace this app can stream. */
  readonly supportsThinking: boolean;
  optimize(input: OptimizeInput, signal: AbortSignal): Promise<OptimizeResult>;
}
