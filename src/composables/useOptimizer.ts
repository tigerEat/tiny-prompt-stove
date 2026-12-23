import { ref } from 'vue';
import type { HistoryEntry } from '../db/database';
import type { ModelProvider, OptimizeResult } from '../providers/types';
import type { PromptMode } from '../prompts/optimizer';
import { AppError } from '../utils/errors';

export type OptimizePhase = 'idle' | 'loading' | 'success' | 'error';

interface Snapshot {
  phase: OptimizePhase;
  result: OptimizeResult | null;
  error: AppError | null;
  original: string;
}

interface RunOptions {
  provider: ModelProvider;
  prompt: string;
  apiKey?: string;
  model?: string;
  thinking: boolean;
  mode?: PromptMode;
  timeoutMs: number;
}

const phase = ref<OptimizePhase>('idle');
const result = ref<OptimizeResult | null>(null);
const error = ref<AppError | null>(null);
const original = ref('');
/** Reasoning accumulated while the request is still streaming. */
const liveReasoning = ref('');
/** Answer accumulated while the request is still streaming. */
const liveText = ref('');

let activeController: AbortController | null = null;
let activeTimer: number | null = null;
let generation = 0;
let cancelled = false;
let timedOut = false;
let previous: Snapshot | null = null;

/** How often accumulated stream deltas are published to the view. */
const LIVE_FLUSH_MS = 50;
let pendingReasoning = '';
let pendingText = '';
let liveFlushTimer: number | null = null;

function publishPendingLive(): void {
  if (pendingReasoning) {
    liveReasoning.value += pendingReasoning;
    pendingReasoning = '';
  }
  if (pendingText) {
    liveText.value += pendingText;
    pendingText = '';
  }
}

function clearLiveFlushTimer(): void {
  if (liveFlushTimer !== null) {
    window.clearTimeout(liveFlushTimer);
    liveFlushTimer = null;
  }
}

function scheduleLiveFlush(): void {
  if (liveFlushTimer !== null) return;
  liveFlushTimer = window.setTimeout(() => {
    liveFlushTimer = null;
    publishPendingLive();
  }, LIVE_FLUSH_MS);
}

function clearLive(): void {
  clearLiveFlushTimer();
  pendingReasoning = '';
  pendingText = '';
  liveReasoning.value = '';
  liveText.value = '';
}

function restorePrevious(): void {
  if (!previous) {
    phase.value = 'idle';
    result.value = null;
    error.value = null;
    original.value = '';
    clearLive();
    return;
  }
  phase.value = previous.phase === 'loading' ? 'idle' : previous.phase;
  result.value = previous.result;
  error.value = previous.error;
  original.value = previous.original;
  clearLive();
}

function clearTimer(): void {
  if (activeTimer !== null) {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
}

async function run(options: RunOptions): Promise<OptimizeResult | null> {
  if (phase.value === 'loading') return null;

  const token = ++generation;
  previous = {
    phase: phase.value,
    result: result.value,
    error: error.value,
    original: original.value,
  };
  phase.value = 'loading';
  error.value = null;
  original.value = options.prompt;
  cancelled = false;
  timedOut = false;
  clearLive();

  const controller = new AbortController();
  activeController = controller;
  activeTimer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs);

  try {
    const response = await options.provider.optimize(
      {
        prompt: options.prompt,
        apiKey: options.apiKey,
        model: options.model,
        thinking: options.thinking,
        mode: options.mode,
        onDelta: (delta) => {
          if (token !== generation) return;
          // Providers may emit many tiny deltas per frame. Accumulate them and
          // publish at a bounded cadence so each render is a stable snapshot
          // instead of one full re-render per SSE event.
          if (delta.reasoning) pendingReasoning += delta.reasoning;
          if (delta.text) pendingText += delta.text;
          if (delta.reasoning || delta.text) scheduleLiveFlush();
        },
      },
      controller.signal,
    );
    if (token !== generation) return null;
    result.value = response;
    phase.value = 'success';
    return response;
  } catch (caught) {
    if (token !== generation) return null;

    if (cancelled) {
      restorePrevious();
      return null;
    }
    if (timedOut) {
      error.value = new AppError('timeout');
      phase.value = 'error';
      return null;
    }
    if (caught instanceof AppError) {
      error.value = caught;
      phase.value = 'error';
      return null;
    }
    if (caught instanceof Error && caught.name === 'AbortError') {
      restorePrevious();
      return null;
    }
    error.value = new AppError('unknown', caught instanceof Error ? caught.message : '');
    phase.value = 'error';
    return null;
  } finally {
    if (token === generation) {
      clearTimer();
      activeController = null;
      clearLive();
    }
  }
}

function cancel(): void {
  if (phase.value !== 'loading' || !activeController) return;
  cancelled = true;
  activeController.abort();
}

function reset(): void {
  generation += 1;
  activeController?.abort();
  activeController = null;
  clearTimer();
  phase.value = 'idle';
  result.value = null;
  error.value = null;
  original.value = '';
  clearLive();
  previous = null;
}

function setFromHistory(entry: HistoryEntry): void {
  generation += 1;
  activeController?.abort();
  activeController = null;
  clearTimer();
  phase.value = 'success';
  result.value = {
    text: entry.optimized,
    reasoning: entry.reasoning,
  };
  error.value = null;
  original.value = entry.original;
  clearLive();
  previous = null;
}

/**
 * Shows a revision the user accepted as the current result. The revised text
 * becomes both the displayed result and the prompt that later actions build on.
 */
function setFromRevision(text: string): void {
  generation += 1;
  activeController?.abort();
  activeController = null;
  clearTimer();
  phase.value = 'success';
  result.value = { text };
  error.value = null;
  original.value = text;
  clearLive();
  previous = null;
}

export function useOptimizer() {
  return {
    phase,
    result,
    error,
    original,
    liveReasoning,
    liveText,
    run,
    cancel,
    reset,
    setFromHistory,
    setFromRevision,
  };
}
