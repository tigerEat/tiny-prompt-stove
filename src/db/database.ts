import Dexie, { type Table } from 'dexie';
import type { ProviderId } from '../providers/types';
import type { PromptId, PromptMode } from '../prompts/optimizer';

export interface HistoryEntry {
  id: string;
  createdAt: number;
  modelId: ProviderId;
  /** API model ID when the provider lets the user choose one. */
  model?: string;
  /** Prompt mode used for this result; older rows are treated as expression. */
  mode?: PromptMode;
  /** Prompt family used for this result; v3 backfills it from mode. */
  promptId?: PromptId;
  /** Frozen prompt version; absent on rows created before v3 and never guessed. */
  promptVersion?: string;
  /** True when the result was adopted from the task analysis revision flow. */
  fromAnalysis?: boolean;
  original: string;
  optimized: string;
  reasoning?: string;
}

export type SettingKey =
  | 'apiKey'
  | 'apiKey:openai'
  | 'apiKey:anthropic'
  | 'apiKey:qwen'
  | 'apiKey:kimi'
  | 'model:openai'
  | 'model:anthropic'
  | 'model:qwen'
  | 'model:kimi'
  | 'modelId'
  | 'thinking'
  | 'mode';

export interface SettingRecord {
  key: SettingKey;
  value: string | boolean;
}

export class AppDatabase extends Dexie {
  history!: Table<HistoryEntry, string>;
  settings!: Table<SettingRecord, string>;

  constructor() {
    super('tiny-prompt-stove');
    this.version(1).stores({
      history: 'id, createdAt',
      settings: 'key',
    });
    // Adds HistoryEntry.mode without an index; existing rows become expression.
    this.version(2)
      .stores({
        history: 'id, createdAt',
        settings: 'key',
      })
      .upgrade((tx) =>
        tx
          .table<HistoryEntry, string>('history')
          .toCollection()
          .modify((entry) => {
            if (!entry.mode) entry.mode = 'expression';
          }),
      );
    // Adds prompt lineage without an index. The prompt family can be recovered
    // from mode, but the prompt version cannot and is deliberately left unset.
    this.version(3)
      .stores({
        history: 'id, createdAt',
        settings: 'key',
      })
      .upgrade((tx) =>
        tx
          .table<HistoryEntry, string>('history')
          .toCollection()
          .modify((entry) => {
            if (!entry.promptId) entry.promptId = entry.mode === 'task' ? 'task' : 'expression';
          }),
      );
    // Adds HistoryEntry.fromAnalysis without an index. Only task-revision rows
    // were produced by the analysis flow; every other row is a direct result.
    this.version(4)
      .stores({
        history: 'id, createdAt',
        settings: 'key',
      })
      .upgrade((tx) =>
        tx
          .table<HistoryEntry, string>('history')
          .toCollection()
          .modify((entry) => {
            entry.fromAnalysis = entry.promptId === 'task-revision';
          }),
      );
    // The task-revision prompt previously released as 1.1.0 is now 1.0.0.
    // Renumber only rows that recorded that released version; older or
    // unversioned rows keep whatever lineage was actually stored.
    this.version(5)
      .stores({
        history: 'id, createdAt',
        settings: 'key',
      })
      .upgrade((tx) =>
        tx
          .table<HistoryEntry, string>('history')
          .toCollection()
          .modify((entry) => {
            if (entry.promptId === 'task-revision' && entry.promptVersion === '1.1.0') {
              entry.promptVersion = '1.0.0';
            }
          }),
      );
  }
}

export const db = new AppDatabase();

export async function ensureDatabase(): Promise<boolean> {
  try {
    if (!db.isOpen()) await db.open();
    return true;
  } catch {
    return false;
  }
}
