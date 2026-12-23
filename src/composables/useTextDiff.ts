import { onBeforeUnmount, shallowRef, watch, type Ref } from 'vue';
import type {
  DiffSegment,
  TextDiffRequest,
  TextDiffResponse,
} from '../utils/text-diff';

/**
 * Computes the display diff for a draft without blocking the UI thread.
 * `segments` is null while the worker is computing or when it failed, which
 * tells the view to keep showing the plain draft text.
 */
export function useTextDiff(before: Ref<string>, after: Ref<string | null>) {
  const segments = shallowRef<DiffSegment[] | null>([]);
  let worker: Worker | null = null;
  let requestId = 0;

  function ensureWorker(): Worker | null {
    if (worker) return worker;
    try {
      const next = new Worker(new URL('../workers/text-diff.worker.ts', import.meta.url), {
        type: 'module',
      });
      next.onmessage = (event: MessageEvent<TextDiffResponse>) => {
        if (event.data.id !== requestId) return;
        segments.value = event.data.segments;
      };
      next.onerror = () => {
        if (worker !== next) return;
        // Keep the plain draft visible; a later request gets a fresh worker.
        next.terminate();
        worker = null;
        segments.value = null;
      };
      worker = next;
      return next;
    } catch {
      return null;
    }
  }

  function requestDiff(): void {
    const id = ++requestId;
    const nextDraft = after.value;
    if (nextDraft === null) {
      segments.value = [];
      return;
    }
    segments.value = null;
    const target = ensureWorker();
    if (!target) return;
    const message: TextDiffRequest = { id, before: before.value, after: nextDraft };
    target.postMessage(message);
  }

  watch([before, after], requestDiff, { immediate: true });

  onBeforeUnmount(() => {
    requestId += 1;
    worker?.terminate();
    worker = null;
  });

  return { segments };
}
