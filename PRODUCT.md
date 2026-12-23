# 产品

## Platform

web

## Stack

Vue 3 + Vite + TypeScript；Dexie 4 用于 IndexedDB；vue-i18n 支持 zh-CN / en；手写 CSS token。无 UI 组件库、无路由、无 Pinia。静态本地优先构建，无后端。

## Users

主要用户是提示词工程师与 AI 产品构建者，他们在本地桌面浏览器中反复调整提示词，并对照原稿与优化稿。用户自行提供 DeepSeek、OpenAI、Anthropic、Qwen 或 Kimi 的 API Key。

次要用户是首次打开应用的访客，应无需引导就能理解“输入 → 优化 → 结果 → 历史”闭环。离线 Mock 提供方让他们在没有 Key 的情况下体验这一闭环。

## Product Purpose

一个本地优先的提示词优化器：输入原始提示词，选择表达优化或任务优化，使用用户自己的 Key 与对应的内置系统提示词调用所选模型（DeepSeek-Flash、OpenAI、Anthropic、Qwen 或 Kimi），将优化版本与原稿并排展示，并把每一组成功的前后对照保存在浏览器存储中，刷新后仍然存在。任务优化模式下还可以先「分析问题」：模型列出问题与可编辑建议，用户勾选后由模型按所选建议改出修改稿，结果用 diff 标出与原文的差异；核对后点击「应用修改稿」，修改稿写回原稿并存入历史，可以继续编辑、优化或再次分析。成功意味着整个闭环可端到端运行，模式、主题、语言和历史都能正常工作，UI 流程由 Mock E2E 覆盖；当前没有模型质量评测套件。

## Positioning

一个任务、一个屏幕、无账号、无服务器：原稿和修改稿像手稿与校样一样摆在一起，只有当用户要求深度思考时，模型的推理过程才会流式显示，全部记录都留在浏览器里。唯一的网络请求是用户自己的模型请求。

## Operating Context

桌面浏览器、本地开发服务器、静态构建或 GitHub Pages 部署；用户自己的 API Key；中文优先、英文界面；内置提示词按版本冻结在 `src/prompts/versions/`，经 `src/prompts/optimizer.ts` 注册与读取；Playwright E2E 使用 Mock 响应覆盖 UI、持久化与请求契约。

## Capabilities and Constraints

- 单页：提示词模式（表达优化 / 任务优化）→ 原始提示词输入 → 模型与 Key 配置 → 优化 → 结果显示 → 自动捕获存入 IndexedDB。
- 任务优化模式下提供「分析问题」：使用独立的「提示词问题分析助手」提示词 + `TASK_ANALYZER_IMPORTANT_NOTES` 请求结构化 `problems[]`（仅 `problem`、`suggestion`，模型不返回严重程度与影响）；按模型返回顺序展示问题卡片，建议文本可在卡片内编辑并恢复原文。勾选后由模型按所选建议改稿，前端只做 JSON 校验、建议文本序列化、原文 / 模型输出 diff 与展示；分析过程、建议编辑与未应用的修改稿是临时内存产物，不写 IndexedDB 或历史。分析、改稿与待确认修改稿在右栏独立页签中进行，不锁定原稿输入、模式切换、优化与历史。用户在修改稿页点击「应用修改稿」后，原稿与修改稿写入历史，修改稿成为新的原稿输入并结束分析会话，可继续编辑、优化或分析新原稿。
- 通过提供方接口访问模型：DeepSeek-Flash、OpenAI、Anthropic、Qwen、Kimi，另有离线 Mock 用于演示；优化请求通过 SSE 流式返回，当提供方返回推理过程时，随请求实时逐块渲染思考过程与答案，完成后将思考折叠在结果下方。任务分析与改稿请求使用同一提供方的非流式 JSON 响应，完整返回并校验后才渲染。OpenAI、Anthropic、Qwen、Kimi 的模型 ID 可在设置中编辑；设置抽屉显示所选真实提供方的只读 API 地址，离线 Mock 无网络请求，不显示地址。
- 通过 Dexie 使用 IndexedDB：`history`（`id`、`createdAt`、`modelId`、`model?`、`mode?`、`promptId?`、`promptVersion?`、`fromAnalysis?`、`original`、`optimized`、`reasoning?`）与 `settings`（DeepSeek 的 `apiKey`、`apiKey:openai`、`apiKey:anthropic`、`apiKey:qwen`、`apiKey:kimi`、`model:openai`、`model:anthropic`、`model:qwen`、`model:kimi`、`modelId`、`thinking`、`mode`）；每个 API Key 仅在“记住 Key”开启时保存。旧历史记录会迁移为表达优化模式；v3 升级为旧记录回填 `promptId`，但 `promptVersion` 保持未记录，不猜测历史版本；v4 为旧记录写入 `fromAnalysis`，仅 `task-revision` 结果为 `true`；v5 把原 `task-revision` 的 `1.1.0` 记录统一改记为 `1.0.0`，其他版本号与未记录状态不变。由任务分析改稿产生的历史项在界面标注「分析」。
- 亮色 / 暗色 / 跟随系统主题；通过 vue-i18n 提供中文 / 英文界面；偏好保存在 localStorage 中，使主题在首屏绘制前生效。
- 历史只保存成功结果，不保存错误记录。无搜索、导出、编辑或重跑。结果可在渲染后的 Markdown 与原始源码之间切换；复制始终得到源码。
- 表达优化、任务优化、任务分析与任务改稿提示词按版本冻结在 `src/prompts/versions/<提示词>-<版本>.ts`，并在 `src/prompts/optimizer.ts` 的 `PROMPT_VERSIONS` 中登记；`ACTIVE_PROMPT_REFS` 选择当前版本，每个版本模块同时保存正文与版本元数据。每次优化把所用提示词的 `promptId` 与 `promptVersion` 写入历史并显示在结果与历史项中；任务分析请求不写历史，应用修改稿后写入 `promptId: task-revision`、所用 `promptVersion` 与 `fromAnalysis: true`。当前对所有提示词和任何提供方都没有模型质量评测套件。
- 无后端、无访问统计、无第三方脚本。静态构建通过 GitHub Pages 发布到 https://tigereat.github.io/tiny-prompt-stove/；API Key 与历史仍留在浏览器中。

## Brand Commitments

产品名：小炉子，描述语：提示词优化器 / Prompt Optimizer；字标在两种语言中都只使用中文。视觉方向为 FOLK TABOO / 中式民俗禁忌：一本被封存的民间禁忌秘录，以墨黑与暗木为底，陈年纸张与骨白承载信息，一枚朱砂印与宋体标题。暗色是签名；亮色是同一本秘录在日光下作为旧纸变体阅读。第二套可切换设计系统 UNCANNY 采用冷峻、低饱和的观测界面，以苍白灰绿强调和刻意的 1 像素错位为特征；FOLK TABOO 仍是默认签名，切换仅影响视觉。

## Evidence on Hand

仓库目前没有模型质量评测套件，也没有为任一提示词保留的模型质量证据。Playwright E2E 仅使用 Mock 响应覆盖 UI、持久化与请求契约，Mock 输出是合成的，并在 UI 中如此标注。当前不提供模型质量、基准测试、客户或使用量数据。

## Product Principles

1. 一个任务，一个屏幕：输入、结果以及返回任一者的路径始终可见。
2. 成对即产品：原稿与优化稿必须能一起阅读；推理是次要的，默认折叠。
3. 本地优先的信任：Key 与历史留在浏览器中；唯一的请求是用户的模型调用。
4. 通过接缝扩展：提供方、提示词与存储可在不改 UI 的情况下替换。
5. 验证优先：E2E 覆盖 UI 契约；模型质量结论只来自真实运行与留存证据。

## Accessibility & Inclusion

应用自身 UI 以 WCAG 2.1 AA 为基线：控件可键盘操作、焦点可见、两种主题下正文对比度 ≥4.5:1、支持减少动态效果、标签不依赖占位符文本、中文/英文保持相同的信息密度。
