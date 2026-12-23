import { expect, test } from '../../fixtures/test';
import { HISTORY_SEED, PROMPTS, UI } from '../../data/test-data';
import { seedAppState } from '../../support/storage';

test.describe('[REG] 移动端布局与抽屉', { tag: ['@regression', '@p1'] }, () => {
  test('[REG-50] <768px 单列布局、底部优化与历史抽屉', async ({ app }) => {
    await app.goto();

    await expect(app.page.getByTestId('history-rail')).toHaveCount(0);
    await expect(app.paneResizer).toBeHidden();
    await expect(app.historyToggle).toBeVisible();
    await expect(app.themeToggle).toBeHidden();
    await expect(app.localeToggle).toBeHidden();
    await expect(app.statusPill).toBeHidden();
    await expect(app.mobileActionbar).toBeVisible();
    await expect(app.mobileOptimize).toBeDisabled();

    const settings = await app.openSettings();
    await settings.chooseModel('mock');
    await settings.save();

    await app.setPrompt(PROMPTS.expression);
    await expect(app.mobileOptimize).toBeEnabled();
    await app.mobileOptimize.click();
    await app.expectSuccess();
    await expect(app.historyToggleCount).toHaveText('1');

    await app.openHistorySheet();
    await app.historySheet.expectCount(1);
    await app.closeHistorySheet();
  });

  test('[REG-51] 移动端设置中的主题与语言可持久化', async ({ app, page }) => {
    await app.goto();
    const settings = await app.openSettings();

    await expect(settings.root.getByTestId('settings-theme-light')).toBeVisible();
    await settings.root.getByTestId('settings-theme-light').click();
    await expect(app.documentRoot).toHaveAttribute('data-theme', 'light');

    await settings.root.getByTestId('settings-locale-en').click();
    await expect(app.documentRoot).toHaveAttribute('lang', 'en');
    await settings.cancel();

    await expect(app.promptInput).toHaveAccessibleName(UI.en.inputTitle);
    await page.reload();
    await expect(page).toHaveTitle(UI.en.documentTitle);
    await expect(app.documentRoot).toHaveAttribute('data-theme', 'light');
  });

  test('[REG-52] 移动端历史回放关闭抽屉并回填工作区', async ({ app }) => {
    await seedAppState(app.page, {
      settings: { modelId: 'mock' },
      history: [HISTORY_SEED.expression, HISTORY_SEED.task],
    });

    await app.openHistorySheet();
    await app.historySheet.expectCount(2);
    await app.historySheet.openEntry(0);
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.promptInput).toHaveValue(PROMPTS.historyOriginal);
    await expect(app.resultText).toHaveText(PROMPTS.historyOptimized);

    await app.openHistorySheet();
    await app.closeHistorySheet();
  });

  test('[REG-55] 移动端任务分析、草稿期间历史与撤销', async ({ app }) => {
    await seedAppState(app.page, {
      settings: { modelId: 'mock', mode: 'task' },
      history: [HISTORY_SEED.expression],
    });
    await app.setPrompt(PROMPTS.task);

    const mobileAnalyze = app.mobileAnalyze;
    await expect(mobileAnalyze).toBeVisible();
    await expect(mobileAnalyze).toBeEnabled();
    await mobileAnalyze.click();

    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisProblem).toHaveCount(4);
    const apply = app.mobileAnalysisApply;
    await expect(apply).toBeVisible();
    await expect(apply).toBeEnabled();
    const overflow = await app.page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(overflow.document).toBeLessThanOrEqual(overflow.viewport + 1);

    await apply.click();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.mobileAnalysisCopy).toBeVisible();
    await expect(app.mobileAnalysisAdopt).toBeVisible();
    const draftOverflow = await app.page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(draftOverflow.document).toBeLessThanOrEqual(draftOverflow.viewport + 1);
    await app.mobileAnalysisUndo.click();
    await expect(app.analysisReview).toBeVisible();

    await app.mobileAnalysisApply.click();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await expect(app.resultRegionTabs).toBeVisible();

    // A pending draft does not block the mobile history sheet or its result.
    await app.openHistorySheet();
    await app.historySheet.expectCount(1);
    await app.historySheet.openEntry(0);
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.resultPane).toBeVisible();
    await expect(app.resultText).toHaveText(PROMPTS.historyOptimized);
    await expect(app.promptInput).toHaveValue(PROMPTS.historyOriginal);
    await expect(app.mobileAnalyze).toBeVisible();
    await expect(app.mobileAnalyze).toBeEnabled();
    await expect(app.mobileOptimize).toBeVisible();
    await expect(app.mobileOptimize).toBeEnabled();
    await expect(app.showAnalysisView).toContainText('待应用');

    // The draft is still there; returning to its tab restores its actions.
    await app.showAnalysisView.click();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.mobileAnalysisAdopt).toBeVisible();
    await app.mobileAnalysisAdopt.click();
    await expect(app.resultPane).toBeVisible();
    await expect(app.resultRegionTabs).toHaveCount(0);
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await expect(app.mobileAnalyze).toBeEnabled();
    await expect(app.mobileOptimize).toBeEnabled();
    await app.expectHistoryCount(2);
  });
});
