# 小炉子

基于自定义 Prompt 的提示词优化器：输入原始提示词，调用所选模型（DeepSeek-Flash、OpenAI、Anthropic、Qwen 或 Kimi）优化，左右对照原稿与优化稿，并把每次成功结果保存在浏览器本地。任务优化模式下还可先「分析问题」：模型按严重程度给出问题、影响与可编辑建议，用户勾选后由模型改出一份临时修改稿。

- 纯前端：Vue 3 + Vite + TypeScript，无后端。
- 本地存储：Dexie 4 / IndexedDB，存历史与设置。
- 模型：`deepseek-flash`、OpenAI、Anthropic、Qwen、Kimi（除 DeepSeek 外模型 ID 均可在设置中修改）；可扩展的 `ModelProvider` 接口；离线 Mock。
- 流式：SSE 逐块返回；开启深度思考且模型返回思考过程时，思考先流出，优化稿随后逐字出现，结束后折叠留档。
- 任务分析与改稿：仅任务优化模式提供；分析返回结构化问题卡片（关键 / 重要 / 次要），建议可编辑；应用由模型按所选建议改稿，结果页高亮与原文的差异。分析与修改稿只在内存中，不写历史。
- 主题：暗色（默认）/ 亮色 / 跟随系统；设计系统：FOLK TABOO（默认）/ UNCANNY 可切换；语言：中文 / English。
- 视觉方向：FOLK TABOO / 中式民俗禁忌为默认签名（宋体标题、旧纸层级、朱砂印记）；UNCANNY / 诡异感为第二套体系（冷灰绿、苍白强调、错位刻线、低频氛围），两套共用同一组件与 token 词汇。
- 设计系统：token 见 `src/styles/tokens.css`，组件、材质与两套体系切换见[线上设计系统](https://tigereat.github.io/tiny-prompt-stove/design-system.html)（本地运行 `pnpm dev` 后也可访问 `/design-system.html`）。
- 公网访问：<https://tigereat.github.io/tiny-prompt-stove/>（GitHub Pages，推送版本 Tag 后经全量 E2E 门禁发布）。

## 运行

需要 Node 22.12+、pnpm 10。

```bash
pnpm install
pnpm dev
```

打开 http://127.0.0.1:5176/ 。

其他脚本：

```bash
pnpm build      # vue-tsc --noEmit && vite build
pnpm preview    # 静态构建预览，http://127.0.0.1:4173/
pnpm typecheck  # vue-tsc --noEmit
pnpm test:e2e:install    # 首次安装 Playwright Chromium
pnpm test:e2e:smoke      # 3 条冒烟（离线 Mock，不需要 Key）
pnpm test:e2e:critical   # PR 门禁：冒烟 + @p0，共 13 条
pnpm test:e2e            # 全量 54 条（桌面 + 移动）
pnpm test:e2e:preview    # 先构建，再对生产预览跑全量
```

## GitHub Pages 部署

- 线上地址：<https://tigereat.github.io/tiny-prompt-stove/>。
- `.github/workflows/deploy-pages.yml` 只在推送 `v*.*.*` 版本 Tag 时触发部署；手动运行（`workflow_dispatch`）也必须指向 Tag。触发后调用 `.github/workflows/e2e.yml` 跑全量 E2E，同时构建；两者都通过后才发布 `dist/`，E2E 失败则不上线。只推 `master` 不会发布。
- 项目站点挂在 `/tiny-prompt-stove/` 下，工作流用 `VITE_BASE_PATH=/tiny-prompt-stove/` 执行 `pnpm build`；本地构建默认仍为根路径，不影响 dev、preview 与 E2E。
- Pages 的 Source 已设为 GitHub Actions；无需 `gh-pages` 分支。
- 发版：在要发布的提交上打版本 Tag 并推送，例如 `git tag -a v0.2.0 -m "v0.2.0"`、`git push origin v0.2.0`；已有 Tag 不会追溯触发。手动部署或回滚时，所选 Ref 必须是 Tag 且该 Tag 的提交包含带门禁的工作流，例如 `gh workflow run deploy-pages.yml --ref v0.2.0`；选择分支运行不会部署。

## 自动化测试（Playwright E2E）

以 Playwright 覆盖“输入 → 优化 → 结果 → 历史”闭环，以及任务优化模式下的“分析问题 → 编辑 / 勾选建议 → 模型改稿 → diff 核对 → 撤销”，共 54 条：冒烟 3、关键业务 18、回归 33；桌面 1440×900 与移动 390×844 两个项目。

- 全部走本地 Mock 或路由拦截，不读取真实 API Key、不请求 DeepSeek / OpenAI / Anthropic / Qwen / Kimi、不产生费用。
- CI 见 `.github/workflows/e2e.yml`：PR 跑 13 条 critical；`master` 推送、每日 02:00（北京时间）与手动触发跑全量；版本 Tag 推送时由 `deploy-pages.yml` 调用同一工作流跑全量，并作为发布门禁。产物保留 14 天。
- 方案、优先级、环境、数据与维护制度见[E2E 测试方案](docs/testing/e2e-strategy.md)，逐条清单见[用例清单](docs/testing/e2e-cases.md)，代码说明见 [tests/e2e/README.md](tests/e2e/README.md)。
- E2E 只验证 UI、持久化与请求契约，不评价模型输出质量；仓库当前没有模型质量评测套件。

## 使用

1. 右上角状态胶囊或齿轮打开设置。
2. 选择 `DeepSeek-Flash`、`OpenAI`、`Anthropic`、`Qwen` 或 `Kimi` 并填写各自的 API Key（“记住 Key”默认勾选，各提供方分别保存）；除 DeepSeek 外还可填写 API 模型 ID。或选择“离线 Mock”免 Key 演示。
3. 可选开启“深度思考”（更慢；模型返回思考过程时结果区会显示并随历史保存；OpenAI 当前不返回思考过程，开关不可用）。
4. 左侧顶部先选「表达优化」或「任务优化」，粘贴提示词，点击“优化”或按 `⌘/Ctrl + Enter`；右侧实时流出思考过程与优化稿（可在 Markdown 预览与原始文本间切换），完成后可复制、展开折叠的思考过程；成功结果自动写入历史，并记录所用提示词版本（`promptId` / `promptVersion`）。
5. 在「任务优化」模式下点击“分析问题”：模型返回问题卡片（严重程度、问题、影响、可编辑建议）。修改建议、勾选要应用的条目后点击“应用所选”，由模型按所选建议改稿；结果以 diff 标出与原文的差异，可复制或撤销应用后重新选择。分析、修改稿和编辑均不写历史，刷新或关闭后不保留。
6. 顶栏切换设计系统（宽屏）、主题/语言；移动端可在设置里切换主题/语言。历史在桌面右侧，平板/手机点顶栏历史图标打开。

Mock 输出是本地合成结果，界面会以“离线 Mock”标识，不会伪装成真实模型结果。

## 自定义提示词

提示词均在 `src/prompts/optimizer.ts`，按冻结版本注册在 `PROMPT_VERSIONS`：

- **表达优化版**：只改善措辞、术语与结构，不改变任务本身。
- **任务优化版**（2026-12-06 接入）：补足背景、条件、要求与约束，帮助模型更完整地完成任务。
- **任务分析版**：使用「提示词问题分析助手」系统提示词与 `TASK_ANALYZER_IMPORTANT_NOTES`；只输出 `problems[]` JSON（`severity` / `problem` / `impact` / `suggestion`），不执行提示词中的任务。这两段正文按提供内容原样冻结。
- **任务改稿版**：`TASK_REVISION_SYSTEM_PROMPT` / `TASK_REVISION_IMPORTANT_NOTES`（2026-12-22 项目方调整）；接收原稿与用户勾选、编辑后的建议，只输出修改后的完整提示词。用户原稿与所选建议都只进入 `<task_data>` 数据块。

所有提示词都由 `buildOptimizerUserContent()` 组装「固定说明 + `<task_data>` 信封」；改稿阶段的 `<task_data>` 内是含 `original_prompt` 与 `selected_suggestions` 的 JSON。分析结果与修改稿不进入历史，因此不写历史版本字段。

提示词按版本冻结：`PROMPT_VERSIONS` 保存不可变的版本条目，`ACTIVE_PROMPT_REFS` 指向当前生效版本。要改提示词，新增版本常量与注册项，再切换当前指针；不要修改已发布版本的正文。结果与历史项显示所用提示词版本；v3 之前的旧历史没有记录版本，会显示为未记录而不是猜测 `1.0.0`。

提示词质量不在当前测试范围内：仓库没有模型质量评测套件，也不提供评分或通过率。

## 安全与边界

- API Key 按提供方分别保存在本机浏览器 IndexedDB 的 `settings` 中；不加密；UI 明确提示。关闭“记住 Key”时删除该提供方已存 Key。
- 外部请求只指向模型提供方端点：`https://api.deepseek.com/chat/completions`、`https://api.openai.com/v1/chat/completions`、`https://api.anthropic.com/v1/messages`、`https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1/chat/completions`、`https://api.moonshot.cn/v1/chat/completions`；请求只包含你的提示词、所选建议等完成任务所需的数据，无访问统计脚本、无 CDN、无第三方字体。
- 前端直连这些端点依赖各自 CORS 支持；DeepSeek 已实测可用，OpenAI / Anthropic / Qwen / Kimi 的浏览器直连在本次交付中未做真实调用验证，E2E 只验证请求契约。GitHub Pages 提供 HTTPS；站点没有第三方脚本，目前未设置 CSP。
- 不做历史搜索/导出、提示词编辑或产品内提示词版本切换界面；结果区支持 Markdown 预览与原文切换，复制始终得到原文。

## 文档

- [产品说明](PRODUCT.md)
- [架构与设计说明](docs/design.md)
- [视觉系统](DESIGN.md)
- [任务分析 v1 线框图](docs/analysis-v1-wireframe.html)
- [早期交互线框图（2026-12-14 前的旧视觉，已归档）](docs/wireframe.html)
- [E2E 测试方案与维护制度](docs/testing/e2e-strategy.md)
- [E2E 用例清单](docs/testing/e2e-cases.md)
- [E2E 代码说明](tests/e2e/README.md)
