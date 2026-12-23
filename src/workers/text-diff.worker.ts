import {
  diffText,
  type TextDiffRequest,
  type TextDiffResponse,
} from '../utils/text-diff';

interface WorkerScope {
  onmessage: ((event: MessageEvent<TextDiffRequest>) => void) | null;
  postMessage(message: TextDiffResponse): void;
}

// The project's TypeScript lib is DOM, not WebWorker; this minimal shape is
// the part of DedicatedWorkerGlobalScope the worker actually uses.
const scope = self as unknown as WorkerScope;

scope.onmessage = (event) => {
  const { id, before, after } = event.data;
  try {
    scope.postMessage({ id, segments: diffText(before, after) });
  } catch {
    // The pane treats a null result as "show the plain draft"; a failed diff
    // must never masquerade as an unchanged document.
    scope.postMessage({ id, segments: null });
  }
};
