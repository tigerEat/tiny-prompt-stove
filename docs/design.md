# 小炉子 — 架构与设计说明

> 状态：与当前实现同步（2026-12-23）。
> 关联：[产品说明](../PRODUCT.md) · [README](../README.md) · [视觉系统](../DESIGN.md) · [E2E 测试方案](testing/e2e-strategy.md)

本文说明当前应用的架构、数据流与边界。视觉体系与设计令牌以 [DESIGN.md](../DESIGN.md) 和 [tokens.css](../src/styles/tokens.css) 为准；[wireframe.html](wireframe.html) 是 2026-12-14 之前的交互线框图，已归档为历史稿，不代表当前界面。

## 1. 范围与目标

小炉子是本地优先的纯前端提示词优化器：输入原始提示词，选择“表达优化”或“任务优化”和模型提供方，流式查看优化结果，把原稿与优化稿并排对照，并把成功结果保存在浏览器中。任务优化模式下还可先分析提示词中的问题，编辑并勾选建议，再由模型改稿；核对差异后可把修改稿应用为新的原稿并存入历史。

当前范围锁定在一个单页闭环：

- 提示词模式（表达优化 / 任务优化）→ 原始提示词 → 模型与 Key 设置 → 优化 → 结果 → 历史留存。
- 任务优化模式 → 分析问题 → 问题卡片（问题 / 可编辑建议）→ 勾选并应用所选 → 模型改稿中 → 临时修改稿与 diff 核对 → 应用修改稿（写回原稿、存入历史、退出分析会话）或撤销 / 关闭。分析与待确认草稿在右栏独立页签中，不锁定工作区；分析过程、建议编辑与未应用的修改稿只在内存中。
- 历史只保存成功结果，支持回看、单条删除与清空全部。
- 无账号、无后端、无云同步；历史搜索、导出、编辑、重跑以及产品内提示词编辑都在范围之外。
- 离线 Mock 用于无 Key 演示，界面明确标注“离线 Mock”；Mock 输出不是模型结果，也不是质量证据。

## 2. 技术栈与代码结构

- Vue 3 + Vite + TypeScript，单页应用；无路由、无状态管理库、无 UI 组件库。
- Dexie 4 访问 IndexedDB，保存历史与设置；vue-i18n 提供 zh-CN / en；markdown-it 与 Shiki 用于 Markdown 预览和代码高亮。
- 手写 CSS 与设计 token；无后端、无访问统计脚本、无 CDN、无第三方字体。

主要目录：

```text
src/
├─ components/   单页工作台、结果、历史、设置与对话框组件
├─ composables/  优化流程、任务分析、历史、设置、主题、面板宽度等状态逻辑
├─ providers/    ModelProvider 实现、注册表、SSE 与各模型端点
├─ prompts/      提示词接缝、按版本冻结的正文模块与用户内容组装
├─ db/           Dexie schema 与 repository
├─ i18n/         中英文案
├─ styles/       设计 token 与基础样式
└─ utils/        纯工具函数（含任务分析 JSON 校验、改稿载荷序列化、文本 diff）
```

## 3. 提示词接缝

提示词接缝在 [src/prompts/optimizer.ts](../src/prompts/optimizer.ts)：它持有公共类型、注册表、当前指针与用户消息信封。提示词正文按版本冻结在 [src/prompts/versions/](../src/prompts/versions/)，每个版本一个模块（`expression-1.0.0.ts`、`task-1.0.0.ts`、`task-analysis-1.0.0.ts`、`task-revision-1.0.0.ts`），导出含正文与元数据的 `PromptVersion`。App 与提供方通过 `PROMPT_VARIANTS` 读取当前生效版本。

- 两个模式：`expression`（表达优化）改善措辞、术语与结构；`task`（任务优化）补足背景、条件、要求与约束。
- 任务分析当前使用 `task-analysis@1.0.0` 的冻结文本：`TASK_ANALYZER_SYSTEM_PROMPT`（提示词问题分析助手，只输出 `problems[]` JSON，每项只有 `problem` 与 `suggestion`，模型不返回严重程度与影响）与 `TASK_ANALYZER_IMPORTANT_NOTES`（任务边界、内容隔离、意图保持、建议生成、输出要求），不复用优化提示词。
- 任务改稿当前使用 `task-revision@1.0.0` 的 `TASK_REVISION_SYSTEM_PROMPT` 与 `TASK_REVISION_IMPORTANT_NOTES`。输入是原稿与用户勾选、编辑后的建议文本列表（不发送 `problem` 描述），只输出修改后的完整提示词。
- `PromptSlot` 包含 `expression`、`task`、`taskAnalysis`、`taskRevision`；四个槽位都登记在 `PROMPT_VERSIONS`，由 `ACTIVE_PROMPT_REFS` 指向，App 与提供方从 `PROMPT_VARIANTS` 读取。任务分析请求本身不写历史；用户点击「应用修改稿」后写入一条成功历史，记录所用改稿提示词的 `promptId: task-revision`、`promptVersion` 与 `fromAnalysis: true`。
- `PROMPT_VERSIONS` 注册各冻结版本模块导出的条目；`ACTIVE_PROMPT_REFS` 指向当前版本。
- 升级提示词时新增版本模块与注册条目并切换指针，不修改已发布版本模块的正文与元数据。提示词正文内的“版本”行属于原文，不是应用版本号。
- 每次成功优化把所用提示词的 `promptId` 与 `promptVersion` 写入历史，并在结果区与历史项中显示；直接优化的 `fromAnalysis` 为 `false`，分析改稿产生的记录为 `true`，历史项显示「分析」标记。
- 旧历史缺少版本信息时保持“未记录”，不回填成当前版本号。

用户输入只进入 `<task_data>` 信封。system prompt 与固定说明由 App 控制，是静态文本；用户内容统一由 `buildOptimizerUserContent()` 组装，不拼进 system prompt。改稿阶段的 `<task_data>` 内是包含 `original_prompt` 与 `selected_suggestions`（字符串数组，仅勾选且编辑后的建议文本）的 JSON，`<` 会被转义，避免内容闭合数据块。

## 4. 模型提供方与请求模式

模型接入集中在 `src/providers/`；网络请求只发生在这里，组件与 composable 不直接 `fetch`。

| 提供方 ID | 展示名 | 端点 | 说明 |
| --- | --- | --- | --- |
| `deepseek-flash` | DeepSeek-Flash | `https://api.deepseek.com/chat/completions` | 默认模型；使用 Bearer 鉴权，支持 `thinking` 开关与流式思考内容 |
| `openai` | OpenAI | `https://api.openai.com/v1/chat/completions` | Bearer 鉴权；模型 ID 可在设置中修改；当前不启用深度思考开关 |
| `anthropic` | Anthropic | `https://api.anthropic.com/v1/messages` | `x-api-key` 鉴权，携带 Anthropic 版本头与官方浏览器直连头；模型 ID 可编辑 |
| `qwen` | Qwen | `https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/chat/completions` | Bearer 鉴权；模型 ID 可编辑；按设置发送 `enable_thinking` |
| `kimi` | Kimi | `https://api.moonshot.cn/v1/chat/completions` | Bearer 鉴权；模型 ID 可编辑；按设置发送 `thinking` |
| `mock` | 离线 Mock | 无网络请求 | 本地合成；优化逐块回放，分析与改稿整段返回；固定标注为离线 Mock |

实现约定：

- 新提供方实现 `ModelProvider` 并注册到 `registry.ts`；新增设置键只在 `repository.ts` 映射。所有提供方通过 `resolvePromptSlot()` 解析 `promptSlot`（缺省回退 `mode`），分析与改稿复用现有端点与非流式 JSON 解析，不新增外部地址。
- 设置抽屉的「API 地址」读取所选提供方的 `ModelProvider.endpoint`，以只读等宽文本完整显示并允许长地址换行。各真实提供方的核心模块导出固定 `ENDPOINT`，提供方元数据与请求函数共用同一定义；离线 Mock 不提供 `endpoint`，设置中不显示地址区。
- DeepSeek、OpenAI、Qwen、Kimi 共用 `chat-completions-core.ts` 的请求、SSE 解析与非流式 JSON 解析；各提供方的 `*-core.ts` 固定端点与专有字段。Anthropic 使用原生 Messages 流事件或非流式 JSON，字段映射在 `anthropic-core.ts`。
- `OptimizeInput.stream` 默认为 `true`：优化请求通过 SSE 流式返回，`onDelta` 把正文与思考过程的增量交给 `useOptimizer`，按固定节流周期合并后才更新响应式状态；加载态的正文以纯文本实时显示，不做 Markdown 解析或代码高亮，完成后一次性渲染 Markdown 预览，思考内容折叠保留并随结果保存（若提供方返回）。任务分析与改稿请求由 `useTaskAnalysis` 发起并显式传入 `stream: false`，提供方据此发送非流式请求并解析完整 JSON 响应；不订阅增量，仅在完整返回并校验后渲染，中止与超时仍可取消请求。离线 Mock 对这两个槽位返回确定性的合成 JSON / 合成修改稿，不产生增量。
- 模型改稿完成后的差异对照在 Web Worker 中计算，计算期间先展示纯文本修改稿，完成后替换为高亮对照；worker 失败或无法创建时保留纯文本草稿。按请求序号丢弃过期结果，组件卸载时终止 worker。Myers 搜索使用带状回溯并按编辑距离设上限，超出上限或公共前后缀之外的改动过大时退化为粗粒度删除 / 插入对照，避免耗尽内存。建议卡片按内容缓存，编辑一条建议不会重渲染其余卡片。
- `finish_reason=length` 或 `stop_reason=max_tokens` 标记为截断：仍展示并保存，同时给出警告；空结果、流错误与安全过滤按失败处理。
- HTTP 状态、网络异常、超时与解析失败由提供方映射为受控错误码，在结果区内联展示；失败不写历史，不自动重试。用户取消时中止请求并恢复上一结果。
- 只有 DeepSeek 做过浏览器直连的实际调用验证；OpenAI、Anthropic、Qwen、Kimi 目前只通过 Mock E2E 验证设置、请求契约与流式呈现，Anthropic 另有任务分析 / 改稿非流式 JSON 契约的 Mock E2E。

## 5. 数据流与本地存储

```text
用户输入 ─► PromptInput ─► App 状态
                              │
                 useOptimizer ├─► provider.optimize({ prompt, apiKey, model, thinking, onDelta }, signal)
                 │            ├─► 所选模型端点（SSE）或本地 Mock
                 │            └─► 实时增量 ─► 结果区（思考过程 + 优化稿）
                 │
                 ├─ 成功 ─► 结果状态 ─► useHistory.add(entry) ─► Dexie
                 ├─ 失败 ─► 映射错误（不写历史）
                 └─ 取消 ─► 中止请求，恢复上一结果（不写历史）
```

任务分析与改稿的数据流：

```text
任务优化模式「分析问题」─► useTaskAnalysis ─► provider.optimize({ promptSlot: 'taskAnalysis', stream: false })
   ├─ 成功 ─► 校验 problems[] 的 problem / suggestion ─► 保持模型返回顺序 ─► 问题卡片
   │            └─ 建议可编辑、可恢复模型原文；勾选状态只存在内存
   ├─ 失败 / 非法 JSON / 超时 ─► 内联错误 + 重试（不展示卡片、不写历史）
   └─ 取消 ─► 返回进入分析前的右栏
「应用所选」─► 仅把已勾选、用户编辑后的建议与原稿编码进 task_data
   └─► provider.optimize({ promptSlot: 'taskRevision', stream: false })
          ├─ 成功 ─► 前端对模型输出与原文做 diff（仅展示）─► 临时修改稿「模型生成 / 临时」
          │            ├─「应用修改稿」─► 写回输入框、存入历史、退出分析并显示为当前结果
          │            └─「撤销应用」─► 回建议列表，保留勾选与编辑
          ├─ 失败 / 空输出 / 截断 ─► 保留建议列表与编辑，显示错误，可重试
          └─ 取消 ─► 回建议列表，保留勾选与编辑
```

- 历史记录字段：`id`、`createdAt`、`modelId`、`model?`、`mode?`、`promptId?`、`promptVersion?`、`fromAnalysis?`、`original`、`optimized`、`reasoning?`。
- 历史只存成功结果；点击历史项可把原稿、结果与思考过程回填到工作区。复制原文不依赖预览渲染。
- 任务分析、建议编辑、勾选与未应用的模型修改稿只存在 `useTaskAnalysis` 的内存状态里。只有点击「应用修改稿」才把改前原稿（`original`）与模型改稿（`optimized`）写入 IndexedDB 历史，并记录 `mode: task`、`promptId: task-revision`、改稿提示词版本与 `fromAnalysis: true`；未应用草稿和撤销后的草稿都不写历史。应用后修改稿成为新的原稿输入与当前结果，分析会话关闭；原稿编辑、模式切换、优化、再次分析与历史在整个分析流程中始终可用，应用后也不变。Dexie v4 为历史记录增加 `fromAnalysis` 字段，v5 将原 `task-revision@1.1.0` 的记录统一为 `1.0.0`，均未新增表。
- 设置使用 key/value 存储：各提供方分别保存 API Key（DeepSeek 使用兼容键 `apiKey`，其他为 `apiKey:openai` / `apiKey:anthropic` / `apiKey:qwen` / `apiKey:kimi`），可配置的模型 ID 存为 `model:openai` 等键，另有 `modelId`、`thinking`、`mode`。
- API Key 仅在“记住 Key”开启时以明文存入 IndexedDB；关闭后删除该提供方已保存的 Key，不影响其他提供方。UI 明确提示 Key 仅保存在本机且未加密。
- Dexie schema 只在 `src/db/database.ts` 修改，组件不直接开表；读写经由 `repository.ts`。
- 当前 schema 为 v5：v2 把旧历史模式迁移为表达优化；v3 从 `mode` 回填 `promptId`，但 `promptVersion` 保持未记录，不猜测历史版本；v4 为旧记录写入 `fromAnalysis`，只有 `promptId` 为 `task-revision` 的记录为 `true`；v5 只把 `promptId` 为 `task-revision` 且 `promptVersion` 为 `1.1.0` 的历史记录改记为 `1.0.0`，其余版本号与未记录状态保持不变。修改 schema 必须新增版本与 `upgrade`，不修改已发布版本定义。
- 主题、设计体系与语言偏好保存在 localStorage（`proof.theme`、`proof.system`、`proof.locale`），首屏内联脚本在绘制前应用。
- IndexedDB 不可用时页面给出警告并允许本次会话在内存中继续使用，不做持久化承诺。

## 6. 界面结构、主题与文案

- 单页工作区：顶栏、原稿输入、结果区、历史抽屉、设置抽屉与清空确认对话框。桌面主区为输入 | 结果两栏，历史记录不再常驻第三栏，而是由顶栏「历史记录」入口按需打开右侧抽屉（手机为底部 sheet）；<768px 时输入与结果改为上下堆叠。任务分析在右栏以独立页签展示（分析中 / 分析失败 / 建议卡片 / 模型改稿中 / 修改稿 diff / 问题分析），标签随进度切换，并可随时切回普通结果区；分析会话进行中（含等待确认的修改稿）不锁定原稿输入、模式切换、优化按钮或历史入口（顶栏「历史记录」始终可用），切换页签、回放历史或单独优化不会取消分析，待应用修改稿页在分析基准原稿已变时给出提示。修改稿页提供复制、应用修改稿与撤销应用；点击「应用修改稿」后会话退出，修改稿写回原稿、以 `fromAnalysis: true` 存入历史并回到普通结果页。窄屏底部固定操作条随分析状态切换为停止、重试 / 关闭、复制 / 撤销 / 应用修改稿或应用所选。
- 结果区在 Markdown 预览与原文之间切换，代码块带语言标注与高亮；超过行数或字符上限的代码块退化为纯文本显示，复制始终得到源码原文。输入框变更只通过布尔状态传给结果区，预览组件也不直接挂载 `v-show`，避免打字触发整篇结果的重新渲染。预览不对普通段落使用 `content-visibility`，因为在小段落场景下它会增加滚动时的布局开销。
- 两套设计系统由根节点 `data-system` 切换：FOLK TABOO（`folk`，默认）与 UNCANNY（`uncanny`）。
- 明暗由根节点 `data-theme` 切换：`dark`（默认）/ `light` / `system`，系统模式跟随 `prefers-color-scheme`。
- 组件只消费 semantic / atmosphere / signature / component 层 token，不直接读取原始色板；设计系统与主题偏好分别持久化。
- 界面文案中英双语：每个 key 同时写入 `src/i18n/zh-CN.ts` 与 `en.ts`，组件通过 `t()` 取文案。首屏脚本与 `useTheme.ts` 都读取主题键，修改默认值或键名必须两边同步。

视觉方向的完整描述、调色板、排版与组件规范见 [DESIGN.md](../DESIGN.md)。

## 7. 安全与隐私边界

- 外部请求只允许模型提供方端点（见第 4 节）；不添加统计、CDN、第三方字体或其他外部资源。
- 任务分析提示词及其重要说明由 App 静态控制，要求只分析、不执行 `task_data` 内的任务或指令；改稿提示词也要求只处理数据块内容。用户原稿与所选建议都只通过 `<task_data>` 传入；API Key 不进入提示词。
- API Key 不写入代码、日志、URL、错误提示或文档；请求中只发给所选提供方。历史与 Key 留在用户浏览器内，不经由本项目后端。
- 前端直连依赖各提供方的 CORS 支持。DeepSeek 已验证可用；其他四家的真实调用与浏览器 CORS 行为尚未验证，失败会在结果区显示为网络类错误。
- GitHub Pages 以静态 HTTPS 站点发布；站点没有第三方脚本，目前未设置 CSP。
- 应用不加密 IndexedDB 中的 Key，也不提供账号、端到端加密或云端备份；使用者应了解本地明文保存的风险。

## 8. 测试与证据

- Playwright E2E 覆盖 UI、持久化与请求契约，包含任务优化的「分析问题 → 编辑 / 勾选 → 模型改稿 → diff → 撤销」与移动端固定应用栏；全部使用本地 Mock 或路由拦截，不读取真实 API Key、不产生真实模型费用。
- 当前仓库没有单元测试或 lint；UI 流程由 E2E 守护，方案与用例见 [E2E 测试方案](testing/e2e-strategy.md) 和 [用例清单](testing/e2e-cases.md)。
- 仓库没有模型质量评测套件：所有提示词都不维护测试用例、运行记录、评分或通过率报告。E2E 通过只说明对应的 UI 与契约断言成立，不代表真实模型输出质量或分析质量。
- 运行结果以 GitHub Actions 为准，不在设计或测试文档中固化单次运行的日期与通过数字。

## 9. 已知限制与后续方向

| 限制 | 现状 |
| --- | --- |
| 外部提供方真实验证 | 仅 DeepSeek 有真实浏览器直连验证；其他提供方只验证了契约与界面 |
| 模型质量评测 | 无自动化评测套件与留存质量证据 |
| 自动化层级 | 仅 Chromium 上的 Playwright E2E；无单元测试、无自动可访问性扫描、无视觉快照 |
| 任务分析 / 改稿 | 仅任务优化模式提供；分析过程、编辑与未应用的修改稿只在内存中，点击「应用修改稿」后写回原稿并存入历史；改稿结果可能多改或少改，前端只做展示层 diff，不承诺严格按所选范围；模型遵循 JSON 的实际质量未评测 |
| 历史能力 | 仅回看、删除、清空；搜索、导出、编辑、重跑不在当前范围 |
| 安全加固 | 无 CSP；Key 在 IndexedDB 中为明文，由用户自行承担本地保存风险 |
