/**
 * Centralized E2E test data.
 *
 * Rules:
 * - Never use a real API key; the suite blocks every request that is not mocked.
 * - Keep prompts short and prefixed with "E2E" so seeded data is easy to spot.
 * - UI expectations live here so copy changes are updated in one place.
 */

export const PROMPTS = {
  /** Original prompt used for expression-mode flows. */
  expression: 'E2E：请把这段产品说明改得更清楚，保留全部事实，不要增加新信息。',
  /** Original prompt used for task-mode flows. */
  task: 'E2E：为团队周会准备三分钟进度汇报，说明本周完成事项和下周计划。',
  /** Long-ish prompt for counter/input tests. */
  counted: 'E2E 字',
  /** Emoji verifies the code-point counter, not UTF-16 length. */
  emoji: '😀',
  /** Prompt typed into the history replay flow. */
  historyOriginal: 'E2E：把这段发布说明改写得更简洁。',
  historyOptimized: '请将这段发布说明改写得更简洁。',
} as const;

export const DEEPSEEK = {
  apiKey: 'sk-e2e-fixed-test-key',
  model: 'deepseek-flash',
  endpoint: 'https://api.deepseek.com/chat/completions',
  resultText: '请检查这段代码是否存在问题，如有问题请告知。',
  retryText: '请查看这段代码是否存在问题，如有问题请反馈。',
  reasoning: 'E2E synthetic reasoning: preserve intent, scope, and action strength.',
  truncatedText: 'E2E：这是一段达到输出上限的优化文本。',
  errorMessage: 'e2e upstream failure',
} as const;

export const OPENAI = {
  apiKey: 'sk-e2e-openai-fixed-test-key',
  defaultModel: 'gpt-5-mini',
  model: 'gpt-e2e',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  resultText: 'E2E：OpenAI 优化结果，保留原有约束。',
} as const;

export const ANTHROPIC = {
  apiKey: 'sk-ant-e2e-fixed-test-key',
  defaultModel: 'claude-sonnet-4-5',
  model: 'claude-e2e',
  endpoint: 'https://api.anthropic.com/v1/messages',
  resultText: 'E2E：Anthropic 优化结果，保留原有约束。',
  reasoning: 'E2E synthetic reasoning: keep intent and constraints.',
} as const;

export const QWEN = {
  apiKey: 'sk-e2e-qwen-fixed-test-key',
  defaultModel: 'qwen-plus',
  model: 'qwen-e2e',
  endpoint: 'https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/chat/completions',
  resultText: 'E2E：Qwen 优化结果，保留原有约束。',
  reasoning: 'E2E synthetic reasoning: keep intent and constraints.',
} as const;

export const KIMI = {
  apiKey: 'sk-e2e-kimi-fixed-test-key',
  defaultModel: 'kimi-k2.6',
  model: 'kimi-e2e',
  endpoint: 'https://api.moonshot.cn/v1/chat/completions',
  resultText: 'E2E：Kimi 优化结果，保留原有约束。',
  reasoning: 'E2E synthetic reasoning: keep intent and constraints.',
} as const;

export const HISTORY_SEED = {
  expression: {
    id: 'e2e-history-expression',
    createdAt: 1_700_000_100_000,
    modelId: 'mock',
    mode: 'expression',
    original: PROMPTS.historyOriginal,
    optimized: PROMPTS.historyOptimized,
  },
  task: {
    id: 'e2e-history-task',
    createdAt: 1_700_000_000_000,
    modelId: 'deepseek-flash',
    mode: 'task',
    original: PROMPTS.task,
    optimized: '你是一名专业的内容顾问。请为团队周会准备三分钟进度汇报。',
    reasoning: 'E2E seeded reasoning for the task-mode history entry.',
  },
} as const;

export const UI = {
  zh: {
    documentTitle: '小炉子 — 提示词优化器',
    statusNoKey: '未配置 Key',
    statusReady: '已配置',
    statusMock: '离线 Mock',
    keyHint: '先配置 API Key',
    emptyHint: '先写一段提示词',
    resultEmptyTitle: '左侧写，右侧炼。',
    noHistory: '还没有历史记录',
    saved: '已保存到历史',
    saveFailed: '结果已生成，但未能写入历史',
    inputChanged: '输入已修改，可重新优化',
    fromHistory: '来自历史记录',
    promptVersion: '提示词 v1.0.0',
    promptVersionUnknown: '提示词版本未记录',
    settingsTitle: '设置',
    settingsKeyRequired: '请填写 API Key，或切换到离线 Mock。',
    clearConfirmTitle: '清空全部历史？',
    errorAuth: 'API Key 无效，请检查后再试。',
    errorBalance: '账户余额不足。',
    errorRate: '请求过于频繁，请稍后再试。',
    errorServer: '服务暂时不可用，请稍后重试。',
    errorRequest: '请求参数有误。',
    errorNetwork: '网络错误，请检查网络连接。',
    errorEmpty: '模型返回了空结果。',
    errorFiltered: '内容被安全策略拦截。',
    errorInvalid: '模型返回的内容格式不正确，请重试。',
    storageWarning: '本地存储不可用，历史与设置只在当前会话保留。',
  },
  en: {
    documentTitle: '小炉子 — Prompt Optimizer',
    inputTitle: 'Original prompt',
    resultEmptyTitle: 'Write on the left. Refine on the right.',
    noHistory: 'No history yet',
    optimize: 'Optimize',
    settingsTitle: 'Settings',
    historyOne: '1 item',
    historyMany: '2 items',
  },
} as const;
