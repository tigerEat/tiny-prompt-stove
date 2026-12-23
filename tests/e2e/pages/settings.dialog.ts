import { expect, type Locator, type Page } from '@playwright/test';

export type SettingsModel =
  | 'deepseek-flash'
  | 'openai'
  | 'anthropic'
  | 'qwen'
  | 'kimi'
  | 'mock';

/** Page object for the right-side settings drawer. */
export class SettingsDialog {
  readonly page: Page;
  readonly root: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly closeButton: Locator;
  readonly error: Locator;
  readonly apiEndpoint: Locator;

  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId('settings-dialog');
    this.saveButton = this.root.getByTestId('settings-save');
    this.cancelButton = this.root.getByTestId('settings-cancel');
    this.closeButton = this.root.getByTestId('settings-close');
    this.error = this.root.getByTestId('settings-error');
    this.apiEndpoint = this.root.getByTestId('settings-api-endpoint');
  }

  async expectOpen(): Promise<void> {
    await expect(this.root).toBeVisible();
  }

  async expectClosed(): Promise<void> {
    await expect(this.root).toBeHidden();
  }

  async chooseModel(model: SettingsModel): Promise<void> {
    await this.root.getByTestId('settings-model-select').selectOption(model);
  }

  modelOption(model: SettingsModel): Locator {
    return this.root.getByTestId(`settings-model-option-${model}`);
  }

  async fillModelName(model: string): Promise<void> {
    await this.root.getByTestId('settings-model-name').fill(model);
  }

  async fillKey(key: string): Promise<void> {
    await this.root.getByTestId('settings-api-key').fill(key);
  }

  async setRemember(remember: boolean): Promise<void> {
    await this.root.getByTestId('settings-remember').setChecked(remember);
  }

  async setThinking(thinking: boolean): Promise<void> {
    await this.root.getByTestId('settings-thinking').setChecked(thinking);
  }

  async toggleKeyVisibility(): Promise<void> {
    await this.root.getByTestId('settings-toggle-key-visibility').click();
  }

  async deleteStoredKey(): Promise<void> {
    await this.root.getByTestId('settings-delete-key').click();
  }

  async save(): Promise<void> {
    await this.saveButton.click();
    await this.expectClosed();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
    await this.expectClosed();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
    await this.expectClosed();
  }

  async expectError(message: string): Promise<void> {
    await expect(this.error).toBeVisible();
    await expect(this.error).toHaveText(message);
  }
}
