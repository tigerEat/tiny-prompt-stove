import { expect, test } from '../../fixtures/test';
import { HISTORY_SEED, PROMPTS, UI } from '../../data/test-data';
import { readHistoryEntries, seedAppState } from '../../support/storage';

test.describe('[FLOW] 历史记录闭环', { tag: ['@business', '@p1'] }, () => {
  test('[FLOW-05] 历史回放、单条删除与清空确认', async ({ app }) => {
    await seedAppState(app.page, {
      history: [HISTORY_SEED.expression, HISTORY_SEED.task],
    });

    await app.historyRail.expectCount(2);
    await expect(app.historyRail.count).toHaveText('2 条');
    await expect(app.historyRail.items.first()).toContainText(PROMPTS.historyOriginal);
    await expect(app.historyRail.items.nth(1)).toContainText(PROMPTS.task);

    await app.historyRail.openEntry(0);
    await expect(app.promptInput).toHaveValue(PROMPTS.historyOriginal);
    await expect(app.resultText).toHaveText(PROMPTS.historyOptimized);
    await expect(app.resultMeta).toContainText(UI.zh.fromHistory);
    await expect(app.resultMeta).toContainText(UI.zh.promptVersionUnknown);
    await expect(app.resultModeChip).toHaveText('表达优化');
    await app.historyRail.expectActive(0);

    await app.historyRail.openEntry(1);
    await expect(app.resultModeChip).toHaveText('任务优化');
    await expect(app.reasoning).toBeVisible();

    await app.historyRail.deleteEntry(1);
    await app.historyRail.expectCount(1);
    await expect(app.historyRail.items.first()).not.toContainText(PROMPTS.task);

    await app.historyRail.clearAll();
    await expect(app.confirmDialog).toBeVisible();
    await expect(app.confirmDialog.getByTestId('confirm-title')).toHaveText(UI.zh.clearConfirmTitle);
    await app.cancelConfirm();
    await app.historyRail.expectCount(1);

    await app.historyRail.clearAll();
    await app.acceptConfirm();
    await app.historyRail.expectEmpty();
  });

  test('[FLOW-06] 成功结果落库字段完整，复制拿到校样原文', async ({ app, page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await seedAppState(app.page, { settings: { modelId: 'mock' } });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await expect(app.resultMeta).toContainText(UI.zh.promptVersion);
    await expect(app.historyRail.promptVersion()).toHaveText('v1.0.0');
    await expect(app.historyRail.analysisBadge()).toHaveCount(0);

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
    await app.historyRail.expectCount(1);
    await expect(app.historyRail.promptVersion()).toHaveText('v?');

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
    await app.historyRail.expectCount(1);
    await expect(app.historyRail.items.first()).toContainText(PROMPTS.historyOriginal);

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
    await app.historyRail.expectCount(2);
    await expect(app.historyRail.analysisBadge(0)).toHaveCount(0);
    await expect(app.historyRail.analysisBadge(1)).toHaveText('分析');
    const upgraded = await readHistoryEntries(app.page);
    expect(upgraded.find((row) => row.id === HISTORY_SEED.expression.id)?.fromAnalysis).toBe(false);
    expect(upgraded.find((row) => row.id === 'e2e-history-revision')?.fromAnalysis).toBe(true);
  });
});
