import { expect, type Locator, type Page } from '@playwright/test';
import { HistoryPanel } from './history.panel';
import { SettingsDialog } from './settings.dialog';

/**
 * The single-screen app. Component page objects are exposed as getters so
 * specs read like user journeys and selectors stay in one place.
 */
export class AppPage {
  readonly page: Page;

  readonly documentRoot: Locator;
  readonly shell: Locator;
  readonly workspace: Locator;
  readonly storageBanner: Locator;

  readonly statusPill: Locator;
  readonly historyToggle: Locator;
  readonly themeToggle: Locator;
  readonly systemToggle: Locator;
  readonly localeToggle: Locator;
  readonly settingsToggle: Locator;

  readonly promptPane: Locator;
  readonly paneResizer: Locator;
  readonly promptInput: Locator;
  readonly charCount: Locator;
  readonly modeExpression: Locator;
  readonly modeTask: Locator;
  readonly inputReset: Locator;
  readonly optimizeButton: Locator;
  readonly keyHint: Locator;
  readonly emptyHint: Locator;

  readonly resultPane: Locator;
  readonly resultEmpty: Locator;
  readonly resultLoading: Locator;
  readonly resultSuccess: Locator;
  readonly resultError: Locator;
  readonly resultText: Locator;
  readonly resultPreview: Locator;
  readonly resultListItems: Locator;
  readonly resultHeadings: Locator;
  readonly codeBlocks: Locator;
  readonly codeLanguages: Locator;
  readonly codeCopyButtons: Locator;
  readonly codeSources: Locator;
  readonly codeTokens: Locator;
  readonly viewSwitch: Locator;
  readonly viewPreview: Locator;
  readonly viewRaw: Locator;
  readonly streamReasoning: Locator;
  readonly streamReasoningText: Locator;
  readonly streamText: Locator;
  readonly streamCodeBlocks: Locator;
  readonly streamCodeSources: Locator;
  readonly loadingLabel: Locator;
  readonly resultMeta: Locator;
  readonly resultModeChip: Locator;
  readonly copyButton: Locator;
  readonly saveStatus: Locator;
  readonly truncatedWarning: Locator;
  readonly reasoning: Locator;
  readonly reasoningToggle: Locator;
  readonly reasoningText: Locator;
  readonly errorMessage: Locator;
  readonly errorDetails: Locator;
  readonly errorDetailsToggle: Locator;
  readonly errorDetailsText: Locator;
  readonly retryButton: Locator;
  readonly cancelButton: Locator;
  readonly resultOpenSettings: Locator;

  readonly analyzeButton: Locator;
  readonly mobileAnalyze: Locator;
  readonly taskAnalysisPane: Locator;
  readonly analysisTitle: Locator;
  readonly analysisMeta: Locator;
  readonly analysisLoading: Locator;
  readonly analysisError: Locator;
  readonly analysisErrorMessage: Locator;
  readonly analysisRetry: Locator;
  readonly analysisReview: Locator;
  readonly analysisProblem: Locator;
  readonly analysisCheckboxes: Locator;
  readonly analysisSuggestionInput: Locator;
  readonly analysisDone: Locator;
  readonly analysisRestore: Locator;
  readonly analysisEdited: Locator;
  readonly analysisEmptySuggestion: Locator;
  readonly analysisSelectionSummary: Locator;
  readonly analysisApply: Locator;
  readonly analysisApplyError: Locator;
  readonly analysisDraft: Locator;
  readonly analysisDraftText: Locator;
  readonly analysisDiffInsert: Locator;
  readonly analysisCopy: Locator;
  readonly analysisUndo: Locator;
  readonly analysisAdopt: Locator;
  readonly analysisClose: Locator;
  readonly analysisReanalyze: Locator;
  readonly analysisStop: Locator;
  readonly analysisRevisionLoading: Locator;
  readonly analysisRevisionStop: Locator;
  readonly mobileAnalysisApply: Locator;
  readonly mobileAnalysisCopy: Locator;
  readonly mobileAnalysisUndo: Locator;
  readonly mobileAnalysisAdopt: Locator;
  readonly mobileAnalysisStop: Locator;
  readonly mobileRevisionStop: Locator;
  readonly mobileAnalysisRetry: Locator;
  readonly mobileAnalysisClose: Locator;
  readonly resultRegionTabs: Locator;
  readonly showResultView: Locator;
  readonly showAnalysisView: Locator;
  readonly analysisBaseChanged: Locator;

  readonly historyRailRoot: Locator;
  readonly historyDialogRoot: Locator;
  readonly mobileActionbar: Locator;
  readonly mobileOptimize: Locator;

  readonly confirmDialog: Locator;
  readonly confirmAccept: Locator;
  readonly confirmCancel: Locator;

  constructor(page: Page) {
    this.page = page;
    this.documentRoot = page.locator('html');
    this.shell = page.getByTestId('app-shell');
    this.workspace = page.getByTestId('workspace');
    this.storageBanner = page.getByTestId('storage-banner');

    this.statusPill = page.getByTestId('status-pill');
    this.historyToggle = page.getByTestId('history-toggle');
    this.themeToggle = page.getByTestId('theme-toggle');
    this.systemToggle = page.getByTestId('system-toggle');
    this.localeToggle = page.getByTestId('locale-toggle');
    this.settingsToggle = page.getByTestId('settings-toggle');

    this.promptPane = page.getByTestId('prompt-pane');
    this.paneResizer = page.getByTestId('pane-resizer');
    this.promptInput = page.getByTestId('prompt-input');
    this.charCount = page.getByTestId('char-count');
    this.modeExpression = page.getByTestId('mode-expression');
    this.modeTask = page.getByTestId('mode-task');
    this.inputReset = page.getByTestId('input-reset');
    this.optimizeButton = page.getByTestId('optimize-button');
    this.keyHint = page.getByTestId('key-hint');
    this.emptyHint = page.getByTestId('empty-hint');

    this.resultPane = page.getByTestId('result-pane');
    this.resultEmpty = page.getByTestId('result-empty');
    this.resultLoading = page.getByTestId('result-loading');
    this.resultSuccess = page.getByTestId('result-success');
    this.resultError = page.getByTestId('result-error');
    this.resultText = page.getByTestId('result-text');
    this.resultPreview = page.getByTestId('result-preview');
    this.resultListItems = this.resultPreview.getByRole('listitem');
    this.resultHeadings = this.resultPreview.getByRole('heading');
    this.codeBlocks = this.resultPreview.getByTestId('code-block');
    this.codeLanguages = this.resultPreview.getByTestId('code-lang');
    this.codeCopyButtons = this.resultPreview.getByTestId('code-copy');
    this.codeSources = this.resultPreview.getByTestId('code-source');
    this.codeTokens = this.resultPreview.getByTestId('code-token');
    this.viewSwitch = page.getByTestId('result-view-switch');
    this.viewPreview = page.getByTestId('result-view-preview');
    this.viewRaw = page.getByTestId('result-view-raw');
    this.streamReasoning = page.getByTestId('stream-reasoning');
    this.streamReasoningText = page.getByTestId('stream-reasoning-text');
    this.streamText = page.getByTestId('stream-text');
    this.streamCodeBlocks = this.streamText.getByTestId('code-block');
    this.streamCodeSources = this.streamText.getByTestId('code-source');
    this.loadingLabel = page.getByTestId('loading-label');
    this.resultMeta = page.getByTestId('result-meta');
    this.resultModeChip = page.getByTestId('result-mode-chip');
    this.copyButton = page.getByTestId('copy-button');
    this.saveStatus = page.getByTestId('save-status');
    this.truncatedWarning = page.getByTestId('truncated-warning');
    this.reasoning = page.getByTestId('reasoning');
    this.reasoningToggle = page.getByTestId('reasoning-toggle');
    this.reasoningText = page.getByTestId('reasoning-text');
    this.errorMessage = page.getByTestId('error-message');
    this.errorDetails = page.getByTestId('error-details');
    this.errorDetailsToggle = page.getByTestId('error-details-toggle');
    this.errorDetailsText = page.getByTestId('error-details-text');
    this.retryButton = page.getByTestId('retry-button');
    this.cancelButton = page.getByTestId('cancel-button');
    this.resultOpenSettings = page.getByTestId('result-open-settings');

    this.analyzeButton = page.getByTestId('analyze-button');
    this.mobileAnalyze = page.getByTestId('mobile-analyze');
    this.taskAnalysisPane = page.getByTestId('task-analysis-pane');
    this.analysisTitle = page.getByTestId('analysis-title');
    this.analysisMeta = page.getByTestId('analysis-meta');
    this.analysisLoading = page.getByTestId('analysis-loading');
    this.analysisError = page.getByTestId('analysis-error');
    this.analysisErrorMessage = page.getByTestId('analysis-error-message');
    this.analysisRetry = page.getByTestId('analysis-retry');
    this.analysisReview = page.getByTestId('analysis-review');
    this.analysisProblem = page.getByTestId('analysis-problem');
    this.analysisCheckboxes = page.getByTestId('analysis-checkbox');
    this.analysisSuggestionInput = page.getByTestId('analysis-suggestion-input');
    this.analysisDone = page.getByTestId('analysis-done');
    this.analysisRestore = page.getByTestId('analysis-restore');
    this.analysisEdited = page.getByTestId('analysis-edited');
    this.analysisEmptySuggestion = page.getByTestId('analysis-empty-suggestion');
    this.analysisSelectionSummary = page.getByTestId('analysis-selection-summary');
    this.analysisApply = page.getByTestId('analysis-apply');
    this.analysisApplyError = page.getByTestId('analysis-apply-error');
    this.analysisDraft = page.getByTestId('analysis-draft');
    this.analysisDraftText = page.getByTestId('analysis-draft-text');
    this.analysisDiffInsert = page.getByTestId('analysis-diff-insert');
    this.analysisCopy = page.getByTestId('analysis-copy');
    this.analysisUndo = page.getByTestId('analysis-undo');
    this.analysisAdopt = page.getByTestId('analysis-adopt');
    this.analysisClose = page.getByTestId('analysis-close');
    this.analysisReanalyze = page.getByTestId('analysis-reanalyze');
    this.analysisStop = page.getByTestId('analysis-stop');
    this.analysisRevisionLoading = page.getByTestId('revision-loading');
    this.analysisRevisionStop = page.getByTestId('revision-stop');
    this.mobileAnalysisApply = page.getByTestId('mobile-analysis-apply');
    this.mobileAnalysisCopy = page.getByTestId('mobile-analysis-copy');
    this.mobileAnalysisUndo = page.getByTestId('mobile-analysis-undo');
    this.mobileAnalysisAdopt = page.getByTestId('mobile-analysis-adopt');
    this.mobileAnalysisStop = page.getByTestId('mobile-analysis-stop');
    this.mobileRevisionStop = page.getByTestId('mobile-revision-stop');
    this.mobileAnalysisRetry = page.getByTestId('mobile-analysis-retry');
    this.mobileAnalysisClose = page.getByTestId('mobile-analysis-close');
    this.resultRegionTabs = page.getByTestId('result-region-tabs');
    this.showResultView = page.getByTestId('show-result-view');
    this.showAnalysisView = page.getByTestId('show-analysis-view');
    this.analysisBaseChanged = page.getByTestId('analysis-base-changed');

    this.historyRailRoot = page.getByTestId('history-rail');
    this.historyDialogRoot = page.getByTestId('history-dialog');
    this.mobileActionbar = page.getByTestId('mobile-actionbar');
    this.mobileOptimize = page.getByTestId('mobile-optimize');

    this.confirmDialog = page.getByTestId('confirm-dialog');
    this.confirmAccept = page.getByTestId('confirm-accept');
    this.confirmCancel = page.getByTestId('confirm-cancel');
  }

  get historyRail(): HistoryPanel {
    return new HistoryPanel(this.historyRailRoot);
  }

  get historySheet(): HistoryPanel {
    return new HistoryPanel(this.historyDialogRoot);
  }

  async goto(path = '/'): Promise<void> {
    await this.page.goto(path);
    await expect(this.shell).toBeVisible();
    await expect(this.promptInput).toBeVisible();
  }

  async openSettings(): Promise<SettingsDialog> {
    await this.settingsToggle.click();
    const dialog = new SettingsDialog(this.page);
    await dialog.expectOpen();
    return dialog;
  }

  async openHistorySheet(): Promise<void> {
    await this.historyToggle.click();
    await expect(this.historyDialogRoot).toBeVisible();
  }

  async closeHistorySheet(): Promise<void> {
    await this.historyDialogRoot.getByTestId('history-close').click();
    await expect(this.historyDialogRoot).toBeHidden();
  }

  async setPrompt(value: string): Promise<void> {
    await this.promptInput.fill(value);
  }

  async paneWidths(): Promise<{ prompt: number; result: number }> {
    const [promptBox, resultBox] = await Promise.all([
      this.promptPane.boundingBox(),
      this.resultPane.boundingBox(),
    ]);
    if (!promptBox || !resultBox) throw new Error('Pane geometry is unavailable');
    return { prompt: promptBox.width, result: resultBox.width };
  }

  async historyRailWidth(): Promise<number> {
    const box = await this.historyRailRoot.boundingBox();
    if (!box) throw new Error('History rail geometry is unavailable');
    return box.width;
  }

  async dragPaneResizer(deltaX: number): Promise<void> {
    const box = await this.paneResizer.boundingBox();
    if (!box) throw new Error('Pane resizer is not visible');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y);
    await this.page.mouse.down();
    await this.page.mouse.move(x + deltaX, y, { steps: 8 });
    await this.page.mouse.up();
  }

  async optimize(prompt?: string): Promise<void> {
    if (prompt !== undefined) await this.setPrompt(prompt);
    await this.optimizeButton.click();
  }

  analysisCheckbox(index: number): Locator {
    return this.analysisCheckboxes.nth(index);
  }

  async expectStatus(text: string): Promise<void> {
    await expect(this.statusPill).toContainText(text);
  }

  async expectSuccess(): Promise<void> {
    await expect(this.resultSuccess).toBeVisible();
  }

  async expectError(): Promise<void> {
    await expect(this.resultError).toBeVisible();
  }

  async expectResultEmpty(): Promise<void> {
    await expect(this.resultEmpty).toBeVisible();
  }

  async acceptConfirm(): Promise<void> {
    await this.confirmAccept.click();
    await expect(this.confirmDialog).toBeHidden();
  }

  async cancelConfirm(): Promise<void> {
    await this.confirmCancel.click();
    await expect(this.confirmDialog).toBeHidden();
  }
}
