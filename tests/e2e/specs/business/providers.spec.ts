import { expect, test } from '../../fixtures/test';
import { ANTHROPIC, KIMI, OPENAI, PROMPTS, QWEN, UI } from '../../data/test-data';
import { ProviderMock } from '../../support/provider-mock';

test.describe('[FLOW] 多模型接入', { tag: ['@business', '@p1'] }, () => {
  test('[FLOW-11] OpenAI 配置、请求契约与刷新持久化', async ({ app, page }) => {
    const openai = new ProviderMock(page, 'openai');
    await openai.success({ text: OPENAI.resultText });

    await app.goto();
    let settings = await app.openSettings();
    await settings.chooseModel('openai');
    await expect(settings.apiEndpoint).toBeVisible();
    await expect(settings.apiEndpoint).toHaveText(OPENAI.endpoint);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(OPENAI.defaultModel);
    await expect(settings.root.getByTestId('settings-thinking')).toBeDisabled();
    await settings.fillModelName(OPENAI.model);
    await settings.fillKey(OPENAI.apiKey);
    await settings.setRemember(true);
    await settings.save();
    await app.expectStatus(UI.zh.statusReady);

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.resultText).toContainText(OPENAI.resultText);
    await expect(app.resultMeta).toContainText(`OpenAI · ${OPENAI.model}`);
    await app.openHistorySheet();
    await expect(app.historySheet.items.first()).toContainText(`OpenAI · ${OPENAI.model}`);
    await app.closeHistorySheet();

    await openai.waitForCalls(1);
    const call = openai.calls[0];
    expect(call.url).toBe(OPENAI.endpoint);
    expect(call.headers.authorization).toBe(`Bearer ${OPENAI.apiKey}`);
    expect(call.body.model).toBe(OPENAI.model);
    expect(call.body.stream).toBe(true);
    expect(call.body.messages).toHaveLength(2);
    expect(call.body.messages[0].role).toBe('system');
    expect(call.body.messages[0].content).toContain('提示词精简优化助手');
    expect(call.body.messages[1].role).toBe('user');
    expect(call.body.messages[1].content).toContain('<task_data>');
    expect(call.body.messages[1].content).toContain(PROMPTS.expression);
    expect(call.body.messages[1].content).not.toContain(OPENAI.apiKey);

    await page.reload();
    await app.expectStatus(UI.zh.statusReady);
    settings = await app.openSettings();
    await expect(settings.root.getByTestId('settings-api-key')).toHaveValue(OPENAI.apiKey);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(OPENAI.model);
    await expect(settings.root.getByTestId('settings-remember')).toBeChecked();
    await settings.cancel();
  });

  test('[FLOW-12] Anthropic 配置、思考流与请求契约', async ({ app, page }) => {
    const anthropic = new ProviderMock(page, 'anthropic');
    await anthropic.success({ text: ANTHROPIC.resultText, reasoning: ANTHROPIC.reasoning });

    await app.goto();
    let settings = await app.openSettings();
    await settings.chooseModel('anthropic');
    await expect(settings.apiEndpoint).toBeVisible();
    await expect(settings.apiEndpoint).toHaveText(ANTHROPIC.endpoint);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(ANTHROPIC.defaultModel);
    await settings.fillModelName(ANTHROPIC.model);
    await settings.fillKey(ANTHROPIC.apiKey);
    await settings.setRemember(true);
    await settings.setThinking(true);
    await settings.save();
    await app.expectStatus(UI.zh.statusReady);

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.resultText).toContainText(ANTHROPIC.resultText);
    await expect(app.reasoning).toBeVisible();
    await expect(app.reasoning).toContainText(ANTHROPIC.reasoning);
    await app.openHistorySheet();
    await expect(app.historySheet.items.first()).toContainText('思考');
    await app.closeHistorySheet();

    await anthropic.waitForCalls(1);
    const call = anthropic.calls[0];
    expect(call.url).toBe(ANTHROPIC.endpoint);
    expect(call.headers['x-api-key']).toBe(ANTHROPIC.apiKey);
    expect(call.headers['anthropic-version']).toBe('2023-06-01');
    expect(call.headers['anthropic-dangerous-direct-browser-access']).toBe('true');
    expect(call.body.model).toBe(ANTHROPIC.model);
    expect(call.body.stream).toBe(true);
    expect(call.body.system).toContain('提示词精简优化助手');
    expect(call.body.messages).toHaveLength(1);
    expect(call.body.messages[0].role).toBe('user');
    expect(call.body.messages[0].content).toContain(PROMPTS.expression);
    expect(call.body.thinking).toEqual({ type: 'enabled', budget_tokens: 4096 });
    expect(call.body.max_tokens).toBeGreaterThan(call.body.thinking.budget_tokens);

    await page.reload();
    await app.expectStatus(UI.zh.statusReady);
    settings = await app.openSettings();
    await expect(settings.root.getByTestId('settings-api-key')).toHaveValue(ANTHROPIC.apiKey);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(ANTHROPIC.model);
    await expect(settings.root.getByTestId('settings-thinking')).toBeChecked();
    await settings.cancel();
  });

  test('[FLOW-13] Qwen 配置、思考开关与请求契约', async ({ app, page }) => {
    const qwen = new ProviderMock(page, 'qwen');
    await qwen.success({ text: QWEN.resultText, reasoning: QWEN.reasoning });

    await app.goto();
    let settings = await app.openSettings();
    await settings.chooseModel('qwen');
    await expect(settings.apiEndpoint).toBeVisible();
    await expect(settings.apiEndpoint).toHaveText(QWEN.endpoint);
    const endpointLayout = await settings.apiEndpoint.evaluate((el) => ({
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    }));
    expect(endpointLayout.scrollWidth).toBeLessThanOrEqual(endpointLayout.clientWidth);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(QWEN.defaultModel);
    await expect(settings.root.getByTestId('settings-thinking')).toBeEnabled();
    await settings.fillModelName(QWEN.model);
    await settings.fillKey(QWEN.apiKey);
    await settings.setRemember(true);
    await settings.setThinking(true);
    await settings.save();
    await app.expectStatus('Qwen');
    await app.expectStatus(UI.zh.statusReady);

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.resultText).toContainText(QWEN.resultText);
    await expect(app.reasoning).toBeVisible();
    await expect(app.resultMeta).toContainText(`Qwen · ${QWEN.model}`);
    await app.openHistorySheet();
    await expect(app.historySheet.items.first()).toContainText(`Qwen · ${QWEN.model}`);
    await app.closeHistorySheet();

    await qwen.waitForCalls(1);
    const call = qwen.calls[0];
    expect(call.url).toBe(QWEN.endpoint);
    expect(call.headers.authorization).toBe(`Bearer ${QWEN.apiKey}`);
    expect(call.body.model).toBe(QWEN.model);
    expect(call.body.stream).toBe(true);
    expect(call.body.enable_thinking).toBe(true);
    expect(call.body.messages).toHaveLength(2);
    expect(call.body.messages[0].role).toBe('system');
    expect(call.body.messages[0].content).toContain('提示词精简优化助手');
    expect(call.body.messages[1].role).toBe('user');
    expect(call.body.messages[1].content).toContain('<task_data>');
    expect(call.body.messages[1].content).toContain(PROMPTS.expression);
    expect(call.body.messages[1].content).not.toContain(QWEN.apiKey);

    await page.reload();
    await app.expectStatus(UI.zh.statusReady);
    settings = await app.openSettings();
    await expect(settings.root.getByTestId('settings-api-key')).toHaveValue(QWEN.apiKey);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(QWEN.model);
    await expect(settings.root.getByTestId('settings-remember')).toBeChecked();
    await expect(settings.root.getByTestId('settings-thinking')).toBeChecked();
    await settings.cancel();
  });

  test('[FLOW-14] Kimi 配置、思考流与请求契约', async ({ app, page }) => {
    const kimi = new ProviderMock(page, 'kimi');
    await kimi.success({ text: KIMI.resultText, reasoning: KIMI.reasoning });

    await app.goto();
    let settings = await app.openSettings();
    await settings.chooseModel('kimi');
    await expect(settings.apiEndpoint).toBeVisible();
    await expect(settings.apiEndpoint).toHaveText(KIMI.endpoint);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(KIMI.defaultModel);
    await expect(settings.root.getByTestId('settings-thinking')).toBeEnabled();
    await settings.fillModelName(KIMI.model);
    await settings.fillKey(KIMI.apiKey);
    await settings.setRemember(true);
    await settings.setThinking(true);
    await settings.save();
    await app.expectStatus('Kimi');
    await app.expectStatus(UI.zh.statusReady);

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.resultText).toContainText(KIMI.resultText);
    await expect(app.reasoning).toBeVisible();
    await expect(app.resultMeta).toContainText(`Kimi · ${KIMI.model}`);
    await app.openHistorySheet();
    await expect(app.historySheet.items.first()).toContainText(`Kimi · ${KIMI.model}`);
    await app.closeHistorySheet();

    await kimi.waitForCalls(1);
    const call = kimi.calls[0];
    expect(call.url).toBe(KIMI.endpoint);
    expect(call.headers.authorization).toBe(`Bearer ${KIMI.apiKey}`);
    expect(call.body.model).toBe(KIMI.model);
    expect(call.body.stream).toBe(true);
    expect(call.body.thinking).toEqual({ type: 'enabled' });
    expect(call.body.messages).toHaveLength(2);
    expect(call.body.messages[0].role).toBe('system');
    expect(call.body.messages[0].content).toContain('提示词精简优化助手');
    expect(call.body.messages[1].role).toBe('user');
    expect(call.body.messages[1].content).toContain('<task_data>');
    expect(call.body.messages[1].content).toContain(PROMPTS.expression);
    expect(call.body.messages[1].content).not.toContain(KIMI.apiKey);

    await page.reload();
    await app.expectStatus(UI.zh.statusReady);
    settings = await app.openSettings();
    await expect(settings.root.getByTestId('settings-api-key')).toHaveValue(KIMI.apiKey);
    await expect(settings.root.getByTestId('settings-model-name')).toHaveValue(KIMI.model);
    await expect(settings.root.getByTestId('settings-remember')).toBeChecked();
    await expect(settings.root.getByTestId('settings-thinking')).toBeChecked();
    await settings.cancel();
  });
});
