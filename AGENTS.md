# AGENTS.md

**小炉子** 是一个本地优先的提示词优化器：输入原始提示词，按「表达优化」或「任务优化」调用所选模型（DeepSeek-Flash、OpenAI、Anthropic、Qwen、Kimi 或离线 Mock）优化（SSE 流式），左右对照原稿与优化稿，结果可在 Markdown 预览与原文间切换，成功结果写入浏览器 IndexedDB。任务分析与改稿走同一提供方的非流式 JSON 响应（`stream: false`）。纯前端 Vue 3 + Vite + TypeScript，无后端、无账号，静态构建通过 GitHub Pages 发布。仓库没有单元测试或 lint；UI 由 Playwright E2E 与 GitHub Actions 守护；当前没有模型质量验收套件。范围锁定在单页优化闭环：历史搜索/导出/编辑/重跑在范围外。

## 命令

```bash
pnpm install
pnpm dev                # 本地开发，127.0.0.1:5176
pnpm build              # vue-tsc --noEmit && vite build，交付门禁
pnpm typecheck
pnpm typecheck:e2e      # E2E 代码类型检查
pnpm test:e2e:install   # 首次安装 Playwright Chromium
pnpm test:e2e:critical  # PR 门禁：@smoke + @p0（15 条）
pnpm test:e2e           # 全量 56 条；preview 用 pnpm test:e2e:preview
```

Node 22.12+ / pnpm 10。改完至少让 `pnpm build` 通过；UI 或流程改动加跑
`pnpm typecheck:e2e` 与 `pnpm test:e2e:critical`；PR 的 CI 会跑同一门禁。

## 接缝

- **模型**：`src/providers/`。新模型实现 `ModelProvider` 并注册到 `registry.ts`；网络请求只发生在 `providers/` 内（OpenAI-compatible 提供方共用 `chat-completions-core.ts`，各提供方的 `*-core.ts` 固定端点与专有请求字段），组件和 composable 不直接 `fetch`。
- **提示词**：`src/prompts/optimizer.ts` 是公共接缝（类型、注册表、当前指针与用户消息信封），正文按版本冻结在 `src/prompts/versions/<提示词>-<版本>.ts`，每个版本一个模块。`PROMPT_VERSIONS` 登记全部版本，`ACTIVE_PROMPT_REFS` 指向当前版本，App 只通过 `PROMPT_VARIANTS` 读取；每个版本的正文只在该版本模块中定义一次。升版本必须新增版本模块与注册条目并切换指针，不改旧版本正文与元数据。
- **存储**：`src/db/`。Dexie schema 与升级只在 `database.ts` 改，历史和设置的读写走 `repository.ts`，组件不直接开表。
- **界面**：`src/components/` + `src/composables/`；样式 token 在 `src/styles/tokens.css`。

## 规则

1. **原文逐字保留。** `TASK_ENHANCER_SYSTEM_PROMPT`（位于 `src/prompts/versions/task-1.0.0.ts`）的空行、标点、措辞都不动；已注册的提示词版本（`src/prompts/versions/`）都是冻结文本，正文里的“版本”行不属于应用版本号。两个提示词版本都没有验收套件与质量证据，不得声称通过或引用不存在的分数。
2. **用户输入只进 `<task_data>`。** system prompt 和「重要说明」是 App 控制的静态文本，不拼接用户输入；信封统一由 `buildOptimizerUserContent()` 组装。
3. **界面文案中英双语。** 每个 key 同时写进 `src/i18n/zh-CN.ts` 与 `en.ts`，组件里用 `t()`；语言切换器里的「中 / EN」「中文」是仅有的例外。
4. **颜色只走 token。** SFC 里写 `var(--…)`，不写裸 hex；两套设计系统 FOLK TABOO（默认）与 UNCANNY 由根节点 `data-system` 切换，明暗由 `data-theme` 切换。组件只消费 semantic / atmosphere / signature / component 层，不直接读 `--folk-*` 或 `--uncanny-*` 原始值。`proof.system` 与 `proof.theme` 在 `index.html` 首屏脚本和 `useTheme.ts` 各读一份，改键或默认值要两边同步。
5. **历史只存成功结果。** 新历史记录必须写入所用的 `promptId` 与 `promptVersion`；旧记录缺失版本时保持未记录，不得补写成当前版本号。API Key 按 provider 分别保存，且只在「记住 Key」开启时明文存 IndexedDB。改 Dexie schema 必须新增 version 并写 `upgrade`，已发布的版本定义保持不动。
6. **外部请求只允许模型提供方端点**：`https://api.deepseek.com/chat/completions`、`https://api.openai.com/v1/chat/completions`、`https://api.anthropic.com/v1/messages`、`https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/chat/completions`、`https://api.moonshot.cn/v1/chat/completions`。不加统计、CDN、第三方字体；API Key 不进代码、日志、文档、报告或提交。
7. **依赖保持精简。** 不引入路由、状态库、UI 组件库；新增运行时依赖先问。
8. **语言**：产品与测试文档用中文，代码注释用英文。
9. **一次性产物不进 `docs/`。** 截图、运行/验收/评分报告、日志、临时导出等一次性产物不放进 `docs/`；`docs/` 只保留长期维护的设计与测试文档。

## 验证与证据

- **没有模型质量验收套件。** 表达优化版与任务优化版提示词均已接入产品，但仓库没有对应的测试用例、运行记录与评分；不得声称提示词质量“通过”。
- **新提供方没有质量验收。** OpenAI、Anthropic、Qwen 与 Kimi 只有设置、请求契约与流式呈现的 E2E（全部 Mock）；不得在真实运行与留存证据前写它们“通过”。
- **结论只来自真实证据。** 没有实际运行并留存当前证据就不写「通过」；不引用已移除的测试资产或旧分数。
- **Mock 不是证据。** 离线输出必须标为 Mock，不能当作模型结果或质量结论。
- **E2E 不等于模型质量。** Playwright 只验 UI、持久化与请求契约，全部使用 Mock，不调用真实模型；不得把 E2E 绿灯写成提示词验收通过。测试方案见 `docs/testing/e2e-strategy.md`。

## 事实来源

| 文件 | 何时读 |
| --- | --- |
| `PRODUCT.md` | 改产品范围、能力、品牌或安全边界前 |
| `DESIGN.md` | 改 UI、样式、主题前 |
| `docs/design.md` | 改架构、数据流、存储或错误处理前 |
| `docs/testing/e2e-strategy.md` | 改 UI 流程、选择器、存储或 CI 前 |
