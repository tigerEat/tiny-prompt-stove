# E2E 测试代码说明

面向开发者的快速上手。测试范围、优先级、CI 与维护制度见
[docs/testing/e2e-strategy.md](../../docs/testing/e2e-strategy.md)，逐条用例清单见
[docs/testing/e2e-cases.md](../../docs/testing/e2e-cases.md)。

## 快速开始

```bash
pnpm install
pnpm test:e2e:install       # 首次安装 Chromium
pnpm dev                    # 可选：手动起开发服务器
pnpm test:e2e:smoke         # 冒烟：3 条，几秒
pnpm test:e2e:critical      # PR 门禁：@smoke + @p0
pnpm test:e2e               # 全量：桌面 + 移动，56 条
pnpm test:e2e:preview       # 对生产构建跑全量（先 build）
pnpm test:e2e:report        # 打开 HTML 报告
```

默认自动启动 Vite 开发服务器（127.0.0.1:5176）；已有服务会复用。
不想被托管服务器接管时设置 `E2E_BASE_URL`。本地默认 4 个 worker，CI 2 个；
CI 失败重试 1 次，本地不重试。

## 目录

```text
tests/e2e/
├── data/test-data.ts            # 测试输入、固定 Key、期望文案
├── fixtures/test.ts             # app / api fixture、网络隔离、页面异常守卫
├── pages/                       # 页面对象：组件级定位与动作
│   ├── app.page.ts
│   ├── settings.dialog.ts
│   └── history.panel.ts
├── support/
│   ├── deepseek-mock.ts         # DeepSeek 路由 mock + 请求捕获
│   ├── provider-mock.ts         # OpenAI-compatible / Anthropic SSE 与非流式 JSON mock + 请求捕获
│   └── storage.ts               # IndexedDB / localStorage 造数与读取
└── specs/
    ├── smoke/                   # @smoke
    ├── business/                # @business
    └── regression/              # @regression（含 mobile.spec.ts）
```

`playwright.config.ts` 在仓库根目录：桌面项目 1440×900，移动项目 390×844
仅匹配 `mobile.spec.ts`。

## 写一条新用例

1. **先定 ID 与套件**：冒烟 `SMK-nn`、业务 `FLOW-nn`、回归 `REG-nn`；按优先级加
   `@p0` / `@p1` / `@p2` 标签。
2. **选文件**：`specs/<suite>/<feature>.spec.ts`。同一功能的增删改放进已有文件，
   不新建“杂项”文件。
3. **复用页面对象**：先在 `pages/` 补定位或动作，不要在 spec 里堆 CSS 选择器。
4. **准备数据**：
   - 偏好确定性离线 Mock（`settings: { modelId: 'mock' }`）；
   - 需要验证真实请求契约时才用 `api.success()` / `api.sequence()`（DeepSeek）或
     `ProviderMock.success`（OpenAI / Anthropic / Qwen / Kimi）；
   - 需要历史/设置初始态时用 `seedAppState(page, {...})`，它会清空并重建存储后 reload。
5. **写断言**：标题用 `[REG-xx] 中文行为`；至少断言用户可见结果，必要时补
   IndexedDB / 请求体断言。测试必须可单独运行，不依赖其他用例的执行顺序。

## 定位规约

- 所有稳定控件通过 `data-testid` 定位（`page.getByTestId` / 页面对象封装）。
- 文本只用于断言，不用于定位控件；切语言后测试仍应可跑。
- 历史列表统一由 `history-dialog` 限定作用域（原 `history-rail` 已移除）；先通过页面对象打开抽屉，再在抽屉内断言。
- 不用 `waitForTimeout`；用 web-first `expect`。需要构造加载态时优先让 Mock 延迟，
  由 UI 状态驱动。

## 数据规约

- 禁止真实 API Key、真实用户数据、真实 DeepSeek / OpenAI / Anthropic / Qwen / Kimi 调用。
- `DEEPSEEK.apiKey` 只是格式合法的假值，不会离开浏览器。
- 测试输入统一加 `E2E` 前缀，便于定位残留。
- `seedAppState` 使用原生 IndexedDB 版本 30（Dexie schema v3 × 10）；传
  `legacyV2: true` 时改用版本 20（schema v2），由应用触发 v3 升级迁移。改
  `src/db/database.ts` 的 schema 时，同步改 `support/storage.ts` 与断言数据。

## 调试

```bash
pnpm exec playwright test tests/e2e/specs/regression/input.spec.ts --headed
pnpm exec playwright test --grep "REG-04" --debug
pnpm exec playwright show-trace test-results/artifacts/<case>/trace.zip
```

失败时查看 `test-results/artifacts/` 下的截图与 trace；
HTML 报告在 `playwright-report/index.html`。CI 会把两者作为构建产物上传。
