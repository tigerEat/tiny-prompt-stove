import { expect, test } from '../../fixtures/test';
import type { DeepSeekReply } from '../../support/deepseek-mock';
import { DEEPSEEK, PROMPTS, UI } from '../../data/test-data';
import { seedAppState } from '../../support/storage';

interface ErrorCase {
  id: string;
  title: string;
  reply: DeepSeekReply;
  message: string;
  settingsAction?: boolean;
  details?: string;
}

const CASES: ErrorCase[] = [
  {
    id: 'REG-30',
    title: 'HTTP 401 映射为 Key 无效并可打开设置',
    reply: { status: 401, errorMessage: 'invalid key' },
    message: UI.zh.errorAuth,
    settingsAction: true,
  },
  {
    id: 'REG-31',
    title: 'HTTP 402 映射为余额不足',
    reply: { status: 402, errorMessage: 'insufficient balance' },
    message: UI.zh.errorBalance,
    settingsAction: true,
  },
  {
    id: 'REG-32',
    title: 'HTTP 429 映射为限流',
    reply: { status: 429, errorMessage: 'rate limited' },
    message: UI.zh.errorRate,
  },
  {
    id: 'REG-33',
    title: 'HTTP 500 映射为服务不可用并展示详情',
    reply: { status: 500, errorMessage: DEEPSEEK.errorMessage },
    message: UI.zh.errorServer,
    details: DEEPSEEK.errorMessage,
  },
  {
    id: 'REG-34',
    title: 'HTTP 400 映射为请求参数错误',
    reply: { status: 400, errorMessage: 'bad request' },
    message: UI.zh.errorRequest,
  },
  {
    id: 'REG-35',
    title: '网络中断映射为网络错误',
    reply: { abort: true },
    message: UI.zh.errorNetwork,
  },
  {
    id: 'REG-36',
    title: '空结果映射为空结果错误',
    reply: { text: '', finishReason: 'stop' },
    message: UI.zh.errorEmpty,
  },
  {
    id: 'REG-37',
    title: '安全过滤映射为内容被拦截',
    reply: { text: '', finishReason: 'content_filter' },
    message: UI.zh.errorFiltered,
  },
  {
    id: 'REG-38',
    title: '非法 JSON 映射为服务错误并保留详情',
    reply: { rawBody: 'not-json' },
    message: UI.zh.errorServer,
    details: 'The response was not valid JSON.',
  },
  {
    id: 'REG-39',
    title: '流中错误帧映射为服务错误并保留详情',
    reply: {
      rawBody: 'data: {"error":{"message":"stream broke"}}\n\n',
      contentType: 'text/event-stream',
    },
    message: UI.zh.errorServer,
    details: 'stream broke',
  },
];

test.describe('[REG] 深链错误映射与不写历史', { tag: ['@regression', '@p1'] }, () => {
  test.beforeEach(async ({ app }) => {
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);
  });

  for (const errorCase of CASES) {
    test(`[${errorCase.id}] ${errorCase.title}`, async ({ app, api }) => {
      await api.sequence([errorCase.reply]);

      await app.optimize(PROMPTS.expression);
      await app.expectError();
      await expect(app.errorMessage).toHaveText(errorCase.message);
      await expect(app.retryButton).toBeEnabled();
      await app.expectHistoryCount(0);

      if (errorCase.settingsAction) {
        await expect(app.resultOpenSettings).toBeVisible();
        await app.resultOpenSettings.click();
        await expect(app.page.getByTestId('settings-dialog')).toBeVisible();
        await app.page.getByTestId('settings-cancel').click();
        await expect(app.page.getByTestId('settings-dialog')).toBeHidden();
        await expect(app.resultError).toBeVisible();
      } else {
        await expect(app.resultOpenSettings).toHaveCount(0);
      }

      if (errorCase.details) {
        await app.errorDetailsToggle.click();
        await expect(app.errorDetailsText).toContainText(errorCase.details);
      }
    });
  }
});
