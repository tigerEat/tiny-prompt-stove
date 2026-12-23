import { expect, test } from '../../fixtures/test';
import { PROMPTS, UI } from '../../data/test-data';
import { seedAppState } from '../../support/storage';

test.describe('[FLOW] 流式输出', { tag: ['@business', '@p1'] }, () => {
  test('[FLOW-10] 思考过程与结果在请求完成前流式呈现', async ({ app }) => {
    await seedAppState(app.page, { settings: { modelId: 'mock', thinking: true } });
    await app.expectStatus(UI.zh.statusMock);

    await app.optimize(PROMPTS.expression);

    // Reasoning arrives first and drives the loading label.
    await expect(app.streamReasoning).toBeVisible();
    await expect(app.streamReasoningText).toContainText('Mock');
    await expect(app.loadingLabel).toHaveText('思考中…');

    // The answer then streams into the result area.
    await expect(app.streamText).toBeVisible();
    await expect(app.loadingLabel).toHaveText('正在生成…');

    // Once the stream ends the live region is replaced by the finished result.
    await app.expectSuccess();
    await expect(app.streamReasoning).toHaveCount(0);
    await expect(app.streamText).toHaveCount(0);
    await expect(app.resultText).toContainText(PROMPTS.expression);
    await expect(app.reasoning).toBeVisible();
    await app.reasoningToggle.click();
    await expect(app.reasoningText).toContainText('真实调用会返回');
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await app.expectHistoryCount(1);
  });
});
