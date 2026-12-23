# 小炉子 — Playwright E2E 测试方案

- 现状：Playwright 1.65、56 条用例、桌面 + 移动两个项目。
- 用例代码：[tests/e2e](../../tests/e2e/README.md)
- 逐条用例清单：[e2e-cases.md](e2e-cases.md)
- 配置文件：[playwright.config.ts](../../playwright.config.ts)
- CI：[.github/workflows/e2e.yml](../../.github/workflows/e2e.yml)
- 最新运行结果以 [GitHub Actions](https://github.com/tigerEat/tiny-prompt-stove/actions) 为准；本文档只记录测试设计与维护规则，不固化单次运行结果。

## 1. 目标与边界

### 1.1 目标

用浏览器级自动化守住“输入 → 优化 → 结果 → 历史”的核心闭环，并在每次改动后回答三个问题：

1. 首次打开、关键控件与空状态是否还在？
2. 用户能否用离线 Mock、DeepSeek、OpenAI、Anthropic、Qwen 与 Kimi 通道完成一次成功优化，并把结果正确落库、回放、删除？
3. 设置、语言、主题、响应式与错误分支是否仍按产品约定工作？

### 1.2 与模型质量验收的分工

| 层 | 工具 | 回答的问题 | 是否本次范围 |
| --- | --- | --- | --- |
| UI E2E | Playwright | 用户旅程、持久化、请求契约、错误呈现是否可用 | 是 |
| 模型质量验收 | 暂无 | 真实模型输出是否达到提示词质量目标 | 否，仓库当前无验收套件 |
| 单元/集成 | 暂无 | 纯函数、composable、DB 迁移的细粒度行为 | 否，列后续演进 |

E2E 不调用真实 DeepSeek / OpenAI / Anthropic / Qwen / Kimi，也不判分模型输出质量；仓库当前没有表达优化版或任务优化版的模型质量评测套件。UI 测试通过不代表模型输出质量通过。

### 1.3 明确不做

- 不验证真实模型质量、真实 API Key、真实账户余额或 DeepSeek / OpenAI / Anthropic / Qwen / Kimi 服务可用性。
- 不做跨浏览器矩阵（当前只跑 Chromium）；不做视觉像素对比、性能压测、安全扫描。
- 不覆盖未实现能力：历史搜索/导出/编辑/重跑、公网部署。
- 不替代人工验收：视觉方向、文案语气、模型质量仍需人工判断。

## 2. 测试范围与优先级

### 2.1 风险驱动范围

| 风险 | 失败影响 | 覆盖用例 |
| --- | --- | --- |
| 核心闭环断开 | 产品不可用 | SMK-02、FLOW-01、FLOW-03、FLOW-08 |
| 历史/设置持久化丢失 | 用户数据丢失 | SMK-02、FLOW-05、FLOW-07、FLOW-08 |
| DeepSeek 请求契约漂移 | 真实调用失败或越权 | FLOW-01 |
| OpenAI / Anthropic / Qwen / Kimi 配置或请求契约漂移 | 新提供方调用失败或 Key 发错位置 | FLOW-11～FLOW-14、FLOW-19 |
| 错误被静默吞掉 | 用户无从恢复 | FLOW-02、REG-30～REG-39 |
| 历史状态错乱 | 误以为已保存 | FLOW-02、FLOW-03、FLOW-05、REG-04、REG-11 |
| Key / 数据泄露 | 隐私与信任 | FLOW-01、FLOW-08、FLOW-11～FLOW-14、全局网络隔离 |
| i18n/主题/响应式回退 | 可访问性与演示失败 | SMK-03、REG-22、REG-23、REG-50～REG-52 |
| 本地存储不可用 | 白屏或数据假成功 | REG-60 |
| 任务分析 / 改稿契约漂移或选集错乱 | 非法 JSON 被渲染、未选建议被发送、编辑或选择丢失 | FLOW-15～FLOW-20、REG-55 |

### 2.2 优先级定义

| 优先级 | 定义 | 门禁 | 当前数量 |
| --- | --- | --- | --- |
| P0 | 核心闭环、数据安全、关键设置；失败即阻断交付 | PR 门禁（`@smoke` + `@p0`） | 15 |
| P1 | 重要回归与常用分支；失败需在合并前或当晚修复 | master、nightly、发布前 | 33 |
| P2 | 低频边界、容错与可维护性；允许夜间发现 | nightly、发布前 | 8 |

标签与优先级同时存在：`@smoke` 是最小快速集，`@p0` 是业务阻断级；PR 门禁取并集。

### 2.3 套件矩阵

| 套件 | 标签 | 用例数 | 内容 | 何时跑 |
| --- | --- | --- | --- | --- |
| 冒烟 | `@smoke` | 3 | 首屏、Mock 闭环与刷新留存、语言/主题 | 每次 PR、每次本地改动 |
| 关键业务 | `@business` | 20 | DeepSeek 契约、OpenAI / Anthropic / Qwen / Kimi 配置与请求契约、流式呈现、失败重试、取消、任务模式、任务分析 / 选择性模型改稿（含 Anthropic 非流式 JSON 契约与不阻断工作区）、历史、Key 生命周期、设置持久化 | PR 的 P0 子集；master/nightly 全量 |
| 回归 | `@regression` | 33 | 输入、结果状态、Markdown 预览、代码块高亮/嵌套复制、设置、错误映射、英文/主题、移动端、双栏宽度、存储降级 | master/nightly、发布前 |
| 全量 | 无 | 56 | 桌面 52 + 移动 4 | master、nightly、发布前 |

## 3. 用例组织与命名规范

### 3.1 目录结构

```text
tests/e2e/
├── data/test-data.ts          # 固定输入、假 Key、期望 UI 文案
├── fixtures/test.ts           # app / api fixture，网络与页面异常守卫
├── pages/                     # 组件级页面对象
├── support/                   # Mock、IndexedDB 造数
└── specs/
    ├── smoke/
    ├── business/
    └── regression/
```

### 3.2 编号与标题

| 前缀 | 套件 | 示例 |
| --- | --- | --- |
| `SMK-nn` | 冒烟 | `[SMK-01] 首屏加载并展示核心工作区` |
| `FLOW-nn` | 关键业务 | `[FLOW-01] DeepSeek 请求契约、成功结果与思考过程` |
| `REG-nn` | 回归 | `[REG-30] HTTP 401 映射为 Key 无效并可打开设置` |

- 测试标题统一 `[ID] 中文行为描述`，描述用户可观察的结果，不写实现细节。
- `describe` 标题用 `[套件] 中文主题`，不重复用例编号。
- 一个测试只验证一个主要行为；流程过长时拆成多个独立用例，不靠执行顺序串联。
- 用例编号一经分配不复用；删除用例时在维护记录中保留编号与原因。

### 3.3 文件命名

- 测试文件：`specs/<suite>/<feature>.spec.ts`，kebab-case，例如 `settings.spec.ts`、`optimize-deepseek.spec.ts`。
- 页面对象：`pages/<component>.page.ts`。
- 工具：`support/<purpose>.ts`。
- 同一功能的用例优先追加到既有文件，避免按人/按日期建“杂项”文件。

### 3.4 标签

- `@smoke`：3 条以内，PR 必跑，目标 ≤ 10 秒。
- `@business` + `@p0` / `@p1`：关键业务流。
- `@regression` + `@p1` / `@p2`：回归与边界。
- 过滤命令：`playwright test --grep @smoke`、`--grep "@smoke|@p0"`。

### 3.5 分层与选择器契约

| 层 | 职责 | 禁止 |
| --- | --- | --- |
| spec | 描述用户旅程、断言业务结果 | 堆 CSS/XPath、直接开 IndexedDB（走 helper） |
| page object | 维护 `data-testid`、组件动作、作用域 | 断言业务文案（除路径断言外） |
| fixture | 网络隔离、页面异常守卫、注入 `app` / `api` | 写具体业务断言 |
| support | IndexedDB 造数、API mock、请求捕获 | 依赖页面对象 |

- 稳定控件一律通过 `data-testid` 定位；组件重构时只改页面对象。
- 文案只用于**断言**，不用于定位；中英文切换后定位仍成立。
- 历史列表统一由 `history-dialog` 作用域限定（原 `history-rail` 已移除）；先通过页面对象打开抽屉，再在抽屉内断言。
- 新增/删除 `data-testid` 视为测试契约变更，必须同一 PR 更新页面对象。

## 4. 运行环境与测试数据

### 4.1 环境矩阵

| 环境 | 启动方式 | URL | 用途 |
| --- | --- | --- | --- |
| dev | Playwright 自动执行 `vite` | `127.0.0.1:5176` | 本地快速反馈（默认） |
| preview | 先 `pnpm build`，再 `E2E_SERVER=preview` | `127.0.0.1:4173` | CI 与发布前验证生产构建 |
| external | 设置 `E2E_BASE_URL` | 自定义 | 调试已运行的部署；不接管服务器 |

固定条件：Node 22.12+、pnpm 10、Playwright 1.65、Chromium；`locale=zh-CN`、
`timezone=Asia/Shanghai`、`colorScheme=dark`；桌面 1440×900，移动 390×844。

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `E2E_SERVER` | `dev` | `dev` / `preview` |
| `E2E_PORT` | dev `5176`、preview `4173` | 托管服务器端口 |
| `E2E_BASE_URL` | 空 | 设置后禁用托管服务器 |

### 4.2 隔离、确定性与安全

- 每个用例使用全新的浏览器 context：IndexedDB、localStorage、Cookie 天然隔离，无需全局清理。
- 固定语言/时区/配色，避免 CI 机器语言与本地时区导致文案、时间、主题漂移。
- `externalRequests` fixture 阻断一切非本地请求；未 mock 的外部请求会失败并在 teardown 报错。
- `DeepSeekMock` 处理 CORS preflight，捕获请求体；测试不持有真实 Key，不产生真实费用。
- `pageErrors` fixture 收集未捕获异常并在 teardown 失败，防止“页面白屏但测试继续点”。
- 不写 `waitForTimeout`；加载态由 Mock 延迟 + UI 状态驱动，等待用 web-first 断言。

### 4.3 测试数据分层

| 层 | 位置 | 内容 | 规则 |
| --- | --- | --- | --- |
| 静态输入 | `data/test-data.ts` | Prompt、假 Key、期望文案 | 统一 `E2E` 前缀；短小可读 |
| 初始存储 | `support/storage.ts` | 设置、历史、localStorage | `seedAppState` 清空重建后 reload |
| 模型响应 | `support/deepseek-mock.ts` | 成功（优化为 SSE 分块帧，分析与改稿为请求 `stream: false` 时的 JSON 消息）、失败、延迟、空结果、截断、流中错误帧 | 按调用顺序排队；最后一条可重复 |
| 运行环境 | Playwright context | 语言、时区、视口、权限 | 在 config / `test.use` 固定 |

- 初始态：DeepSeek、无 Key、无历史、暗色、中文（除非用例显式造数）。
- 历史时间戳固定为 `1_700_000_*`，避免“今天”造成断言漂移。
- `seedAppState` 默认用原生 IndexedDB 打开版本 30（Dexie schema v3 × 10）；传
  `legacyV2` 时打开版本 20（schema v2），用于验证 v3 升级迁移。修改
  `src/db/database.ts` 的 schema 时，必须在同一 PR 更新 helper 与迁移断言。
- 禁止真实用户数据、生产 Key、真实 DeepSeek 调用；发现泄露立即删除并轮换。

## 5. 执行入口与结果报告

### 5.1 命令

| 命令 | 作用 |
| --- | --- |
| `pnpm test:e2e:install` | 安装 Chromium（首次） |
| `pnpm test:e2e:smoke` | 3 条冒烟 |
| `pnpm test:e2e:critical` | PR 门禁：`@smoke` + `@p0`，15 条 |
| `pnpm test:e2e:business` | 20 条关键业务 |
| `pnpm test:e2e:regression` | 33 条回归（含移动端） |
| `pnpm test:e2e` | 全量 56 条 |
| `pnpm test:e2e:preview` | build 后对生产构建跑全量 |
| `pnpm test:e2e:ui` / `:headed` | UI 模式 / 有头调试 |
| `pnpm test:e2e:report` | 打开 HTML 报告 |
| `pnpm typecheck:e2e` | 测试代码 TypeScript 检查 |

退出码：全通过为 0；有用例失败、超时或 `forbidOnly` 触发为 1。

### 5.2 报告与产物

| 产物 | 路径 | 用途 |
| --- | --- | --- |
| HTML 报告 | `playwright-report/index.html` | 交互查看步骤、失败上下文、附件 |
| JUnit XML | `test-results/junit.xml` | CI 测试面板 / 质量看板 |
| trace | `test-results/artifacts/<case>/trace.zip` | 失败回放（保留所有动作与网络） |
| 截图 | `test-results/artifacts/<case>/test-failed-*.png` | 快速判断 UI 状态 |
| 列表日志 | 终端 | 本地即时反馈 |

重试策略：本地 0 次；CI 1 次。失败时先看 trace，再判断是产品回归、用例脆弱还是环境问题；严禁用提高 retries 掩盖问题。

## 6. 持续集成接入

### 6.1 工作流

`.github/workflows/e2e.yml`（可被发布流程以 `workflow_call` 复用）：

| 触发 | 套件 | 目标 |
| --- | --- | --- |
| `pull_request` → `master` | `pnpm test:e2e:critical`（15 条） | 阻断核心回归，目标 ≤ 3 分钟 |
| `push` → `master` | 全量 56 条 | 合并后回归（不发布） |
| 版本 Tag `v*.*.*` 推送（由 `deploy-pages.yml` 调用） | 全量 56 条 | 发布门禁；失败则阻止 Pages 发布 |
| 每日 18:00 UTC（02:00 北京） | 全量 56 条 | 夜间回归与 Flake 观察 |
| `workflow_dispatch` | 全量 56 条 | 手动验证 |

步骤：checkout → pnpm/Node 22 → `pnpm install --frozen-lockfile` → 缓存并安装
Chromium → `pnpm typecheck:e2e` → `pnpm build` → 按事件运行套件 → 上传
`playwright-report/` 与 `test-results/`（保留 14 天）。无任何 Secrets；不访问真实模型。

### 6.2 接入建议

- 在 GitHub 分支保护中把 `E2E / Playwright Chromium` 设为 required check。
- 只允许 `pnpm-lock.yaml` 变更时更新浏览器缓存 key；缓存失效时回退安装。
- 并发使用 `concurrency` 取消同一 ref 的旧运行，避免重复占资源。
- 发布前额外执行 `pnpm build && E2E_SERVER=preview pnpm test:e2e`（或 `pnpm test:e2e:preview`）；推送版本 Tag 时 `deploy-pages.yml` 已调用本工作流作为发布前置门禁。
- 非 GitHub CI 可复用同一组命令；关键是“安装 Chromium + build + preview + 上传产物”四步。

## 7. 维护方案

### 7.1 归属与完成定义

- E2E 套件随功能改动同步维护；改动 UI/流程的 PR 必须同时更新受影响的用例。
- 合并前最低要求：`pnpm build`、`pnpm typecheck:e2e`、`pnpm test:e2e:critical` 全部通过。
- 涉及历史、存储、请求契约的改动：加上对应 `@business` / `@regression` 全量。

### 7.2 变更触发器

| 变更 | 必做 |
| --- | --- |
| 新增/修改用户流程 | 更新/新增 `FLOW` 用例与页面对象；更新用例清单 |
| 修改 `data-testid` | 同 PR 更新页面对象；否则视为破坏测试契约 |
| 修改文案 / i18n key | 同步 `data/test-data.ts` 的中英文断言；跑 `REG-23` |
| 修改 Dexie schema | 更新 `support/storage.ts` 的版本与 store；补持久化/迁移断言 |
| 修改 DeepSeek 请求 | 更新 `DeepSeekMock`、`FLOW-01` 契约断言 |
| 修改 OpenAI / Anthropic / Qwen / Kimi 请求 | 更新 `ProviderMock`、`FLOW-11`～`FLOW-14` 契约断言 |
| 修改断点/布局 | 更新 `mobile.spec.ts` 或新增视口用例 |
| 修改错误映射 | 更新 `REG-30～REG-39` 表格 |
| 新增外部请求 | 先确认符合产品安全边界，并同步更新网络守卫、Mock 与隐私说明 |

### 7.3 Flaky 处理

1. 保留失败 trace / JUnit，记录首次出现时间、频率、环境。
2. 本地复现：单 worker、`--repeat-each=5` 过滤该用例。
3. 定位为用例问题（等待、选择器、数据污染）→ 当个 PR 修复。
4. 定位为产品不稳定 → 阻断发布，先修产品。
5. 短期无法修 → `test.fixme` + issue 链接 + 到期日；禁止静默删除或无条件加 retry。
6. 目标：flake 率 < 2%；单条用例连续 3 次误报必须进入修复队列。

### 7.4 度量与回顾

下表是维护目标，不是当前实测结果；实际数据以 Actions 运行记录为准。

| 指标 | 目标 | 数据来源 |
| --- | --- | --- |
| PR 门禁通过率 | ≥ 99% | Actions |
| PR 门禁时长 | ≤ 3 分钟 | JUnit / Actions |
| 全量时长 | ≤ 10 分钟 | JUnit |
| Flake 率 | < 2% | 失败后重试通过数 / 总运行 |
| 逃逸缺陷 | 逐月下降 | 线上/人工验收问题反查 |

每季度回顾：删除长期无失败信号的重复用例、补齐新风险、复核优先级与 ID 连续性。

### 7.5 扩展指南

- **新流程**：分配 `FLOW-nn`，先在 `pages/` 补动作，再写独立 spec，最后更新
  `docs/testing/e2e-cases.md` 与套件矩阵。
- **新 Provider**：在 `support` 增加路由 mock；`FLOW` 补请求契约与错误映射；
  不允许真实出网。
- **新视口/浏览器**：在 `playwright.config.ts` 增加 project；移动用例保持
  `mobile.spec.ts` 命名约定。
- **新语言**：补 `UI` 数据与至少一条切换 + 刷新持久化断言。
- **视觉回归/可访问性**：作为下一阶段独立方案引入（见第 8 节），不与当前门禁混跑。

## 8. 已知限制与后续演进

| 限制 | 影响 | 建议 |
| --- | --- | --- |
| 仅 Chromium | 无法发现 Firefox/WebKit 差异 | 稳定后加 project，PR 仍只跑 Chromium |
| 无视觉快照 | 布局/颜色回归靠断言与人工 | 引入 `toHaveScreenshot`，先稳定字体与动画 |
| 无可访问性自动扫描 | 键盘/对比度依赖人工 | 引入 `@axe-core/playwright` 做关键页扫描 |
| 无真实模型调用 | 不验证 DeepSeek 可用性 | 保持独立 smoke + 手动/定时真实调用 |
| 无单元测试 | 纯函数、DB 迁移定位慢 | 为 `utils/`、`prompt` 组装、repository 补 Vitest |
| 无跨标签页测试 | 多标签并发未覆盖 | 如产品支持，再增 `BrowserContext` 多页用例 |

## 9. 快速开始

```bash
pnpm install
pnpm test:e2e:install
pnpm test:e2e:critical        # 15 条，先确认门禁
pnpm test:e2e                 # 56 条全量
pnpm test:e2e:preview         # 生产构建全量
pnpm test:e2e:report          # 查看 HTML 报告
```
