import { computed, ref } from 'vue';
import type { ModelProvider } from '../providers/types';
import { AppError } from '../utils/errors';
import {
  AnalysisFormatError,
  buildRevisionPayload,
  normalizeRevisionText,
  parseAnalysisProblems,
  type AnalysisProblem,
  type ProblemSeverity,
} from '../utils/task-analysis';

export interface TaskProblem extends AnalysisProblem {
  id: string;
  /** The model's unedited suggestion, kept for "restore original". */
  originalSuggestion: string;
  selected: boolean;
}

export interface TaskAnalysisOptions {
  provider: ModelProvider;
  prompt: string;
  apiKey?: string;
  model?: string;
  thinking: boolean;
  timeoutMs: number;
  /** Provider/model label captured for this review, e.g. "DeepSeek-Flash · gpt-5-mini". */
  modelLabel: string;
}

const active = ref(false);
const analyzing = ref(false);
const analysisError = ref<AppError | null>(null);
const applying = ref(false);
const applyError = ref<AppError | null>(null);
const draft = ref<string | null>(null);
const problems = ref<TaskProblem[]>([]);
const original = ref('');
const modelLabel = ref('');
const revisionCount = ref(0);

let context: TaskAnalysisOptions | null = null;
let analysisController: AbortController | null = null;
let revisionController: AbortController | null = null;
let analysisTimer: number | null = null;
let revisionTimer: number | null = null;
let analysisToken = 0;
let revisionToken = 0;
let problemSequence = 0;

const selectedProblems = computed(() => problems.value.filter((problem) => problem.selected));
const selectedCount = computed(() => selectedProblems.value.length);
const hasEmptySelected = computed(() =>
  selectedProblems.value.some((problem) => problem.suggestion.trim().length === 0),
);
const severityCounts = computed<Record<ProblemSeverity, number>>(() => {
  const counts: Record<ProblemSeverity, number> = { critical: 0, important: 0, minor: 0 };
  for (const problem of problems.value) counts[problem.severity] += 1;
  return counts;
});
const canApply = computed(
  () =>
    active.value &&
    !analyzing.value &&
    !applying.value &&
    !analysisError.value &&
    draft.value === null &&
    selectedCount.value > 0 &&
    !hasEmptySelected.value,
);

function clearAnalysisTimer(): void {
  if (analysisTimer !== null) {
    window.clearTimeout(analysisTimer);
    analysisTimer = null;
  }
}

function clearRevisionTimer(): void {
  if (revisionTimer !== null) {
    window.clearTimeout(revisionTimer);
    revisionTimer = null;
  }
}

function cancelAnalysisRequest(): void {
  analysisToken += 1;
  analysisController?.abort();
  analysisController = null;
  clearAnalysisTimer();
}

function cancelRevisionRequest(): void {
  revisionToken += 1;
  revisionController?.abort();
  revisionController = null;
  clearRevisionTimer();
}

function errorFrom(caught: unknown, timedOut: boolean): AppError {
  if (timedOut) return new AppError('timeout');
  if (caught instanceof AppError) return caught;
  if (caught instanceof AnalysisFormatError) return new AppError('invalid', caught.message);
  if (caught instanceof Error) return new AppError('unknown', caught.message);
  return new AppError('unknown');
}

async function runAnalysis(options: TaskAnalysisOptions): Promise<void> {
  cancelAnalysisRequest();
  cancelRevisionRequest();
  context = options;
  active.value = true;
  analyzing.value = true;
  analysisError.value = null;
  applying.value = false;
  applyError.value = null;
  draft.value = null;
  problems.value = [];
  original.value = options.prompt;
  modelLabel.value = options.modelLabel;
  revisionCount.value = 0;

  const token = ++analysisToken;
  const controller = new AbortController();
  analysisController = controller;
  let timedOut = false;
  analysisTimer = window.setTimeout(() => {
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
        promptSlot: 'taskAnalysis',
      },
      controller.signal,
    );
    if (token !== analysisToken) return;
    if (response.truncated) throw new AppError('invalid');
    const parsed = parseAnalysisProblems(response.text);
    problems.value = parsed.map((problem) => ({
      ...problem,
      id: `problem-${++problemSequence}`,
      originalSuggestion: problem.suggestion,
      selected: true,
    }));
    analyzing.value = false;
  } catch (caught) {
    if (token !== analysisToken) return;
    analyzing.value = false;
    analysisError.value =
      !timedOut && caught instanceof Error && caught.name === 'AbortError'
        ? new AppError('network', caught.message)
        : errorFrom(caught, timedOut);
  } finally {
    if (token === analysisToken) {
      clearAnalysisTimer();
      analysisController = null;
    }
  }
}

function retryAnalysis(): void {
  if (!context) return;
  void runAnalysis(context);
}

function cancelAnalysis(): void {
  if (!analyzing.value) return;
  cancelAnalysisRequest();
  analyzing.value = false;
  active.value = false;
  problems.value = [];
  analysisError.value = null;
  original.value = '';
  context = null;
}

function close(): void {
  cancelAnalysisRequest();
  cancelRevisionRequest();
  active.value = false;
  analyzing.value = false;
  analysisError.value = null;
  applying.value = false;
  applyError.value = null;
  draft.value = null;
  problems.value = [];
  original.value = '';
  modelLabel.value = '';
  revisionCount.value = 0;
  context = null;
}

function toggleProblem(id: string): void {
  if (applying.value || draft.value !== null) return;
  const problem = problems.value.find((item) => item.id === id);
  if (!problem) return;
  problem.selected = !problem.selected;
  applyError.value = null;
}

function updateSuggestion(id: string, value: string): void {
  if (applying.value || draft.value !== null) return;
  const problem = problems.value.find((item) => item.id === id);
  if (!problem) return;
  problem.suggestion = value;
  applyError.value = null;
}

function resetSuggestion(id: string): void {
  if (applying.value || draft.value !== null) return;
  const problem = problems.value.find((item) => item.id === id);
  if (!problem) return;
  problem.suggestion = problem.originalSuggestion;
  applyError.value = null;
}

async function applySelected(): Promise<void> {
  if (!canApply.value || !context) return;
  const options = context;
  const chosen = selectedProblems.value.map(
    ({ severity, problem, impact, suggestion }): AnalysisProblem => ({
      severity,
      problem,
      impact,
      suggestion,
    }),
  );
  const payload = buildRevisionPayload(original.value, chosen);

  cancelRevisionRequest();
  applying.value = true;
  applyError.value = null;
  draft.value = null;
  revisionCount.value = chosen.length;

  const token = ++revisionToken;
  const controller = new AbortController();
  revisionController = controller;
  let timedOut = false;
  revisionTimer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs);

  try {
    const response = await options.provider.optimize(
      {
        prompt: payload,
        apiKey: options.apiKey,
        model: options.model,
        thinking: options.thinking,
        promptSlot: 'taskRevision',
      },
      controller.signal,
    );
    if (token !== revisionToken) return;
    if (response.truncated) throw new AppError('invalid');
    const text = normalizeRevisionText(response.text);
    if (!text) throw new AppError('empty');
    draft.value = text;
    applying.value = false;
  } catch (caught) {
    if (token !== revisionToken) return;
    applying.value = false;
    applyError.value =
      !timedOut && caught instanceof Error && caught.name === 'AbortError'
        ? new AppError('network', caught.message)
        : errorFrom(caught, timedOut);
  } finally {
    if (token === revisionToken) {
      clearRevisionTimer();
      revisionController = null;
    }
  }
}

function cancelApply(): void {
  if (!applying.value) return;
  cancelRevisionRequest();
  applying.value = false;
  applyError.value = null;
  revisionCount.value = 0;
}

function discardDraft(): void {
  if (draft.value === null) return;
  draft.value = null;
  applyError.value = null;
  revisionCount.value = 0;
}

export function useTaskAnalysis() {
  return {
    active,
    analyzing,
    analysisError,
    applying,
    applyError,
    draft,
    problems,
    original,
    modelLabel,
    revisionCount,
    selectedCount,
    hasEmptySelected,
    severityCounts,
    canApply,
    analyze: runAnalysis,
    retryAnalysis,
    cancelAnalysis,
    close,
    toggleProblem,
    updateSuggestion,
    resetSuggestion,
    applySelected,
    cancelApply,
    discardDraft,
  };
}
