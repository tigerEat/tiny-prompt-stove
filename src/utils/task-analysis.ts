export type ProblemSeverity = 'critical' | 'important' | 'minor';

export interface AnalysisProblem {
  severity: ProblemSeverity;
  problem: string;
  impact: string;
  suggestion: string;
}

export const SEVERITY_ORDER: Record<ProblemSeverity, number> = {
  critical: 0,
  important: 1,
  minor: 2,
};

export class AnalysisFormatError extends Error {
  constructor(message = 'The analysis response is not in the expected format.') {
    super(message);
    this.name = 'AnalysisFormatError';
  }
}

export function isProblemSeverity(value: unknown): value is ProblemSeverity {
  return value === 'critical' || value === 'important' || value === 'minor';
}

function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```[^\n]*\n([\s\S]*?)\n```$/);
  return (fenced ? fenced[1] : trimmed).trim();
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Sorts a copy by severity while keeping the model's order within a level. */
export function sortProblems(problems: AnalysisProblem[]): AnalysisProblem[] {
  return problems
    .map((problem, index) => ({ problem, index }))
    .sort(
      (a, b) =>
        SEVERITY_ORDER[a.problem.severity] - SEVERITY_ORDER[b.problem.severity] ||
        a.index - b.index,
    )
    .map(({ problem }) => problem);
}

/**
 * Parses the analyzer's structured response. Any malformed field fails the
 * whole analysis so the UI never renders a partial problem list.
 */
export function parseAnalysisProblems(text: string): AnalysisProblem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.trim());
  } catch {
    throw new AnalysisFormatError('Invalid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { problems?: unknown }).problems)) {
    throw new AnalysisFormatError('Missing problems array.');
  }

  const problems = ((parsed as { problems: unknown[] }).problems).map((raw) => {
    if (!raw || typeof raw !== 'object') throw new AnalysisFormatError('Invalid problem entry.');
    const entry = raw as Record<string, unknown>;
    if (!isProblemSeverity(entry.severity)) {
      throw new AnalysisFormatError('Invalid severity.');
    }
    const problem = nonEmptyString(entry.problem);
    const impact = nonEmptyString(entry.impact);
    const suggestion = nonEmptyString(entry.suggestion);
    if (!problem || !impact || !suggestion) {
      throw new AnalysisFormatError('Missing problem fields.');
    }
    return { severity: entry.severity, problem, impact, suggestion } satisfies AnalysisProblem;
  });
  return sortProblems(problems);
}

/**
 * Serializes exactly the user-selected, user-edited suggestions for the model
 * revision request. "<" is escaped so the payload cannot close <task_data>.
 */
export function buildRevisionPayload(
  original: string,
  selected: AnalysisProblem[],
): string {
  return JSON.stringify({
    original_prompt: original,
    selected_suggestions: selected.map(({ severity, problem, impact, suggestion }) => ({
      severity,
      problem,
      impact,
      suggestion,
    })),
  }).replace(/</g, '\\u003c');
}

/** Tolerates a model ignoring the "no code fence" rule; returns plain prompt text. */
export function normalizeRevisionText(text: string): string {
  return stripCodeFence(text);
}
