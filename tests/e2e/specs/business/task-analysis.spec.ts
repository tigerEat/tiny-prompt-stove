import { expect, test } from '../../fixtures/test';
import { ANTHROPIC, DEEPSEEK, UI } from '../../data/test-data';
import type { AppPage } from '../../pages/app.page';
import { ProviderMock } from '../../support/provider-mock';
import { readHistoryEntries, seedAppState } from '../../support/storage';

const ORIGINAL = 'E2E：请为团队周会准备三分钟进度汇报。';
const REVISED = 'E2E：请为团队周会准备三分钟进度汇报。使用 Markdown 列表输出。';
const HISTORY_OLD = 'E2E：历史里的旧原稿。';
const HISTORY_OLD_RESULT = 'E2E：历史里的旧优化稿。';
const OPTIMIZED_DURING_DRAFT = 'E2E：修改稿待确认期间的优化结果。';

function readRevisionPayload(content: string): {
  original_prompt: string;
  selected_suggestions: string[];
} {
  const match = content.match(/<task_data>\n([\s\S]*)\n<\/task_data>/);
  expect(match).not.toBeNull();
  return JSON.parse(match?.[1] ?? '') as {
    original_prompt: string;
    selected_suggestions: string[];
  };
}

const ANALYSIS = {
  problems: [
    {
      problem: '没有说明汇报的受众和目的。',
      suggestion: '补充受众与汇报目的。',
    },
    {
      problem: '未规定输出格式。',
      suggestion: '补充输出格式与篇幅要求。',
    },
    {
      problem: '没有明确时间范围的起止点。',
      suggestion: '写明起止日期或“本周一至周五”的时间范围。',
    },
    {
      problem: '未说明数据缺失时如何处理。',
      suggestion: '数据缺失时显式标注，不要编造。',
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
    await expect(cards.nth(0)).not.toHaveAttribute('data-severity', /.*/);
    await expect(cards.nth(0)).toContainText('没有说明汇报的受众和目的');
    await expect(cards.nth(0)).not.toContainText('影响');
    await expect(cards.nth(1)).toContainText('未规定输出格式');
    await expect(cards.nth(2)).toContainText('没有明确时间范围的起止点');
    await expect(cards.nth(3)).toContainText('未说明数据缺失时如何处理');
    await expect(app.analysisMeta).toContainText('4 条问题');

    await api.waitForCalls(1);
    const analysisCall = api.calls[0].body as {
      messages: Array<{ role: string; content: string }>;
      stream: boolean;
    };
    expect(analysisCall.stream).toBe(false);
    expect(analysisCall.messages.map((message) => message.role)).toEqual(['system', 'user']);
    expect(analysisCall.messages[0].content).toContain('提示词问题分析助手');
    expect(analysisCall.messages[0].content).toContain('版本: 1.0.0');
    expect(analysisCall.messages[0].content).toContain('"problem"');
    expect(analysisCall.messages[0].content).toContain('"suggestion"');
    expect(analysisCall.messages[0].content).not.toContain('severity');
    expect(analysisCall.messages[0].content).not.toContain('impact');
    expect(analysisCall.messages[0].content).not.toContain('严重程度');
    expect(analysisCall.messages[1].content).toContain('系统性问题分析');
    expect(analysisCall.messages[1].content).toContain('任务边界');
    expect(analysisCall.messages[1].content).toContain('<task_data>');
    expect(analysisCall.messages[1].content).toContain(ORIGINAL);
    expect(analysisCall.messages[1].content).not.toContain(DEEPSEEK.apiKey);

    // Reviewing an analysis never locks editing, modes, optimize or history.
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await expect(app.modeExpression).toBeEnabled();
    await expect(app.modeTask).toBeEnabled();
    await expect(app.inputReset).toBeEnabled();
    await expect(analyze).toBeEnabled();
    await expect(app.optimizeButton).toBeEnabled();
    await app.expectHistoryCount(0);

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
      stream: boolean;
    };
    expect(revisionCall.stream).toBe(false);
    expect(revisionCall.messages[0].content).toContain('提示词修订助手');
    expect(revisionCall.messages[0].content).toContain('理解用户提出的特定改进方向');
    expect(revisionCall.messages[0].content).toContain('版本: 1.0.0');
    expect(revisionCall.messages[0].content).toContain('每项是一条建议文本');
    expect(revisionCall.messages[0].content).not.toContain('severity');
    expect(revisionCall.messages[0].content).not.toContain('problem');
    expect(revisionCall.messages[0].content).not.toContain('impact');
    expect(revisionCall.messages[0].content).not.toContain('[待确认]');
    const revisionUser = revisionCall.messages[1].content;
    const revisionPayload = readRevisionPayload(revisionUser);
    expect(revisionPayload).toEqual({
      original_prompt: ORIGINAL,
      selected_suggestions: [
        '补充受众、汇报目的与决策事项。',
        '补充输出格式与篇幅要求。',
      ],
    });
    expect(revisionUser).not.toContain('没有说明汇报的受众和目的');
    expect(revisionUser).not.toContain('内容重点可能与听众关心的问题不一致');
    expect(revisionUser).not.toContain('severity');
    expect(revisionUser).not.toContain('"problem"');
    expect(revisionUser).not.toContain('"impact"');
    expect(revisionUser).not.toContain('没有明确时间范围的起止点');
    expect(revisionUser).not.toContain('未说明数据缺失时如何处理');

    // Undo keeps selection and edits; nothing was written to history.
    await app.analysisUndo.click();
    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisCheckbox(0)).toBeChecked();
    await expect(app.analysisCheckbox(1)).toBeChecked();
    await expect(app.analysisCheckbox(2)).not.toBeChecked();
    await expect(suggestions.nth(0)).toHaveValue('补充受众、汇报目的与决策事项。');
    await expect(app.analysisSelectionSummary).toContainText('已选 2 / 4');
    await app.expectHistoryCount(0);

    // Restore the model's original suggestion.
    await cards.nth(0).getByTestId('analysis-restore').click();
    await expect(suggestions.nth(0)).toHaveValue('补充受众与汇报目的。');
    await expect(cards.nth(0).getByTestId('analysis-edited')).toHaveCount(0);

    // A reviewed draft stays temporary until it is explicitly adopted.
    await api.sequence([{ text: REVISED }, { text: JSON.stringify(ANALYSIS) }]);
    await app.analysisApply.click();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.analysisAdopt).toBeEnabled();
    await app.expectHistoryCount(0);

    await app.analysisAdopt.click();
    await expect(app.analysisDraft).toHaveCount(0);
    await expect(app.resultPane).toBeVisible();
    await expect(app.resultSuccess).toBeVisible();
    await expect(app.resultText).toHaveText(REVISED);
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await expect(app.promptInput).toHaveValue(REVISED);
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await expect(app.modeExpression).toBeEnabled();
    await expect(app.modeTask).toBeEnabled();
    await expect(app.inputReset).toBeEnabled();
    await expect(app.analyzeButton).toBeEnabled();
    await expect(app.optimizeButton).toBeEnabled();
    await expect(app.historyToggle).toBeEnabled();
    await expect(app.resultModeChip).toHaveText('任务优化');

    await app.openHistorySheet();
    await app.historySheet.expectCount(1);
    await app.historySheet.expectActive(0);
    await expect(app.historySheet.items.first()).toContainText(ORIGINAL);
    await expect(app.historySheet.analysisBadge()).toBeVisible();
    await expect(app.historySheet.analysisBadge()).toHaveText('分析');
    await expect(app.historySheet.promptVersion()).toHaveText('v1.0.0');
    await app.closeHistorySheet();
    const rows = await readHistoryEntries(app.page);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      modelId: 'deepseek-flash',
      mode: 'task',
      promptId: 'task-revision',
      promptVersion: '1.0.0',
      fromAnalysis: true,
      original: ORIGINAL,
      optimized: REVISED,
    });

    // The adopted prompt is now the input for another analysis round.
    await app.analyzeButton.click();
    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisMeta).toContainText('4 条问题');
    await api.waitForCalls(4);
    const followupCall = api.calls[3].body as {
      messages: Array<{ role: string; content: string }>;
      stream: boolean;
    };
    expect(followupCall.stream).toBe(false);
    expect(followupCall.messages[1].content).toContain(REVISED);
    await app.expectHistoryCount(1);

    await app.analysisClose.click();
    await expect(app.resultPane).toBeVisible();
    await expect(app.promptInput).toHaveValue(REVISED);
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await app.expectHistoryCount(1);
  });

  test('[FLOW-17] 非法分析 JSON 显示错误，重试成功后渲染卡片', async ({ app, api }) => {
    await seedTaskDeepSeek(app);
    await api.success({ text: '{"problems":[{"problem":"只给了问题描述"}]}' });
    await app.setPrompt(ORIGINAL);
    await app.analyzeButton.click();

    await expect(app.analysisError).toBeVisible();
    await expect(app.analysisErrorMessage).toHaveText(UI.zh.errorInvalid);
    await expect(app.analysisProblem).toHaveCount(0);
    await app.expectHistoryCount(0);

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
    await app.expectHistoryCount(0);
  });

  test('[FLOW-19] Anthropic 任务分析与改稿使用非流式 JSON 响应', async ({ app, page }) => {
    const anthropic = new ProviderMock(page, 'anthropic');
    await anthropic.success({ text: JSON.stringify(ANALYSIS) });

    await app.goto();
    const settings = await app.openSettings();
    await settings.chooseModel('anthropic');
    await settings.fillKey(ANTHROPIC.apiKey);
    await settings.setRemember(true);
    await settings.save();
    await app.expectStatus(UI.zh.statusReady);

    await app.modeTask.click();
    await app.setPrompt(ORIGINAL);
    await app.analyzeButton.click();
    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisProblem).toHaveCount(4);

    await anthropic.waitForCalls(1);
    const analysisCall = anthropic.calls[0];
    expect(analysisCall.url).toBe('https://api.anthropic.com/v1/messages');
    expect(analysisCall.headers['x-api-key']).toBe(ANTHROPIC.apiKey);
    expect(analysisCall.body.stream).toBe(false);
    expect(analysisCall.body.system).toContain('提示词问题分析助手');
    expect(analysisCall.body.system).toContain('版本: 1.0.0');
    expect(analysisCall.body.system).not.toContain('severity');
    expect(analysisCall.body.system).not.toContain('impact');
    expect(analysisCall.body.messages[0].content).toContain(ORIGINAL);
    expect(analysisCall.body.messages[0].content).not.toContain(ANTHROPIC.apiKey);

    await anthropic.success({ text: REVISED });
    await app.analysisApply.click();
    await expect(app.analysisDraftText).toContainText(REVISED);

    await anthropic.waitForCalls(2);
    const revisionCall = anthropic.calls[1];
    expect(revisionCall.body.stream).toBe(false);
    expect(revisionCall.body.system).toContain('提示词修订助手');
    const revisionUser = revisionCall.body.messages[0].content as string;
    expect(readRevisionPayload(revisionUser)).toEqual({
      original_prompt: ORIGINAL,
      selected_suggestions: [
        '补充受众与汇报目的。',
        '补充输出格式与篇幅要求。',
        '写明起止日期或“本周一至周五”的时间范围。',
        '数据缺失时显式标注，不要编造。',
      ],
    });
    expect(revisionUser).not.toContain('没有说明汇报的受众和目的');
    expect(revisionUser).not.toContain('severity');
    expect(revisionUser).not.toContain('"problem"');
    expect(revisionUser).not.toContain('"impact"');
    await app.expectHistoryCount(0);
  });

  test('[FLOW-20] 分析、改稿与待确认修改稿期间历史和其他操作始终可用', async ({ app, api }) => {
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
        thinking: false,
        mode: 'task',
      },
      history: [
        {
          id: 'e2e-old-history',
          createdAt: 1_700_000_000_000,
          modelId: 'deepseek-flash',
          mode: 'task',
          promptId: 'task',
          promptVersion: '1.0.0',
          original: HISTORY_OLD,
          optimized: HISTORY_OLD_RESULT,
        },
      ],
    });
    await app.expectStatus(UI.zh.statusReady);
    await app.expectHistoryCount(1);

    await api.sequence([
      { text: JSON.stringify(ANALYSIS), delayMs: 3000 },
      { text: REVISED, delayMs: 2000 },
      { text: OPTIMIZED_DURING_DRAFT },
    ]);
    await app.setPrompt(ORIGINAL);
    await app.analyzeButton.click();
    await expect(app.analysisLoading).toBeVisible();
    await expect(app.resultRegionTabs).toBeVisible();
    await expect(app.showAnalysisView).toHaveAttribute('aria-selected', 'true');

    // A running analysis request leaves the rest of the workspace usable.
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await expect(app.modeExpression).toBeEnabled();
    await expect(app.modeTask).toBeEnabled();
    await expect(app.inputReset).toBeEnabled();
    await expect(app.optimizeButton).toBeEnabled();
    await expect(app.historyToggle).toBeEnabled();

    await app.setPrompt('E2E：分析进行中手动编辑的原稿。');
    await expect(app.promptInput).toHaveValue('E2E：分析进行中手动编辑的原稿。');

    // Opening a history entry shows its result immediately; the analysis keeps
    // running in the background and stays available from the other tab.
    await app.openHistorySheet();
    await app.historySheet.openEntry(0);
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.resultSuccess).toBeVisible();
    await expect(app.resultText).toHaveText(HISTORY_OLD_RESULT);
    await expect(app.promptInput).toHaveValue(HISTORY_OLD);
    await app.openHistorySheet();
    await app.historySheet.expectActive(0);
    await app.closeHistorySheet();
    await expect(app.showAnalysisView).toContainText('分析中');

    await api.waitForCalls(1);
    await expect(app.showAnalysisView).toContainText('问题分析');
    await app.showAnalysisView.click();
    await expect(app.analysisReview).toBeVisible();
    await expect(app.analysisProblem).toHaveCount(4);
    await expect(app.promptInput).toHaveValue(HISTORY_OLD);

    // Editing the prompt and switching modes stay live while reviewing problems.
    await app.setPrompt(ORIGINAL);
    await app.modeExpression.click();
    await expect(app.modeExpression).toHaveAttribute('aria-pressed', 'true');
    await expect(app.analysisReview).toBeVisible();
    await app.modeTask.click();
    await expect(app.modeTask).toHaveAttribute('aria-pressed', 'true');

    // History is also usable while the model is revising. The draft arrives in
    // the background and is still pending when the user returns to it.
    await app.analysisApply.click();
    await expect(app.analysisRevisionLoading).toBeVisible();
    await app.openHistorySheet();
    await app.historySheet.openEntry(0);
    await expect(app.historyDialogRoot).toBeHidden();
    await expect(app.resultText).toHaveText(HISTORY_OLD_RESULT);
    await expect(app.showAnalysisView).toContainText('改稿中');
    await api.waitForCalls(2);
    await expect(app.showAnalysisView).toContainText('待应用');

    await app.showAnalysisView.click();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.analysisDraftText).toContainText(REVISED);
    await expect(app.promptInput).toHaveValue(HISTORY_OLD);
    // The editor no longer holds the prompt this draft was derived from.
    await expect(app.analysisBaseChanged).toBeVisible();

    // The pending draft survives prompt edits and a separate optimization.
    await app.setPrompt(ORIGINAL);
    await expect(app.analysisBaseChanged).toHaveCount(0);
    await app.optimizeButton.click();
    await expect(app.resultPane).toBeVisible();
    await expect(app.showAnalysisView).toContainText('待应用');
    await expect(app.resultText).toHaveText(OPTIMIZED_DURING_DRAFT);
    await api.waitForCalls(3);
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await app.expectHistoryCount(2);

    await app.showAnalysisView.click();
    await expect(app.analysisDraft).toBeVisible();
    await expect(app.analysisDraftText).toContainText(REVISED);
    await expect(app.historyToggle).toBeEnabled();

    // Applying the draft still writes the revision record and keeps the
    // workspace available afterwards.
    await app.analysisAdopt.click();
    await expect(app.resultRegionTabs).toHaveCount(0);
    await expect(app.analysisDraft).toHaveCount(0);
    await expect(app.resultSuccess).toBeVisible();
    await expect(app.resultText).toHaveText(REVISED);
    await expect(app.promptInput).toHaveValue(REVISED);
    await expect(app.promptInput).not.toHaveAttribute('readonly');
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await expect(app.modeExpression).toBeEnabled();
    await expect(app.modeTask).toBeEnabled();
    await expect(app.optimizeButton).toBeEnabled();
    await expect(app.analyzeButton).toBeEnabled();
    await app.openHistorySheet();
    await app.historySheet.expectCount(3);

    const rows = await readHistoryEntries(app.page);
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.promptId === 'task-revision')).toMatchObject({
      modelId: 'deepseek-flash',
      mode: 'task',
      promptVersion: '1.0.0',
      original: ORIGINAL,
      optimized: REVISED,
    });
    expect(rows.find((row) => row.id === 'e2e-old-history')).toMatchObject({
      original: HISTORY_OLD,
      optimized: HISTORY_OLD_RESULT,
    });

    // History replay works after applying as well.
    await app.historySheet.itemByText(HISTORY_OLD).getByTestId('history-item-open').click();
    await expect(app.resultText).toHaveText(HISTORY_OLD_RESULT);
    await expect(app.promptInput).toHaveValue(HISTORY_OLD);
  });
});
