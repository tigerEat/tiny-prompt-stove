import { expect, type Locator } from '@playwright/test';

/** Scoped wrapper for the history drawer (desktop side sheet, mobile bottom sheet). */
export class HistoryPanel {
  readonly root: Locator;
  readonly items: Locator;
  readonly empty: Locator;
  readonly count: Locator;
  readonly clearButton: Locator;

  constructor(root: Locator) {
    this.root = root;
    this.items = root.getByTestId('history-item');
    this.empty = root.getByTestId('history-empty');
    this.count = root.getByTestId('history-count');
    this.clearButton = root.getByTestId('history-clear');
  }

  async expectCount(count: number): Promise<void> {
    await expect(this.items).toHaveCount(count);
  }

  async expectEmpty(): Promise<void> {
    await expect(this.empty).toBeVisible();
    await expect(this.items).toHaveCount(0);
  }

  async openEntry(index = 0): Promise<void> {
    await this.items.nth(index).getByTestId('history-item-open').click();
  }

  async deleteEntry(index = 0): Promise<void> {
    await this.items.nth(index).getByTestId('history-delete').click();
  }

  async deleteEntryByText(text: string): Promise<void> {
    await this.itemByText(text).getByTestId('history-delete').click();
  }

  itemByText(text: string): Locator {
    return this.items.filter({ hasText: text });
  }

  promptVersion(index = 0): Locator {
    return this.items.nth(index).getByTestId('history-prompt-version');
  }

  analysisBadge(index = 0): Locator {
    return this.items.nth(index).getByTestId('history-analysis-badge');
  }

  async expectActive(index = 0): Promise<void> {
    await expect(this.items.nth(index)).toHaveAttribute('data-active', 'true');
  }

  async clearAll(): Promise<void> {
    await this.clearButton.click();
  }
}
