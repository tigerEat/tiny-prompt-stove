import { AppError } from '../utils/errors';
import { isPromptSlotReady, type PromptSlot } from '../prompts/optimizer';
import type { OptimizeInput, StreamDelta } from './types';

/** Fields every provider core needs after the prompt layer has assembled the turn. */
export interface ProviderRequest {
  apiKey: string;
  systemPrompt: string;
  /** Full user-turn content, assembled by the prompt layer (notes + data block). */
  userContent: string;
  /** Whether the endpoint should use its streaming (SSE) mode; defaults to true. */
  stream?: boolean;
  signal: AbortSignal;
  onDelta?: (delta: StreamDelta) => void;
}

/** Fields shared by provider cores that accept a chosen model and thinking flag. */
export interface ModelRequest extends ProviderRequest {
  model: string;
  thinking: boolean;
}

/** Trimmed response returned by every provider core. */
export interface ProviderResult {
  text: string;
  reasoning?: string;
  truncated: boolean;
}

/** Resolves the prompt slot for any provider request, including task features. */
export function resolvePromptSlot(input: OptimizeInput): PromptSlot {
  const slot = input.promptSlot ?? input.mode ?? 'expression';
  if (!isPromptSlotReady(slot)) {
    throw new AppError('request', `Prompt slot "${slot}" is not configured.`);
  }
  return slot;
}
