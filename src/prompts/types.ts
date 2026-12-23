// Shared types for the prompt seam in ./optimizer.ts. Prompt text belongs in
// ./versions/<prompt>-<version>.ts, one frozen module per registered version.

export type PromptMode = "expression" | "task";

export type PromptId =
  | "expression"
  | "task"
  | "task-analysis"
  | "task-revision";

export type PromptSlot = PromptMode | "taskAnalysis" | "taskRevision";

export interface PromptVersion {
  /** Stable prompt family; recorded with history entries. */
  promptId: PromptId;
  /** Version of the frozen prompt text; independent from the app version. */
  version: string;
  mode: PromptMode;
  systemPrompt: string;
  /** App-controlled prefix for the user message; empty when the prompt owns it. */
  importantNotes: string;
}
