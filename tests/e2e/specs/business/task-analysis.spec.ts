import { expect, test } from '../../fixtures/test';
import { DEEPSEEK, UI } from '../../data/test-data';
import type { AppPage } from '../../pages/app.page';
import { seedAppState } from '../../support/storage';

const ORIGINAL = 'E2E：请为团队周会准备三分钟进度汇报。';
const REVISED = 'E2E：请为团队周会准备三分钟进度汇报。使用 Markdown 列表输出。';

const ANALYSIS = {
  problems: [
    {
      severity: 'minor',
      problem: '未说明数据缺失时如何处理。',
      impact: '遇到缺失数据时可能编造内容。',
      suggestion: '数据缺失时显式标注，不要编造。',
    },
    {
      severity: 'critical',
      problem: '没有说明汇报的受众和目的。',
      impact: '内容重点可能与听众关心的问题不一致。',
      suggestion: '补充受众与汇报目的。',
    },
    {
      severity: 'important',
      problem: '未规定输出格式。',
      impact: '输出形态不可控，难以直接使用。',
      suggestion: '补充输出格式与篇幅要求。',
    },
    {
      severity: 'important',
      problem: '没有明确时间范围的起止点。',
      impact: '本周与下周的口径可能产生歧义。',
      suggestion: '写明起止日期或“本周一至周五”的时间范围。',
    },
  ],
};

async function seedTaskDeepSeek(app: AppPage): Promise<void> {
  await seedAppState(app.page, {
    settings: {
      modelId: 'deepseek-flash',
      apiKey: DEEPSEEK.apiKey,
      thinking: false,
      mode: 'task',
    },
  });
  await app.expectStatus(UI.zh.statusReady);
}

test.describe('[ANLS] 任务优化 · 问题分析与选择性改稿', { tag: ['@business', '@p0'] }, () => {
  test('[FLOW-15] 入口只在任务优化模式出现', async ({ app }) => {
    await seedTaskDeepSeek(app);
    const analyze = app.analyzeButton;
    await expect(analyze).toBeVisible();

    await app.modeExpression.click();
    await expect(analyze).toHaveCount(0);

    await app.modeTask.click();
    await expect(analyze).toBeVisible();
    await expect(analyze).toBeDisabled();

    await app.setPrompt(ORIGINAL);
    await expect(analyze).toBeEnabled();
  });

  test('[FLOW-16] 分析、编辑建议、选择性应用、diff 与撤销重选', async ({ app, api }) => {
    await seedTaskDeepSeek(app);
    await api.sequence([
      { text: JSON.stringify(ANALYSIS), delayMs: 1200 },
      { text: REVISED, delayMs: 800 },
    ]);
    await app.setPrompt(ORIGINAL);

    const analyze = app.analyzeButton;
    await analyze.click();
    await expect(app.analysisLoading).toBeVisible();
    await expect(app.analysisReview).toBeVisible();

    const cards = app.analysisProblem;
    await expect(cards).toHaveCount(4);
    await expect(cards.nth(0)).toHaveAttribute('data-severity', 'critical');
    await expect(cards.nth(1)).toHaveAttribute('data-severity', 'important');
    await expect(cards.nth(2)).toHaveAttribute('data-severity', 'important');
    await expect(cards.nth(3)).toHaveAttribute('data-severity', 'minor');
    await expect(cards.nth(0)).toContainText('没有说明汇报的受众和目的');
    await expect(app.analysisMeta).toContainText('4 条问题');

    await api.waitForCalls(1);
    const analysisCall = api.calls[0].body as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(analysisCall.messages.map((message) => message.role)).toEqual(['system', 'user']);
    expect(analysisCall.messages[0].content).toContain('提示词问题分析助手');
    expect(analysisCall.messages[0].content).toContain('"severity": "critical"');
    expect(analysisCall.messages[1].content).toContain('系统性问题分析');
    expect(analysisCall.messages[1].content).toContain('动态分析');
    expect(analysisCall.messages[1].content).toContain('<task_data>');
    expect(analysisCall.messages[1].content).toContain(ORIGINAL);
    expect(analysisCall.messages[1].content).not.toContain(DEEPSEEK.apiKey);

    // Input is locked during the analysis flow.
    await expect(app.promptInput).toHaveAttribute('readonly');
    await expect(analyze).toBeDisabled();

    const suggestions = app.analysisSuggestionInput;
    await expect(suggestions).toHaveCount(4);
    await suggestions.nth(0).fill('补充受众、汇报目的与决策事项。');
    await expect(cards.nth(0).getByTestId('analysis-edited')).toBeVisible();
    await expect(app.analysisDone).toBeVisible();
    await app.analysisDone.click();

    // Select exactly two of the four suggestions.
    await app.analysisCheckbox(2).uncheck();
    await app.analysisCheckbox(3).uncheck();
    await expect(app.analysisSelectionSummary).toContainText('已选 2 / 4');
    await expect(app.analysisSelectionSummary).toContainText('1 条已调整');
    const apply = app.analysisApply;
    await expect(apply).toHaveText('应用所选（2）');

    await apply.click();
    await expect(app.analysisRevisionLoading).toBeVisible();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.analysisDraftText).toContainText(REVISED);
    await expect(app.analysisDiffInsert.first()).toContainText('使用 Markdown 列表输出。');
    await expect(app.analysisTitle).toHaveText('修改稿');

    await api.waitForCalls(2);
    const revisionCall = api.calls[1].body as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(revisionCall.messages[0].content).toContain('提示词修订助手');
    expect(revisionCall.messages[0].content).toContain('理解用户提出的特定改进方向');
    expect(revisionCall.messages[0].content).not.toContain('[待确认]');
    expect(revisionCall.messages[1].content).toContain('selected_suggestions');
    expect(revisionCall.messages[1].content).toContain('补充受众、汇报目的与决策事项。');
    expect(revisionCall.messages[1].content).toContain('没有说明汇报的受众和目的');
    expect(revisionCall.messages[1].content).toContain('补充输出格式与篇幅要求。');
    expect(revisionCall.messages[1].content).toContain(ORIGINAL);
    expect(revisionCall.messages[1].content).not.toContain('没有明确时间范围的起止点');
    expect(revisionCall.messages[1].content).not.toContain('未说明数据缺失时如何处理');

    // Undo keeps selection and edits; nothing was written to history.
    await app.analysisUndo.click();
    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisCheckbox(0)).toBeChecked();
    await expect(app.analysisCheckbox(1)).toBeChecked();
    await expect(app.analysisCheckbox(2)).not.toBeChecked();
    await expect(suggestions.nth(0)).toHaveValue('补充受众、汇报目的与决策事项。');
    await expect(app.analysisSelectionSummary).toContainText('已选 2 / 4');
    await app.historyRail.expectCount(0);

    // Restore the model's original suggestion.
    await cards.nth(0).getByTestId('analysis-restore').click();
    await expect(suggestions.nth(0)).toHaveValue('补充受众与汇报目的。');
    await expect(cards.nth(0).getByTestId('analysis-edited')).toHaveCount(0);

    await app.analysisClose.click();
    await expect(app.resultPane).toBeVisible();
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await app.historyRail.expectCount(0);
  });

  test('[FLOW-17] 非法分析 JSON 显示错误，重试成功后渲染卡片', async ({ app, api }) => {
    await seedTaskDeepSeek(app);
    await api.success({ text: '{"problems":[{"severity":"urgent"}]}' });
    await app.setPrompt(ORIGINAL);
    await app.analyzeButton.click();

    await expect(app.analysisError).toBeVisible();
    await expect(app.analysisErrorMessage).toHaveText(UI.zh.errorInvalid);
    await expect(app.analysisProblem).toHaveCount(0);
    await app.historyRail.expectCount(0);

    await api.success({ text: JSON.stringify(ANALYSIS) });
    await app.analysisRetry.click();
    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisProblem).toHaveCount(4);
  });

  test('[FLOW-18] 应用请求中途取消会回到建议列表并保留编辑', async ({ app, api }) => {
    await seedTaskDeepSeek(app);
    await api.sequence([
      { text: JSON.stringify(ANALYSIS) },
      { text: REVISED, delayMs: 1500 },
    ]);
    await app.setPrompt(ORIGINAL);
    await app.analyzeButton.click();
    await expect(app.analysisReview).toBeVisible();
    await app.analysisSuggestionInput.nth(1).fill('调整后的建议');
    await app.analysisApply.click();
    await expect(app.analysisRevisionLoading).toBeVisible();
    await app.analysisRevisionStop.click();

    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisSuggestionInput.nth(1)).toHaveValue('调整后的建议');
    await expect(app.analysisDraft).toHaveCount(0);
    await app.historyRail.expectCount(0);
  });
});
