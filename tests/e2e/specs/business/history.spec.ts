import { expect, test } from '../../fixtures/test';
import { HISTORY_SEED, PROMPTS, UI } from '../../data/test-data';
import { readHistoryEntries, seedAppState } from '../../support/storage';

test.describe('[FLOW] 历史记录闭环', { tag: ['@business', '@p1'] }, () => {
  test('[FLOW-05] 历史抽屉回放、单条删除与清空确认', async ({ app, page }) => {
    await seedAppState(app.page, {
      history: [HISTORY_SEED.expression, HISTORY_SEED.task],
    });

    await expect(app.historyToggle).toBeVisible();
    await expect(app.historyToggleCount).toHaveText('2');
    await app.openHistorySheet();
    await app.historySheet.expectCount(2);
    await expect(app.historySheet.count).toHaveText('2 条');
    await expect(app.historySheet.items.first()).toContainText(PROMPTS.historyOriginal);
    await expect(app.historySheet.items.nth(1)).toContainText(PROMPTS.task);

    // Esc closes the drawer without touching the workspace.
    await page.keyboard.press('Escape');
    await expect(app.historyDialogRoot).toBeHidden();
    await app.openHistorySheet();

    await app.historySheet.openEntry(0);
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.promptInput).toHaveValue(PROMPTS.historyOriginal);
    await expect(app.resultText).toHaveText(PROMPTS.historyOptimized);
    await expect(app.resultMeta).toContainText(UI.zh.fromHistory);
    await expect(app.resultMeta).toContainText(UI.zh.promptVersionUnknown);
    await expect(app.resultModeChip).toHaveText('表达优化');

    // Reopening the drawer marks the record currently shown in the workspace.
    await app.openHistorySheet();
    await app.historySheet.expectActive(0);
    await app.historySheet.openEntry(1);
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.resultModeChip).toHaveText('任务优化');
    await expect(app.reasoning).toBeVisible();

    await app.openHistorySheet();
    await app.historySheet.deleteEntry(1);
    await app.historySheet.expectCount(1);
    await expect(app.historySheet.items.first()).not.toContainText(PROMPTS.task);
    await expect(app.historyToggleCount).toHaveText('1');

    await app.historySheet.clearAll();
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.confirmDialog).toBeVisible();
    await expect(app.confirmDialog.getByTestId('confirm-title')).toHaveText(UI.zh.clearConfirmTitle);
    await app.cancelConfirm();

    await app.openHistorySheet();
    await app.historySheet.expectCount(1);
    await app.historySheet.clearAll();
    await app.acceptConfirm();
    await expect(app.historyToggleCount).toHaveCount(0);

    await app.openHistorySheet();
    await app.historySheet.expectEmpty();
    await app.closeHistorySheet();
  });

  test('[FLOW-06] 成功结果落库字段完整，复制拿到校样原文', async ({ app, page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await seedAppState(app.page, { settings: { modelId: 'mock' } });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await expect(app.resultMeta).toContainText(UI.zh.promptVersion);
    await app.openHistorySheet();
    await expect(app.historySheet.promptVersion()).toHaveText('v1.0.0');
    await expect(app.historySheet.analysisBadge()).toHaveCount(0);
    await app.closeHistorySheet();

    const rows = await readHistoryEntries(page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      modelId: 'mock',
      mode: 'expression',
      promptId: 'expression',
      promptVersion: '1.0.0',
      fromAnalysis: false,
      original: PROMPTS.expression,
    });
    expect(rows[0].optimized).toContain(PROMPTS.expression);
    expect(rows[0].id).toBeTruthy();
    expect(rows[0].createdAt).toBeGreaterThan(0);

    await app.copyButton.click();
    await expect(app.copyButton).toHaveText(/已复制/);
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    // Windows clipboard normalizes line endings to CRLF; compare content, not encoding.
    expect(clipboard.replace(/\r\n/g, '\n')).toBe((rows[0].optimized ?? '').replace(/\r\n/g, '\n'));
  });

  test('[FLOW-07] v2 历史升级后保留，刷新后历史与设置仍在', async ({ app, page }) => {
    await seedAppState(app.page, {
      legacyV2: true,
      settings: { modelId: 'mock', thinking: true },
      history: [HISTORY_SEED.expression],
    });
    await app.expectStatus(UI.zh.statusMock);
    await app.openHistorySheet();
    await app.historySheet.expectCount(1);
    await expect(app.historySheet.promptVersion()).toHaveText('v?');
    await app.closeHistorySheet();

    const migrated = await readHistoryEntries(page);
    expect(migrated).toHaveLength(1);
    expect(migrated[0]).toMatchObject({
      id: HISTORY_SEED.expression.id,
      mode: 'expression',
      promptId: 'expression',
      fromAnalysis: false,
      original: PROMPTS.historyOriginal,
      optimized: PROMPTS.historyOptimized,
    });
    expect(migrated[0].promptVersion).toBeUndefined();

    await page.reload();
    await app.expectStatus(UI.zh.statusMock);
    await expect(app.historyToggleCount).toHaveText('1');
    await app.openHistorySheet();
    await app.historySheet.expectCount(1);
    await expect(app.historySheet.items.first()).toContainText(PROMPTS.historyOriginal);
    await app.closeHistorySheet();

    const settings = await app.openSettings();
    await expect(settings.root.getByTestId('settings-thinking')).toBeChecked();
    await settings.cancel();

    // v3 -> v4: only rows produced by the analysis revision flow are marked.
    await seedAppState(app.page, {
      legacyV3: true,
      settings: { modelId: 'mock', thinking: true },
      history: [
        { ...HISTORY_SEED.expression, promptId: 'expression', promptVersion: '1.0.0' },
        {
          ...HISTORY_SEED.task,
          id: 'e2e-history-revision',
          promptId: 'task-revision',
          promptVersion: '1.0.0',
        },
      ],
    });
    await app.expectStatus(UI.zh.statusMock);
    await app.openHistorySheet();
    await app.historySheet.expectCount(2);
    await expect(app.historySheet.analysisBadge(0)).toHaveCount(0);
    await expect(app.historySheet.analysisBadge(1)).toHaveText('分析');
    await app.closeHistorySheet();
    const upgraded = await readHistoryEntries(app.page);
    expect(upgraded.find((row) => row.id === HISTORY_SEED.expression.id)?.fromAnalysis).toBe(false);
    expect(upgraded.find((row) => row.id === 'e2e-history-revision')?.fromAnalysis).toBe(true);

    // v4 -> v5: the released task-revision 1.1.0 lineage is renumbered to 1.0.0.
    await seedAppState(app.page, {
      legacyV4: true,
      settings: { modelId: 'mock', thinking: true },
      history: [
        {
          ...HISTORY_SEED.expression,
          promptId: 'expression',
          promptVersion: '1.0.0',
          fromAnalysis: false,
        },
        {
          ...HISTORY_SEED.task,
          id: 'e2e-history-revision-1-1-0',
          promptId: 'task-revision',
          promptVersion: '1.1.0',
          fromAnalysis: true,
        },
        {
          ...HISTORY_SEED.task,
          id: 'e2e-history-revision-1-0-0',
          promptId: 'task-revision',
          promptVersion: '1.0.0',
          fromAnalysis: true,
        },
        {
          ...HISTORY_SEED.expression,
          id: 'e2e-history-unversioned',
          promptId: 'expression',
          fromAnalysis: false,
        },
      ],
    });
    await app.expectStatus(UI.zh.statusMock);
    await app.openHistorySheet();
    await app.historySheet.expectCount(4);
    await app.closeHistorySheet();
    const renumbered = await readHistoryEntries(app.page);
    expect(renumbered.find((row) => row.id === 'e2e-history-revision-1-1-0')?.promptVersion).toBe('1.0.0');
    expect(renumbered.find((row) => row.id === 'e2e-history-revision-1-0-0')?.promptVersion).toBe('1.0.0');
    expect(renumbered.find((row) => row.id === HISTORY_SEED.expression.id)?.promptVersion).toBe('1.0.0');
    expect(renumbered.find((row) => row.id === 'e2e-history-unversioned')?.promptVersion).toBeUndefined();
  });
});
