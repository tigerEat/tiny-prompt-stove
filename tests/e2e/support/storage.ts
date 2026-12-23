import type { Page } from '@playwright/test';

export type SeedModelId =
  | 'deepseek-flash'
  | 'openai'
  | 'anthropic'
  | 'qwen'
  | 'kimi'
  | 'mock';
export type SeedPromptMode = 'expression' | 'task';

export interface SeedSettings {
  modelId?: SeedModelId;
  thinking?: boolean;
  apiKey?: string;
  mode?: SeedPromptMode;
}

export interface SeedHistoryEntry {
  id: string;
  createdAt: number;
  modelId: SeedModelId;
  model?: string;
  mode?: SeedPromptMode;
  promptId?: SeedPromptMode | 'task-revision';
  promptVersion?: string;
  fromAnalysis?: boolean;
  original: string;
  optimized: string;
  reasoning?: string;
}

export interface SeedAppStateOptions {
  settings?: SeedSettings;
  history?: SeedHistoryEntry[];
  /** localStorage keys written before the reload, e.g. `proof.theme`. */
  localStorage?: Record<string, string>;
  /**
   * Seed the pre-v3 database (native version 20), then let the app run the
   * Dexie upgrades. Ordinary tests seed v5 directly (native version 50).
   */
  legacyV2?: boolean;
  /** Seed the v3 database (native version 30) to exercise the v4 upgrade. */
  legacyV3?: boolean;
  /** Seed the v4 database (native version 40) to exercise the v5 upgrade. */
  legacyV4?: boolean;
}

const LEGACY_SEED_PATH = '/__e2e_seed__';

/**
 * Replaces the app's IndexedDB state and reloads the page.
 *
 * Dexie multiplies its declared schema version (5) by 10, so the native
 * IndexedDB version is 50. The native stores mirror `src/db/database.ts`
 * version 5. If the Dexie schema changes, update this helper (and the native
 * version) in the same PR. `legacyV2`, `legacyV3` and `legacyV4` seed earlier
 * versions so tests can exercise the upgrade path.
 */
export async function seedAppState(page: Page, options: SeedAppStateOptions): Promise<void> {
  const legacy = options.legacyV2 || options.legacyV3 || options.legacyV4;
  if (legacy) {
    // Use a same-origin blank page so the app's Dexie connection cannot block
    // creating the old database schema.
    await page.route(`**${LEGACY_SEED_PATH}`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><html><body></body></html>',
      }),
    );
    await page.goto(LEGACY_SEED_PATH);
  } else {
    await page.goto('/');
  }

  await page.evaluate(async (seed) => {
    const nativeVersion = seed.legacyV2 ? 20 : seed.legacyV3 ? 30 : seed.legacyV4 ? 40 : 50;
    if (seed.legacyV2 || seed.legacyV3 || seed.legacyV4) {
      // A test can seed several schema generations in one page; drop the newer
      // database first so IndexedDB accepts the older native version.
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('tiny-prompt-stove');
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error ?? new Error('Could not delete the app database'));
        request.onblocked = () => reject(new Error('Could not delete the app database'));
      });
    }
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('tiny-prompt-stove', nativeVersion);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('history')) {
          const history = db.createObjectStore('history', { keyPath: 'id' });
          history.createIndex('createdAt', 'createdAt');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
      request.onerror = () => reject(request.error ?? new Error('Could not open the app database'));
      request.onsuccess = () => resolve(request.result);
    });

    try {
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction(['settings', 'history'], 'readwrite');
        const settings = tx.objectStore('settings');
        const history = tx.objectStore('history');
        settings.clear();
        history.clear();

        if (seed.localStorage) {
          for (const [key, value] of Object.entries(seed.localStorage)) {
            localStorage.setItem(key, value);
          }
        }

        for (const [key, value] of Object.entries(seed.settings ?? {})) {
          if (value !== undefined) settings.put({ key, value });
        }

        for (const entry of seed.history ?? []) {
          history.put({ mode: 'expression', ...entry });
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Seeding transaction failed'));
        tx.onabort = () => reject(tx.error ?? new Error('Seeding transaction aborted'));
      });
    } finally {
      database.close();
    }
  }, options);

  if (legacy) {
    await page.unroute(`**${LEGACY_SEED_PATH}`);
    await page.goto('/');
  } else {
    await page.reload();
  }
}

/** Reads history rows straight from IndexedDB for persistence assertions. */
export async function readHistoryEntries(page: Page): Promise<SeedHistoryEntry[]> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('tiny-prompt-stove');
      request.onerror = () => reject(request.error ?? new Error('Could not open the app database'));
      request.onsuccess = () => resolve(request.result);
    });

    try {
      return await new Promise<SeedHistoryEntry[]>((resolve, reject) => {
        const tx = database.transaction('history', 'readonly');
        const request = tx.objectStore('history').getAll();
        request.onsuccess = () => resolve(request.result as SeedHistoryEntry[]);
        request.onerror = () => reject(request.error ?? new Error('Reading history failed'));
      });
    } finally {
      database.close();
    }
  });
}
