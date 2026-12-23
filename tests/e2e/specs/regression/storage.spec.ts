import { expect, test } from '../../fixtures/test';
import { PROMPTS, UI } from '../../data/test-data';

test.describe('[REG] 存储降级', { tag: ['@regression', '@p2'] }, () => {
  test('[REG-60] IndexedDB 不可用时提示并继续内存模式', async ({ app, page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('E2E: IndexedDB disabled', 'InvalidStateError');
      };
    });

    await app.goto();
    await expect(app.storageBanner).toBeVisible();
    await expect(app.storageBanner).toContainText(UI.zh.storageWarning);

    const settings = await app.openSettings();
    await settings.chooseModel('mock');
    await settings.save();

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.saveStatus).toHaveAttribute('data-status', 'failed');
    await expect(app.saveStatus).toContainText(UI.zh.saveFailed);
    await app.expectHistoryCount(1);

    await page.reload();
    await expect(app.storageBanner).toBeVisible();
    await app.expectHistoryCount(0);
  });
});
