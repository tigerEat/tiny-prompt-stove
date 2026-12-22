import type { PromptMode } from '../prompts/optimizer';
import type { ModelProvider, OptimizeInput, StreamDelta } from './types';

/** Characters per synthetic stream chunk; small enough to look live in the UI. */
const STREAM_CHUNK = 8;
const STREAM_INTERVAL_MS = 50;

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function buildExpressionPrompt(prompt: string, isZh: boolean): string {
  if (isZh) {
    return [
      '请完成以下任务：',
      prompt,
      '',
      '要求：表达准确、清晰、简洁；保留原文中的全部约束。',
    ].join('\n');
  }

  return [
    'Complete the following task:',
    prompt,
    '',
    'Requirements: keep the wording accurate, clear and concise; preserve every existing constraint.',
  ].join('\n');
}

function buildTaskPrompt(prompt: string, isZh: boolean): string {
  if (isZh) {
    return [
      '你是一名专业的内容顾问。请完成以下任务：',
      '',
      `任务：${prompt}`,
      '',
      '背景：只补足已有信息可以合理支持的上下文，不要编造事实、数字、姓名或承诺。',
      '输出要求：',
      '- 先给结论，再给步骤；',
      '- 保留原文中的全部约束（长度、格式、语气、禁止项）；',
      '- 不确定的信息标注“待确认”；',
      '- 直接输出可执行的结果，不要解释改写过程。',
    ].join('\n');
  }

  return [
    'You are a professional content consultant. Complete the following task:',
    '',
    `Task: ${prompt}`,
    '',
    'Context: Fill only what the existing information reasonably supports. Do not invent facts, numbers, names, or promises.',
    'Output requirements:',
    '- Lead with the conclusion, then the steps;',
    '- Keep every existing constraint (length, format, tone, exclusions);',
    '- Mark anything uncertain as "to confirm";',
    '- Output the executable result only; do not explain the rewrite.',
  ].join('\n');
}

function buildSyntheticPrompt(prompt: string, isZh: boolean, mode: PromptMode): string {
  return mode === 'task'
    ? buildTaskPrompt(prompt, isZh)
    : buildExpressionPrompt(prompt, isZh);
}

function buildSyntheticAnalysis(isZh: boolean): string {
  const problems = isZh
    ? [
        {
          severity: 'critical',
          problem: '缺分析口径：没说清范围、关键维度和问题的判定标准。',
          impact: '不同口径会得出不同结论，结果可能偏离你真正关心的决策。',
          suggestion: '在提示词中补充分析范围、关键维度，以及判断问题优先级的明确标准。',
        },
        {
          severity: 'important',
          problem: '缺交付要求：没规定输出的结构、篇幅和呈现形式。',
          impact: '输出可能详略失当、重点后置，难以直接使用。',
          suggestion: '补充输出结构、篇幅上限与呈现格式。',
        },
        {
          severity: 'important',
          problem: '建议缺可执行标准：没要求说明针对问题、预期效果和负责人。',
          impact: '建议可能停留在方向性描述，无法排优先级，也难以落地。',
          suggestion: '要求每条建议注明针对的问题、预期效果、负责人角色和完成时限，并按优先级排序。',
        },
        {
          severity: 'minor',
          problem: '未规定数据缺失或异常时的处理方式。',
          impact: '遇到缺失数据时，模型可能自行假设甚至编造数字，削弱可信度。',
          suggestion: '要求数据缺失或异常时显式标注，说明假设与影响，不得编造数字。',
        },
      ]
    : [
        {
          severity: 'critical',
          problem: 'Missing analysis criteria: the scope, dimensions and how to judge a major problem are not defined.',
          impact: 'Different criteria lead to different conclusions, so the result may miss the decisions the reader cares about.',
          suggestion: 'State the scope, key dimensions and a clear rule for ranking the most important problems.',
        },
        {
          severity: 'important',
          problem: 'Missing delivery requirements: the structure, length and format of the output are not specified.',
          impact: 'The answer may bury the point or be hard to use directly.',
          suggestion: 'Specify the section structure, length limit and output format.',
        },
        {
          severity: 'important',
          problem: 'Suggestions lack an action standard: no owner, expected effect or deadline is requested.',
          impact: 'Recommendations may stay directional and be hard to prioritize or execute.',
          suggestion: 'Require every recommendation to name the problem it addresses, the expected effect, an owner role and a deadline, ranked by priority.',
        },
        {
          severity: 'minor',
          problem: 'Missing data or anomalies are not addressed.',
          impact: 'The model may assume or invent numbers when data is missing.',
          suggestion: 'Require missing or anomalous data to be flagged explicitly with assumptions and impact, and never invented.',
        },
      ];
  return JSON.stringify({ problems }, null, 2);
}

function buildSyntheticRevision(payloadText: string, isZh: boolean): string {
  let original = '';
  let suggestions: string[] = [];
  try {
    const payload = JSON.parse(payloadText) as {
      original_prompt?: unknown;
      selected_suggestions?: Array<{ suggestion?: unknown }>;
    };
    original = typeof payload.original_prompt === 'string' ? payload.original_prompt : '';
    suggestions = (payload.selected_suggestions ?? [])
      .map((item) => (typeof item.suggestion === 'string' ? item.suggestion.trim() : ''))
      .filter(Boolean);
  } catch {
    return payloadText;
  }
  if (!suggestions.length) return original;
  return [
    original,
    '',
    isZh ? '补充要求：' : 'Additional requirements:',
    ...suggestions.map((suggestion, index) => `${index + 1}. ${suggestion}`),
  ].join('\n');
}

function buildSyntheticReasoning(prompt: string, isZh: boolean, mode: PromptMode): string {
    if (isZh) {
      return [
        `这是一段离线 Mock 生成的合成思考过程（${mode === 'task' ? '任务优化' : '表达优化'}），仅用于演示界面；真实调用会返回所选模型的思考内容。`,
      '',
      `识别到的原始要求：${prompt}`,
      mode === 'task'
        ? '处理：补足角色、背景、目标与输出要求；保留显式约束；不添加未提供的事实。'
        : '处理：只调整表达与结构；保留显式约束；不添加未提供的事实。',
    ].join('\n');
  }

  return [
    `This is a synthetic reasoning trace from the offline Mock (${mode === 'task' ? 'task optimization' : 'expression'}). A real call would return the selected model's reasoning content.`,
    '',
    `Recognized request: ${prompt}`,
    mode === 'task'
      ? 'Approach: add role, context, goal and output requirements; keep explicit constraints; add no unsupported facts.'
      : 'Approach: adjust expression and structure only; keep explicit constraints; add no unsupported facts.',
  ].join('\n');
}

function splitChunks(value: string): string[] {
  const codePoints = Array.from(value);
  const parts: string[] = [];
  for (let index = 0; index < codePoints.length; index += STREAM_CHUNK) {
    parts.push(codePoints.slice(index, index + STREAM_CHUNK).join(''));
  }
  return parts;
}

/** Pushes a value to the UI chunk by chunk so the Mock exercises the streaming path. */
async function emit(
  value: string,
  field: keyof StreamDelta,
  input: OptimizeInput,
  signal: AbortSignal,
): Promise<void> {
  if (!input.onDelta) return;
  for (const part of splitChunks(value)) {
    input.onDelta(field === 'reasoning' ? { reasoning: part } : { text: part });
    await delay(STREAM_INTERVAL_MS, signal);
  }
}

export const mockProvider: ModelProvider = {
  id: 'mock',
  labelKey: 'models.mock',
  requiresApiKey: false,
  supportsThinking: true,
  async optimize(input, signal) {
    await delay(700, signal);
    const isZh = /[\u4e00-\u9fff]/.test(input.prompt);
    const promptSlot = input.promptSlot ?? input.mode ?? 'expression';
    if (promptSlot === 'taskAnalysis') {
      return { text: buildSyntheticAnalysis(isZh), truncated: false };
    }
    if (promptSlot === 'taskRevision') {
      return { text: buildSyntheticRevision(input.prompt, isZh), truncated: false };
    }
    const mode: PromptMode = input.mode ?? (promptSlot === 'task' ? 'task' : 'expression');
    const text = buildSyntheticPrompt(input.prompt, isZh, mode);
    const reasoning = input.thinking
      ? buildSyntheticReasoning(input.prompt, isZh, mode)
      : undefined;

    if (reasoning) await emit(reasoning, 'reasoning', input, signal);
    await emit(text, 'text', input, signal);

    return { text, reasoning, truncated: false };
  },
};
