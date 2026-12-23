# E2E 用例清单（v1 · 56 条）

- 方案与规范：[e2e-strategy.md](e2e-strategy.md)
- 代码：[tests/e2e](../../tests/e2e/README.md)
- 运行状态以 [GitHub Actions](https://github.com/tigerEat/tiny-prompt-stove/actions) 为准；本表只维护用例清单，不记录单次运行结果。
- 维护方式：用例增删改必须同步本表；ID 不复用。

## 统计

| 套件 | 数量 | 优先级 | 默认门禁 |
| --- | --- | --- | --- |
| 冒烟 `@smoke` | 3 | P0 | PR |
| 关键业务 `@business` | 20 | P0 × 12、P1 × 8 | PR（P0）、master/nightly |
| 回归 `@regression` | 33 | P1 × 25、P2 × 8 | master/nightly |
| 合计 | 56 | P0 × 15、P1 × 33、P2 × 8 | — |

## 冒烟测试（3）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| SMK-01 | P0 | `smoke/app-boot.spec.ts` | 首屏加载 | 标题、暗色主题、无 Key 状态、输入可编辑、优化禁用、空态、无第三栏、顶栏历史入口可见、打开抽屉后历史空态可见 |
| SMK-02 | P0 | `smoke/app-boot.spec.ts` | 离线 Mock 闭环 | 切 Mock → 输入 → 优化 → 结果与模式标记 → 保存成功 → 历史 1 条 → 刷新后仍在、结果为空白态 |
| SMK-03 | P0 | `smoke/app-boot.spec.ts` | 语言与主题 | 中→英、标题/lang 更新；dark→system→light；刷新后语言与主题保持 |

## 关键业务流程（20）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| FLOW-01 | P0 | `business/optimize-deepseek.spec.ts` | DeepSeek 请求契约 | `Authorization`、model、stream、thinking、messages 角色顺序（system / user）、`<task_data>` 原文、结果与思考过程、历史 R 标记 |
| FLOW-02 | P0 | `business/optimize-deepseek.spec.ts` | 失败→重试 | 500 错误文案与详情、失败不写历史、重试成功写 1 条、请求 2 次 |
| FLOW-03 | P0 | `business/optimize-deepseek.spec.ts` | 取消 | 首次取消回到空态且无历史；成功后再取消恢复上次结果，历史不重复 |
| FLOW-04 | P0 | `business/optimize-deepseek.spec.ts` | 任务优化 | 模式按钮状态、结果 chip“任务优化”、Mock 任务输出、历史“任务”标记、刷新后模式保持 |
| FLOW-05 | P1 | `business/history.spec.ts` | 历史操作 | 2 条排序与计数、点击回填/结果/meta/激活态、单条删除、清空取消、清空确认、空态 |
| FLOW-06 | P1 | `business/history.spec.ts` | 落库与复制 | IndexedDB 记录字段完整（含 `promptId` / `promptVersion` / `fromAnalysis`）；直接优化的记录不带分析标记；结果与历史显示提示词版本；复制按钮反馈；剪贴板内容与落库结果一致（兼容 CRLF） |
| FLOW-07 | P1 | `business/history.spec.ts` | 旧版本升级与刷新持久化 | v2 历史经 v5 升级保留、`promptId` 回填、`promptVersion` 保持未记录、`fromAnalysis: false`；v3 历史经 v4/v5 升级时仅 `task-revision` 记录为 `fromAnalysis: true` 并显示“分析”标记；v4 历史经 v5 升级时仅 `task-revision@1.1.0` 改记为 `1.0.0`，其他版本号与未记录状态保持；历史条目、Mock 模式、thinking 在刷新后保持 |
| FLOW-08 | P0 | `business/settings.spec.ts` | Key 生命周期 | DeepSeek 设置显示只读 API 地址、切到 Mock 隐藏地址、DeepSeek 缺 Key 校验、保存/记住/刷新回填、删除已存 Key、状态胶囊变化 |
| FLOW-09 | P0 | `business/settings.spec.ts` | 思考设置 | Mock 结果展示思考、历史 R、刷新后设置保持 |
| FLOW-10 | P1 | `business/streaming.spec.ts` | 流式呈现 | 请求未完成即显示“思考过程（实时）”与流式正文；加载文案随思考/生成切换；结束后 live 区消失、思考转折叠、结果落库 1 条 |
| FLOW-11 | P1 | `business/providers.spec.ts` | OpenAI 配置与契约 | 设置显示只读 API 地址与默认模型并可修改；思考开关禁用；请求 URL 与显示的地址一致；保存后请求带 Bearer、模型、system / user 消息与 `<task_data>`；结果与历史标注模型；刷新后 Key / 模型 / 记住状态保持 |
| FLOW-12 | P1 | `business/providers.spec.ts` | Anthropic 配置与契约 | 设置显示只读 API 地址与默认模型；请求 URL 与显示的地址一致；开启深度思考；请求带 `x-api-key`、版本头、直连头、system、user、`thinking` 与 `max_tokens`；思考流展示并进历史；刷新后 Key / 模型 / 思考保持 |
| FLOW-13 | P1 | `business/providers.spec.ts` | Qwen 配置与契约 | 设置显示只读 API 地址与默认模型并可修改；长地址完整显示；请求 URL 与显示的地址一致；开启深度思考；请求带 Bearer、模型、system / user 消息、`<task_data>` 与 `enable_thinking`；思考流展示并进历史；刷新后 Key / 模型 / 思考保持 |
| FLOW-14 | P1 | `business/providers.spec.ts` | Kimi 配置与契约 | 设置显示只读 API 地址与默认模型并可修改；请求 URL 与显示的地址一致；开启深度思考；请求带 Bearer、模型、system / user 消息、`<task_data>` 与 `thinking.type`；思考流展示并进历史；刷新后 Key / 模型 / 思考保持 |
| FLOW-15 | P0 | `business/task-analysis.spec.ts` | 任务分析入口 | 「分析问题」只在任务优化模式出现；空输入、无 Key 或表达模式不可用 |
| FLOW-16 | P0 | `business/task-analysis.spec.ts` | 分析 → 编辑 → 模型改稿 → 应用修改稿 | 任务分析与改稿请求均带 `stream: false` 并解析非流式 JSON；分析使用 `task-analysis@1.0.0`，提示词只要求 `problem` / `suggestion`，不包含 `severity` / `impact`；响应只有问题与建议两字段即可通过校验，卡片不展示严重程度或影响；建议可编辑与恢复；改稿请求仅包含原稿与勾选、编辑后的建议文本数组，不含 `problem`；模型改稿加载态、diff 高亮、撤销保留选择与编辑；未应用草稿不写历史；应用修改稿后写回原稿、以 `task-revision@1.0.0` 与 `fromAnalysis: true` 落库、历史项显示“分析”标记，可继续编辑、优化与再次分析 |
| FLOW-17 | P0 | `business/task-analysis.spec.ts` | 非法分析结果重试 | 缺少 `suggestion` 等必需字段时显示格式错误、不渲染卡片；重试成功后显示 4 张卡片；不写历史 |
| FLOW-18 | P0 | `business/task-analysis.spec.ts` | 取消模型改稿 | 改稿中可停止；回到建议列表并保留编辑；不显示修改稿；不写历史 |
| FLOW-19 | P0 | `business/task-analysis.spec.ts` | Anthropic 非流式任务分析与改稿 | 设置 Anthropic 后分析与改稿请求带 `stream: false` 且复用同一端点；从非流式 JSON 文本块解析问题卡片与修改稿；改稿请求仅发送建议文本数组；未应用草稿不写历史 |
| FLOW-20 | P0 | `business/task-analysis.spec.ts` | 分析流程不阻断工作区 | 分析、改稿与待确认修改稿期间可编辑原稿、切换模式、打开历史与单独优化；草稿仍可返回应用并落库 |

## 回归测试（33）

### 布局（2）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-53 | P1 | `regression/layout.spec.ts` | 双栏宽度调整 | 默认输入区更窄；两栏占满工作区、无历史栏；分隔区为 separator 且悬停为 col-resize 光标；拖拽放宽、刷新后保持 |
| REG-54 | P1 | `regression/layout.spec.ts` | 键盘调整与还原 | 方向键微调宽度（Shift 加大步进），双击还原默认 |

### 输入区（4）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-01 | P1 | `regression/input.spec.ts` | 空/空白输入 | 优化按钮禁用；空白计 3 字；Ctrl+Enter 不产生结果 |
| REG-02 | P1 | `regression/input.spec.ts` | 示例/清空/计数 | 示例填充与计数、清空复位、Emoji 按 1 个码点计数 |
| REG-03 | P1 | `regression/input.spec.ts` | 快捷键 | 空输入显示提示；Ctrl+Enter 触发优化并写历史 |
| REG-04 | P1 | `regression/input.spec.ts` | 输入变更 | 修改后 meta“输入已修改”、结果保留；再次优化使用新输入并新增历史 |

### 结果区（7）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-10 | P2 | `regression/result.spec.ts` | 截断 | `finish_reason=length` 显示截断警告；无思考过程 |
| REG-11 | P2 | `regression/result.spec.ts` | 思考关闭 | 不渲染 reasoning，历史无“思考”标记，保存成功 |
| REG-12 | P2 | `regression/result.spec.ts` | Markdown 预览 | 默认预览渲染标题与列表；预览/原文互切，按钮 `aria-pressed` 同步，原文隐藏时仍保留完整源文本 |
| REG-13 | P2 | `regression/result.spec.ts` | 代码块语言与高亮 | SQL/JS/JSON 三个代码块分别显示 `SQL`/`JavaScript`/`JSON`，Shiki 高亮生效（`data-highlighted="true"` 且出现语法 token） |
| REG-14 | P2 | `regression/result.spec.ts` | 四级围栏嵌套与复制 | 一个 Markdown 代码块完整保留内部 SQL/JS 三级围栏源码；复制内容与内部源码一致且不含外层围栏 |
| REG-15 | P2 | `regression/result.spec.ts` | 五级围栏嵌套 | 五级围栏内的四级围栏及内部三级代码块整体作为 Markdown 源码展示 |
| REG-16 | P2 | `regression/result.spec.ts` | 流式正文按纯文本呈现 | 加载态流式返回未闭合围栏时只显示原始文本，不解析 Markdown、不生成代码块；响应完成后正常渲染 Markdown 正文与代码块，不丢失内容、不产生页面错误 |

### 设置与外观（5）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-20 | P1 | `regression/settings.spec.ts` | 取消设置 | 草稿不落盘；重开仍为 DeepSeek、thinking 关 |
| REG-21 | P1 | `regression/settings.spec.ts` | Key 可见性 | Key 标签带必填 `*`；Key 密码/明文切换；设置中不显示系统提示词预览 |
| REG-22 | P1 | `regression/settings.spec.ts` | 主题 | dark→system→light；跟随系统在刷新后于浅色媒体下生效；localStorage 与刷新保持 |
| REG-23 | P1 | `regression/settings.spec.ts` | 英文与单复数 | 英文标题/lang；2 items → 1 item；刷新后英文保持 |
| REG-24 | P1 | `regression/settings.spec.ts` | 设计系统切换 | folk→uncanny；`proof.system` 持久化；明暗独立，刷新保持；设置中不显示设计系统切换 |

### 错误映射（10）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-30 | P1 | `regression/errors.spec.ts` | 401 | Key 无效文案；出现“去设置”并能打开抽屉；无历史 |
| REG-31 | P1 | `regression/errors.spec.ts` | 402 | 余额不足文案；出现“去设置”；无历史 |
| REG-32 | P1 | `regression/errors.spec.ts` | 429 | 限流文案；无设置跳转；无历史 |
| REG-33 | P1 | `regression/errors.spec.ts` | 500 | 服务不可用文案；详情含 HTTP 500 与上游消息；无历史 |
| REG-34 | P1 | `regression/errors.spec.ts` | 400 | 请求参数错误文案；无历史 |
| REG-35 | P1 | `regression/errors.spec.ts` | 网络中断 | 网络错误文案；无历史；重试可用 |
| REG-36 | P1 | `regression/errors.spec.ts` | 空结果 | 空结果文案；无历史 |
| REG-37 | P1 | `regression/errors.spec.ts` | 安全过滤 | 内容被拦截文案；无历史 |
| REG-38 | P1 | `regression/errors.spec.ts` | 非法 JSON | 服务错误文案；详情含 “not valid JSON”；无历史 |
| REG-39 | P1 | `regression/errors.spec.ts` | 流中错误帧 | SSE `error` 帧映射为服务错误；详情含上游消息；无历史 |

### 响应式（4，移动项目 390×844）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-50 | P1 | `regression/mobile.spec.ts` | 移动布局 | 不存在桌面历史栏、分隔把手隐藏、历史按钮可见、主题/语言/状态隐藏、底部操作条；Mock 优化成功；顶栏计数与抽屉 1 条 |
| REG-51 | P1 | `regression/mobile.spec.ts` | 移动设置外观 | 主题切换立即生效；切英文；关闭后英文界面；刷新后标题/主题保持 |
| REG-52 | P1 | `regression/mobile.spec.ts` | 移动历史回放 | 抽屉 2 条；点击回填并自动关闭；再次打开/关闭正常 |
| REG-55 | P1 | `regression/mobile.spec.ts` | 移动任务分析 | 任务优化模式底部出现「分析问题」；Mock 分析后固定应用栏可用；改稿后显示复制 / 撤销 / 应用修改稿且无横向溢出；撤销回建议列表；待应用草稿不阻断移动端历史抽屉；返回草稿仍可应用落库并恢复编辑、优化与再次分析 |

### 容错（1）

| ID | 优先级 | 文件 | 场景 | 关键断言 |
| --- | --- | --- | --- | --- |
| REG-60 | P2 | `regression/storage.spec.ts` | IndexedDB 不可用 | 顶部警告；Mock 仍可优化；保存失败提示；内存历史 1 条；刷新后归零 |

## 数据与 Mock 对照

| 用例组 | 初始化 | 模型响应 |
| --- | --- | --- |
| SMK-01 / SMK-03 / REG-01 / REG-02 / REG-20～REG-22 / REG-24 / REG-53 / REG-54 | 默认（DeepSeek 无 Key） | 无 |
| SMK-02 / FLOW-03 / FLOW-04 / FLOW-06 / FLOW-09 / FLOW-10 / REG-03 / REG-04 / REG-11 / REG-50 | UI 或 `seedAppState` 切 Mock | 离线 Mock（首包 700ms，之后逐块回放） |
| FLOW-01 / FLOW-02 / FLOW-08 / FLOW-16～FLOW-18 / FLOW-20 / REG-10 / REG-30～REG-39 | `seedAppState` 写入 DeepSeek + 假 Key | `api.success` / `api.sequence`（优化为 SSE 分块帧；分析与改稿为 `stream: false` 的 JSON 消息） |
| FLOW-11～FLOW-14 / FLOW-19 | 通过设置界面或 `seedAppState` 配置 OpenAI / Anthropic / Qwen / Kimi 假 Key 与模型 | `ProviderMock.success`（优化为 OpenAI-compatible 或 Anthropic 原生 SSE 帧；FLOW-19 的分析与改稿为 JSON） |
| FLOW-05 / FLOW-07 / REG-23 / REG-52 | 造 1～2 条历史（FLOW-07 另含设置） | 无调用 |
| REG-60 | `IDBFactory.open` 抛错 | 离线 Mock |

## 未覆盖与人工项

- 真实 DeepSeek 调用与模型质量：当前不覆盖；仓库没有模型质量评测套件。
- 真实 OpenAI / Anthropic / Qwen / Kimi 调用、浏览器 CORS 与模型输出质量：当前不覆盖，E2E 只验证请求契约。
- 视觉品牌、动画、对比度、键盘逐项走查：人工验收；自动 a11y/视觉回归列入下一阶段。
- Firefox/WebKit、真实网络错误、限流真实行为：当前不覆盖。
