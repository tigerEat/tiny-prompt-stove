export interface AnalysisProblem {
  problem: string;
  suggestion: string;
}

export class AnalysisFormatError extends Error {
  constructor(message = 'The analysis response is not in the expected format.') {
    super(message);
    this.name = 'AnalysisFormatError';
  }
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

/**
 * Parses the analyzer's structured response. Only problem and suggestion are
 * part of the contract; any missing field fails the whole analysis so the UI
 * never renders a partial problem list. Model order is preserved.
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

  return ((parsed as { problems: unknown[] }).problems).map((raw) => {
    if (!raw || typeof raw !== 'object') throw new AnalysisFormatError('Invalid problem entry.');
    const entry = raw as Record<string, unknown>;
    const problem = nonEmptyString(entry.problem);
    const suggestion = nonEmptyString(entry.suggestion);
    if (!problem || !suggestion) {
      throw new AnalysisFormatError('Missing problem fields.');
    }
    return { problem, suggestion } satisfies AnalysisProblem;
  });
}

/**
 * Serializes exactly the user-selected, user-edited suggestion texts for the
 * model revision request. Analysis metadata stays out of the payload. "<" is
 * escaped so the payload cannot close <task_data>.
 */
export function buildRevisionPayload(
  original: string,
  selectedSuggestions: string[],
): string {
  return JSON.stringify({
    original_prompt: original,
    selected_suggestions: selectedSuggestions,
  }).replace(/</g, '\\u003c');
}

/** Tolerates a model ignoring the "no code fence" rule; returns plain prompt text. */
export function normalizeRevisionText(text: string): string {
  return stripCodeFence(text);
}
