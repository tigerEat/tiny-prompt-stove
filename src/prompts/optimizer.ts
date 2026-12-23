// Public prompt seam. The app and providers read the active prompt only through
// PROMPT_VARIANTS, so callers never import a version module directly.
//
// Two modes share one input → optimize → result loop:
// - expression: improve wording only.
// - task: task optimization, whose prompt text is supplied by the project
//   owner. While the active prompt is empty the mode stays disabled in the UI
//   and is never sent to a provider.
//
// Frozen prompt text lives in one module per version under ./versions/; this
// file owns the registry, active pointers, readiness checks and the user
// message envelope.
//
// Versioning contract:
// - Every registered prompt version is frozen. To change a prompt, add a new
//   version module under ./versions/ and a registry entry; never edit an
//   existing version module.
// - ACTIVE_PROMPT_REFS is the only active pointer. Changing it is a prompt
//   release, not a data migration.
// - The "版本" line inside a prompt is part of the supplied text and is not
//   the app's version marker.
import type { PromptMode, PromptSlot, PromptVersion } from "./types";
import { EXPRESSION_PROMPT_V1_0_0 } from "./versions/expression-1.0.0";
import { TASK_PROMPT_V1_0_0 } from "./versions/task-1.0.0";
import { TASK_ANALYSIS_PROMPT_V1_0_0 } from "./versions/task-analysis-1.0.0";
import { TASK_ANALYSIS_PROMPT_V1_1_0 } from "./versions/task-analysis-1.1.0";
import { TASK_REVISION_PROMPT_V1_0_0 } from "./versions/task-revision-1.0.0";
import { TASK_REVISION_PROMPT_V1_1_0 } from "./versions/task-revision-1.1.0";

export type { PromptId, PromptMode, PromptSlot, PromptVersion } from "./types";

/** Frozen prompt versions. Old entries stay here after a newer version ships. */
export const PROMPT_VERSIONS = {
  "expression@1.0.0": EXPRESSION_PROMPT_V1_0_0,
  "task@1.0.0": TASK_PROMPT_V1_0_0,
  "task-analysis@1.0.0": TASK_ANALYSIS_PROMPT_V1_0_0,
  "task-analysis@1.1.0": TASK_ANALYSIS_PROMPT_V1_1_0,
  "task-revision@1.0.0": TASK_REVISION_PROMPT_V1_0_0,
  "task-revision@1.1.0": TASK_REVISION_PROMPT_V1_1_0,
} satisfies Record<string, PromptVersion>;

export type PromptRef = keyof typeof PROMPT_VERSIONS;

/** Active prompt pointer for each slot; promote a prompt by changing this map. */
export const ACTIVE_PROMPT_REFS: Record<PromptSlot, PromptRef> = {
  expression: "expression@1.0.0",
  task: "task@1.0.0",
  taskAnalysis: "task-analysis@1.1.0",
  taskRevision: "task-revision@1.1.0",
};

export const PROMPT_VARIANTS: Record<PromptSlot, PromptVersion> = {
  expression: PROMPT_VERSIONS[ACTIVE_PROMPT_REFS.expression],
  task: PROMPT_VERSIONS[ACTIVE_PROMPT_REFS.task],
  taskAnalysis: PROMPT_VERSIONS[ACTIVE_PROMPT_REFS.taskAnalysis],
  taskRevision: PROMPT_VERSIONS[ACTIVE_PROMPT_REFS.taskRevision],
};

export const PROMPT_MODES: PromptMode[] = ["expression", "task"];

/** True when the variant has a system prompt and may be sent to a provider. */
export function isPromptVariantReady(mode: PromptMode): boolean {
  return PROMPT_VARIANTS[mode].systemPrompt.trim().length > 0;
}

/** Same readiness check for any prompt slot (optimize modes + task analysis). */
export function isPromptSlotReady(slot: PromptSlot): boolean {
  return PROMPT_VARIANTS[slot].systemPrompt.trim().length > 0;
}

export function isPromptMode(value: unknown): value is PromptMode {
  return value === "expression" || value === "task";
}

/**
 * Builds the user message: optional fixed notes + one data block holding the
 * raw prompt. The default mode keeps the one-argument call.
 */
export function buildOptimizerUserContent(
  prompt: string,
  modeOrVariant: PromptMode | PromptVersion = "expression",
): string {
  const envelope = `<task_data>\n${prompt}\n</task_data>`;
  const variant =
    typeof modeOrVariant === "string"
      ? PROMPT_VARIANTS[modeOrVariant]
      : modeOrVariant;
  const notes = variant.importantNotes;
  return notes ? `${notes}\n\n${envelope}` : envelope;
}
