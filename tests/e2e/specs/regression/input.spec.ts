import { expect, test } from '../../fixtures/test';
import { PROMPTS, UI } from '../../data/test-data';
import { seedAppState } from '../../support/storage';

test.describe('[REG] 输入区行为', { tag: ['@regression', '@p1'] }, () => {
  test('[REG-01] 空输入与纯空白不可优化', async ({ app }) => {
    await app.goto();
    await expect(app.optimizeButton).toBeDisabled();

    await app.setPrompt('   ');
    await expect(app.charCount).toHaveText('3 字');
    await expect(app.optimizeButton).toBeDisabled();

    await app.promptInput.press('Control+Enter');
    await app.expectResultEmpty();
    await app.expectHistoryCount(0);
  });

  test('[REG-02] 示例、清空与按码点计数', async ({ app }) => {
    await app.goto();
    await expect(app.inputReset).toHaveText('试试示例');

    await app.inputReset.click();
    const example = await app.promptInput.inputValue();
    expect(example.length).toBeGreaterThan(10);
    await expect(app.charCount).toHaveText(`${Array.from(example).length} 字`);
    await expect(app.inputReset).toHaveText('清空');

    await app.inputReset.click();
    await expect(app.promptInput).toHaveValue('');
    await expect(app.charCount).toHaveText('0 字');
    await expect(app.inputReset).toHaveText('试试示例');

    await app.promptInput.fill(PROMPTS.emoji);
    await expect(app.charCount).toHaveText('1 字');
    await app.promptInput.fill(PROMPTS.counted);
    await expect(app.charCount).toHaveText(`${Array.from(PROMPTS.counted).length} 字`);
  });

  test('[REG-03] Ctrl+Enter 触发优化', async ({ app }) => {
    await seedAppState(app.page, { settings: { modelId: 'mock' } });
    await app.expectStatus(UI.zh.statusMock);
    await expect(app.emptyHint).toHaveText(UI.zh.emptyHint);

    await app.setPrompt(PROMPTS.expression);
    await expect(app.emptyHint).toHaveCount(0);
    await app.promptInput.press('Control+Enter');
    await app.expectSuccess();
    await expect(app.resultText).toContainText(PROMPTS.expression);
    await app.expectHistoryCount(1);
  });

  test('[REG-04] 输入变更提示与再次优化', async ({ app }) => {
    await seedAppState(app.page, { settings: { modelId: 'mock' } });
    await app.expectStatus(UI.zh.statusMock);

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.resultMeta).not.toContainText(UI.zh.inputChanged);

    const nextPrompt = `${PROMPTS.expression} 请保留原有语气。`;
    await app.setPrompt(nextPrompt);
    await expect(app.resultMeta).toHaveText(UI.zh.inputChanged);
    await expect(app.resultText).toContainText(PROMPTS.expression);

    await app.optimizeButton.click();
    await app.expectSuccess();
    await expect(app.resultText).toContainText(nextPrompt);
    await expect(app.resultMeta).not.toContainText(UI.zh.inputChanged);
    await app.expectHistoryCount(2);
  });
});
