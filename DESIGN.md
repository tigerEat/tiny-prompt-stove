# Design — 小炉子

## 两套设计系统 · FOLK TABOO / UNCANNY

> 2026-12-14：默认视觉系统为 **FOLK TABOO / 中式民俗禁忌**；同日新增可切换的第二套体系 **UNCANNY / 诡异感**。
> 根节点 `data-system="folk | uncanny"` 切换体系，`data-theme="dark | light"` 切换明暗；两者独立，可任意组合。
> 设计系统名称不是产品英文别名；产品名仍为纯中文「小炉子」。模式：Operate。界面首先是工作产品，不是主题公园。

### 共同结构

- **分层**：primitive → semantic → atmosphere（氛围）→ signature（印记 / 刻线）→ component → form。唯一来源是 `src/styles/tokens.css`。
- **组件词汇**：组件只消费 semantic / atmosphere / signature / component 层，不读 `--folk-*` 或 `--uncanny-*` 原始材料值。FOLK 专属 token 保留归档，不进入组件 CSS。
- **共用项**：字号阶梯、间距、等宽数据字体、状态语义（危险 / 警告 / 未知 / 正常 / 待核实）、组件契约、焦点与无障碍要求。两套体系的差异只在材料、氛围、印记与圆角。
- **切换**：`useTheme.ts` 同时维护 `proof.system`（`folk | uncanny`，默认 `folk`）与 `proof.theme`（`light | dark | system`，默认 `dark`）；`index.html` 首屏脚本同步两者，避免闪烁。切换只换视觉，不改历史、设置、请求与业务流程。

---

# Part I — FOLK TABOO · 中式民俗禁忌（默认）

## Direction

**一本被封存的民间禁忌秘录。**

夜深，旧宅书案上摊着一册没有编目的秘录。纸是陈年的，墨是干的，页边压着一枚朱砂印，像某个已经被执行过的禁令。界面要让人先感到「不该轻易翻开」，再发现它其实很好读、很好用。

视觉气质来自五个地方，且只来自这五个地方：

1. **材料**：墨黑、焦墨、旧木、黄纸、骨白、香灰。
2. **颜色**：95% 是低明度中性色，朱砂只占最后 5%。
3. **字体**：宋体只做标题与档案名，正文保持系统无衬线，编号用等宽。
4. **符号**：方印、封条、编号、批注；全部抽象成 UI 语言，不贴传统图案。
5. **动作**：落印、墨迹渐显——慢、克制、有分量。

不做：中式恐怖游戏、符咒壁纸、八卦/骷髅/鬼脸、汉服纹样铺满、红黑配色海报、发光霓虹、玻璃拟态、廉价做旧贴图。

**主题模式**：暗色「夜封」是默认与签名；亮色「日纸」是同一本秘录在白天读，不是第二套品牌；另保留跟随系统。主题键 `proof.theme`，体系键 `proof.system`，`index.html` 首屏脚本与 `useTheme.ts` 双读。

---

## 1. Primitive Tokens — 材料

唯一来源：`src/styles/tokens.css`。组件不直接消费 primitive；只消费 semantic、folk、component 三层。

### 1.1 墨 / 木

| Token | Value | 角色 |
| --- | --- | --- |
| `--ink-night` | `#151210` | 页面最底层 |
| `--ink-deep` | `#1D1815` | 工作台 / 次级背景 |
| `--ink-surface` | `#241C18` | 卡片 / 面板 |
| `--ink-raised` | `#30251F` | 抽屉 / 悬浮层 |
| `--ink-inset` | `#0F0D0B` | 输入框 / 代码块凹陷面 |
| `--wood-dark` | `#49362B` | 默认边框 / 辅助表面 |
| `--wood-mid` | `#594334` | 边框 hover |
| `--wood-light` | `#69503D` | 强调边框 / 结构线 |
| `--wood-pale` | `#7D624A` | 滚动条 hover / 结构线 |

### 1.2 纸 / 骨 / 灰

| Token | Value | 角色 |
| --- | --- | --- |
| `--paper-aged` | `#8D795C` | 次级纸色 / 编号 |
| `--paper-old` | `#B9A47C` | 主要纸色 / 次级文字 |
| `--paper-pale` | `#D9CBB0` | 纸白 / 高亮文字 |
| `--paper-light` | `#F0E3CA` | 朱砂底上的文字 |
| `--bone-white` | `#D9CBB0` | 主要文字 |
| `--ash-gray` | `#81735F` | 弱信息、装饰编号 |
| `--ash-light` | `#A08C73` | 可读的次级文字（替代裸 `ash-gray`） |
| `--ash-dim` | `#5F5345` | 禁用 / 极弱线 |

> 为了满足 4.5:1，正文级 muted 使用 `--ash-light`（`#A08C73` / 亮色 `#6B5540`），而非规范初稿里的 `--ash-gray`。`--ash-gray` 保留给编号和纯装饰。

### 1.3 朱砂 / 烛光 / 状态

| Token | Value | 角色 |
| --- | --- | --- |
| `--cinnabar` | `#963F32` | 核心强调 / 主按钮 / 印记 |
| `--cinnabar-hover` | `#AD5141` | 主按钮 hover |
| `--cinnabar-active` | `#592A28` | 主按钮 active |
| `--cinnabar-pale` | `#C07867` | 可读的危险文字 |
| `--candle-glow` | `#BE8241` | 焦点 / 微弱暖光 |
| `--candle-pale` | `#D8A15D` | 光标 / 暖光高亮 |
| `--moss` / `--moss-text` | `#65765B` / `#8C9D7E` | 正常 / 成功 |
| `--talisman` | `#BE8241` | 警示 / 截断 |
| `--patina` / `--patina-text` | `#718078` / `#8B9A91` | 信息 |

状态色语义固定：**禁忌 = 朱砂，警示 = 暗金，封存 = 灰褐，正常 = 灰绿，待核实 = 旧纸**。不得为了氛围改变业务含义。

---

## 2. Semantic Tokens — 语义

### 2.1 Dark「夜封」（默认）

| Token | Value | 角色 |
| --- | --- | --- |
| `--color-bg-primary` | `#151210` | 页面 |
| `--color-bg-secondary` | `#1D1815` | 工作台 |
| `--color-bg-elevated` | `#241C18` | 面板 / 顶栏 |
| `--color-bg-overlay` | `#30251F` | 抽屉 / 弹窗 |
| `--color-text-primary` | `#D9CBB0` | 正文 |
| `--color-text-secondary` | `#B9A47C` | 次级正文 |
| `--color-text-muted` | `#A08C73` | 元信息 / 占位 |
| `--color-border-default` | `#49362B` | 默认边框 |
| `--color-border-emphasis` | `#69503D` | 强调边框 |
| `--color-border-hairline` | `#3A2C23` | 1px 结构线 |
| `--color-accent-primary` | `#963F32` | 主操作 |
| `--color-accent-hover` | `#AD5141` | 主操作 hover |
| `--color-accent-active` | `#592A28` | 主操作 active |
| `--color-status-success-text` | `#8C9D7E` | 成功文字 |
| `--color-status-warning-text` | `#BE8241` | 警示文字 |
| `--color-status-danger-text` | `#C07867` | 错误文字 |
| `--color-status-info-text` | `#8B9A91` | 信息文字 |
| `--focus-ring` | `#BE8241` | 2px 焦点环 |

组件别名（`--bg`、`--surface`、`--surface-raised`、`--surface-inset`、`--text-*`、`--border-*`、`--brand*`、`--success`、`--warning`、`--danger`、`--info`）在 token 文件里映射到同一组语义值；已有组件继续使用这些别名，不重写。

### 2.2 Light「旧纸」（日间）

| Token | Value | 角色 |
| --- | --- | --- |
| `--color-bg-primary` | `#DED2BD` | 日间纸底 |
| `--color-bg-secondary` | `#E7DCC9` | 工作台 |
| `--color-bg-elevated` | `#EFE5D4` | 面板 / 顶栏 |
| `--color-bg-overlay` | `#F3EAD9` | 抽屉 / 弹窗 |
| `--color-text-primary` | `#241B14` | 干墨正文 |
| `--color-text-secondary` | `#4D3B2B` | 次级正文 |
| `--color-text-muted` | `#6B5540` | 元信息 / 占位 |
| `--color-border-default` | `#B19D80` | 默认边框 |
| `--color-border-emphasis` | `#876D52` | 强调边框 |
| `--color-accent-primary` | `#8C3B2E` | 主操作 |
| `--focus-ring` | `#773127` | 焦点环 |

亮色不是“奶油底 + 陶土红”的通用编辑风：它仍使用暗色木质顶栏、朱砂印记、宋体、旧纸分层；只是把空间从夜里的墨黑转成白天摊开的纸。

---

## 3. Folk Tokens — 民俗视觉

| Token | Dark | Light | 用途 |
| --- | --- | --- | --- |
| `--folk-paper` | `#B9A47C` | `#B9A47C` | 纸色 |
| `--folk-paper-aged` | `#8D795C` | `#8D795C` | 旧纸 |
| `--folk-ink` | `#151210` | `#151210` | 墨色 |
| `--folk-ink-light` | `#49362B` | `#49362B` | 木色 |
| `--folk-cinnabar` | `#963F32` | `#8C3B2E` | 朱砂 |
| `--folk-cinnabar-dark` | `#592A28` | `#5F2820` | 深朱砂 |
| `--folk-seal-border` | `rgb(150 63 50 / .56)` | `rgb(140 59 46 / .55)` | 印记边框 |
| `--folk-candle-glow` | `rgb(190 130 65 / .16)` | `rgb(190 130 65 / .10)` | 烛光 |
| `--folk-paper-grain-opacity` | `0.06` | `0.035` | 纸粒 |
| `--folk-ink-texture-opacity` | `0.08` | `0.08` | 墨迹 |
| `--folk-ash-opacity` | `0.04` | `0.03` | 香灰 |
| `--folk-seal-wash` | `rgb(150 63 50 / .08)` | `rgb(140 59 46 / .06)` | 印记底 |
| `--folk-paper-line` | `rgb(185 164 124 / .16)` | `rgb(74 55 38 / .2)` | 旧纸结构线 |
| `--folk-drawer-spine` | 朱砂 5.5% 竖线 | 朱砂 6% 竖线 | 抽屉书脊 |
| `--folk-item-active-bg` | 朱砂渐变 + 选中底 | 同结构、更浅 | 当前历史项 |

纹理是本地静态资源，不引第三方图片：

- `src/assets/paper-grain.png` — 160×160 纸粒，alpha 极低，`soft-light`。
- `src/assets/wood-grain.png` — 960×144 暗木纹，仅用于顶栏与局部展示。
- `--folk-ink-wash` — CSS 径向墨迹 + 暗角，不覆盖正文。
- `--folk-candle-glow` — 局部暖色光晕，不做发光边框。

---

## 4. Component Tokens — 组件

组件层只引用语义 / folk token。主要分组：

- **Button**：`--button-primary-*`、`--button-secondary-*`、`--button-ghost-*`、`--button-danger-*`。
- **Input**：`--input-bg`、`--input-border`、`--input-border-focus`、`--input-ring`、`--input-inset-shadow`、`--input-error`。
- **Card**：`--card-bg`、`--card-border`、`--card-border-emphasis`、`--card-head-bg`。
- **Dialog**：`--dialog-bg`、`--dialog-border`、`--dialog-shadow`、`--dialog-scrim`。
- **Table**：`--table-head-bg`、`--table-row-border`、`--table-row-hover`。
- **Tabs**：`--tabs-text*`、`--tabs-indicator`、`--tabs-rule`。
- **Badge**：`--badge-taboo-*`、`--badge-warning-*`、`--badge-sealed-*`、`--badge-ok-*`、`--badge-pending-*`。
- **Navigation**：`--nav-bg`、`--nav-text*`、`--nav-indicator`、`--nav-rule`。

---

## 5. Typography — 字体

| 角色 | 字体方向 | 规格 |
| --- | --- | --- |
| 品牌中文 | 思源宋体 / Songti SC / STSong / SimSun | 18px / 600 / 0.08em（手机 16px） |
| 页面标题、区块标题 | 思源宋体 | 15–26px / 600 / 0.04–0.06em |
| 正文 | 思源黑体 / PingFang SC / Microsoft YaHei | 15px / 1.6–1.78 |
| 控件 | 思源黑体 | 12–13px / 500–600 |
| 数据编号 / 时间 / Key | JetBrains Mono / Consolas | 9–12px / tabular-nums |
| 英文装饰 | Cormorant Garamond / 本地 serif 回退 | 仅设计展示页与品牌辅助 |

字体策略：

- 不加载任何第三方字体、CDN 或网络字体。
- `--font-heading`、`--font-body`、`--font-mono` 均为“首选 + 系统回退”栈，缺字时仍然可读。
- 宋体只出现在品牌、页面/区块标题、档案名、空态/错误/弹窗标题；**正文、按钮、表单控件、数据绝不用宋体**。
- 编号、时间、API Key 用等宽字体，形成档案记录感，但不把等宽字体当“技术感装饰”。

字号 token：`--text-2xs` 10、`--text-xs` 11、`--text-sm` 12、`--text-ui` 13、`--text-body` 15、`--text-lead` 17、`--text-title` 20、`--text-display` 30。

### 5.1 版心与栏头（2026-12-14 精修）

- 输入与结果两栏共用 60px 栏头（手机 48px）与 1px hairline：标题 15px 宋体 + 3px 朱砂刻线；输入模式 tabs 的选中线压在同一条栏头线上，字数移到输入框页脚。
- **结果区不再使用页边装订线、刻度或页边印记（2026-12-15 按用户确认移除，勿恢复）**：结果文字直接从结果标题文字的左边缘开始，不做页边缩进，也不绘制虚线、刻度或落印。
- 栏宽：输入 / 结果默认 2 : 3（40% / 60%），两栏占满整页宽度，不再有常驻历史栏；结果正文与结果标题文字左对齐。
- 两栏之间是 18px 命中区的可调分隔区：不绘制常驻握柄或拖拽图标，悬停时仅显示 `col-resize` 光标；键盘聚焦遵循项目统一的 2px `--focus-ring` + 2px offset 焦点环。输入最小 340px、结果最小 360px，双击还原默认，方向键每步 24px（Shift 96px），比例写入 `proof.pane-split` 并跨刷新保留；<768px 单列时隐藏。
- 历史记录不占第三栏：顶栏「历史记录」入口在所有宽度可见，有记录时带条数（≥1024px 显示文字，更窄时保留图标与条数），点击打开右侧 388px 全高历史抽屉；原生 dialog，Esc / 遮罩关闭，选中条目即载入并关闭抽屉，抽屉内的当前项保留朱砂左线与底色。手机沿用底部 82dvh sheet，空态只在抽屉内出现。
- 布局 token：`--layout-head-h`、`--layout-head-h-mobile`、`--layout-pane-pad`、`--layout-pane-pad-mobile`。

---

## 6. Signature — 朱砂印记

### 6.1 印记

- 16×16 断角方框 + 两道竖笔，中心可点朱砂。
- 出现位置：品牌、确认/成功状态、设计系统展示。
- 结果区不使用印记（空态淡方印水印除外），也不在结果页边放置任何装饰性标记。
- 默认 `--paper-old`；成功/封印时使用 `--folk-cinnabar` 边框 + `--cinnabar-pale` 中心；失败不显示印记。
- 尺寸 16 / 22 / 44 / 88px；不发光、不旋转、不拟真做旧。

### 6.2 古籍编号

- 历史项左侧使用等宽两位编号；当前项编号变朱砂。
- 记录时间、模型、模式、思考标记都在元信息行，使用等宽与 9–10px 小字号。
- 编号不承担业务主键，仅表达“第几条档案”，删除后重新排序。

### 6.3 动效

- 其他交互：150–240ms。
- 加载：墨迹呼吸 1.9s，替代快速旋转的 spinner。
- `prefers-reduced-motion` 下取消全部动画与过渡。
- 没有页面加载编排、环境粒子、漂浮效果。

---

## 7. Components — 组件规范

### 7.1 Button

- **Primary**：朱砂底 + 纸白字 + 1px 内衬高光；hover 提亮到 `#AD5141`，active 变深到 `#592A28`；disabled 近黑凹面 + 灰褐字。
- **Secondary**：焦墨半透明底 + 木色边框 + 旧纸字。
- **Ghost**：透明，hover 仅轻微提亮与文字变骨白。
- **Danger**：深朱砂底 + 纸白字，仅用于不可逆操作。
- 所有按钮统一 4px 圆角，不使用胶囊按钮（状态 pill 除外）。按钮中文字不用宋体。

### 7.2 Input

- 深墨底、木色 1px 边框、4px 圆角、内阴影；输入文字骨白，placeholder 灰褐。
- hover 提亮边框；focus 用暖金 `--input-border-focus` + 2px 极低透明度环，避免把 focus 误读成错误。
- error 使用朱砂提示，不复用 focus 色。
- 输入区域不加纸张纹理；锚点框四角可有 16px 朱砂断角，聚焦时变清晰。

### 7.3 Card

- 档案卡使用 `--card-bg` + 1px 边框；只有“档案”语义的卡片允许叠加极淡旧纸渐变。
- 卡内编号、印记、批注必须有信息目的；不是所有卡片都加仿古装饰。
- 业务面板优先 1px 分隔线，不堆叠同尺寸圆角卡片。

### 7.4 Dialog

- 右侧抽屉 / 居中确认函：`--dialog-bg` + 1px 木色边框 + 深阴影。
- 顶部 1px 朱砂线或书脊竖线，作为“封存文书”的结构线。
- 遮罩 `--dialog-scrim`，低亮度；不使用毛玻璃。
- 标题宋体 18–20px；正文 12–13px；主操作靠右，危险操作深朱砂。
- 原生 `<dialog>`，Esc 关闭、背景滚动锁定、焦点环 2px。

### 7.5 Table

- 表头焦墨底、木色 1px 下边线；内容骨白 / 灰褐；行线 `--table-row-border`；hover 轻度提亮。
- 密度优先，保持 120ch+ 可扫描；状态用 Badge，不用整行染色。
- 数字、编号、时间用等宽 + tabular-nums。

### 7.6 Tabs

- 纯文字 + 1px 底部朱砂指示线；选中项只变文字色/线，不做填充药丸。
- 用于“表达/任务”“预览/原文”“设置分组”等同一层级的分栏。
- 当前项 `aria-selected` / `aria-pressed` 完整；键盘可操作。

### 7.7 Badge

| 状态 | 视觉 | 语义 |
| --- | --- | --- |
| 禁忌 | 朱砂底 / 朱砂边 / 浅朱砂字 | 高危、不可逆、禁制 |
| 警示 | 暗金底 / 暗金边 | 截断、存储、降级 |
| 封存 | 灰褐底 / 灰褐边 | 锁定、禁用、已归档 |
| 正常 | 灰绿底 / 灰绿边 | 成功、就绪 |
| 待核实 | 旧纸底 / 旧纸边 | 待补证据、未确认 |

### 7.8 Navigation

- 顶栏深木纹 + 底边 1px 结构线；品牌左侧断角方印。
- 当前菜单/模式用朱砂线或朱砂编号，不用大面积红底。
- 历史项用编号 + 时间 + 模型 + 模式；当前项有 1px 朱砂左线和极浅底。
- 抽屉与移动底栏沿用同一套 `--nav-*` token。

### 7.9 Loading

- 墨点呼吸 + 低对比骨架线；无 spinner 快速旋转。
- 流式思考块用 dashed 边，实时标记用朱砂点，末尾光标低亮闪烁（1.1s）。
- 不得因为动效阻塞输入与取消操作。

### 7.10 Empty State

- 一句宋体标题 + 清楚的说明 + 一个下一步动作。
- 可选低透明度方印水印；不使用恐怖插画。
- 历史空态在抽屉内使用 dashed 边框的“残缺秘录”区，不铺满整页。

---

## 8. Atmosphere & Motion

| Effect | 实现 | 使用边界 |
| --- | --- | --- |
| `paper-grain` | 本地 160px PNG + `soft-light` | 页面/工作台背景，正文不覆盖 |
| `wood-texture` | 本地 960px PNG + 顶栏/抽屉 | 仅容器表面，不用于文字后 |
| `ink-wash` | CSS radial-gradients + 暗角 | 页面背景、局部氛围 |
| `candle-glow` | 低透明度暖金径向 | 焦点、局部光，不做发光边 |
| `vignette` | 径向暗角 | 页面级，低透明度 |
| `ash` | 纸粒的低透明度变体 | 装饰区域 |
| `seal` | 断角方印 + 朱砂边 | 状态/品牌/确认 |

动效规范：

- 常规交互 150–250ms；页面级氛围可延至 800ms。
- 不使用频闪、抖动、突然位移；不使用霓虹 glow。
- 所有动效可被 `prefers-reduced-motion` 关闭。
- 动效不参与信息表达；状态必须同时有文字/图标/颜色。

---

## 9. Accessibility — 对比度与可读性

| 组合 | Dark | Light |
| --- | --- | --- |
| text-primary / surface | 10.99:1 | 12.46:1 |
| text-secondary / surface | 7.26:1 | 7.83:1 |
| text-muted / surface | 5.44:1 | 5.16:1 |
| text-muted / overlay | 4.61:1 | 5.86:1 |
| on-brand / brand | 5.42:1 | 6.33:1 |
| danger text / surface | 5.13:1 | 6.81:1 |
| warning text / surface | 5.41:1 | 5.51:1 |
| success text / surface | 6.06:1 | 5.94:1 |
| info text / surface | 5.97:1 | 5.90:1 |
| focus ring / bg | 5.74:1 | 6.24:1 |

- 正文、占位、链接 ≥ 4.5:1；大标题 ≥ 3:1；禁用文字不参与门槛。
- 焦点环 2px `--focus-ring` + 2px offset；所有可操作控件键盘可达。
- 状态不只靠颜色：Badge 有文字，错误有图标 + 文案，保存/截断有 `role="status"`。
- `prefers-reduced-motion` 生效；主题 / 语言切换后文档标题同步。
- 移动端：1280 / 767 断点；390px 宽度无横向滚动；触控目标 ≥ 32px。

---

## 10. Implementation Map

| 文件 | 职责 |
| --- | --- |
| `src/styles/tokens.css` | 唯一 token 源：两套体系的 primitive / semantic / atmosphere / signature / component / form，以及 FOLK / UNCANNY 的明暗覆盖 |
| `src/styles/base.css` | 全局 reset、浏览器表面、按钮、Badge、加载、氛围叠加层 `.atmos-overlay` |
| `src/composables/useTheme.ts` | `proof.system` + `proof.theme` 双状态，写 `data-system` / `data-theme` / `theme-color` |
| `src/composables/usePaneResize.ts` | 前两栏分隔把手的指针/键盘调整、最小宽度与 `proof.pane-split` 持久化 |
| `src/App.vue` | 两栏工作台、背景材质、移动底栏、历史抽屉 |
| `src/components/AppHeader.vue` | 木纹顶栏、断角方印、状态标签、操作 |
| `src/components/PromptInput.vue` | 旧纸记录框、分栏 Tabs、主操作 |
| `src/components/ResultPane.vue` | 结果区、流式、空态/错误、复制 |
| `src/components/HistoryPanel.vue` | 档案编号、历史列表、空态 |
| `src/components/SettingsDialog.vue` | 封存文书抽屉、表单、主题/语言 |
| `src/components/ConfirmDialog.vue` | 封存确认函 |
| `src/components/MarkdownPreview.vue` | 结果排版（markdown-it token → Vue 节点，代码块交给 CodeBlock） |
| `src/components/CodeBlock.vue` | 代码块：语言标签、逐块复制、Shiki 高亮与纯文本回退 |
| `src/assets/paper-grain.png` | 纸粒静态资源 |
| `src/assets/wood-grain.png` | 暗木纹静态资源（FOLK） |
| `src/assets/uncanny-noise.png` | 160px 颗粒噪点静态资源（UNCANNY） |
| `design-system.html` + `src/dev/DesignSystem.vue` | 设计系统展示页（第二 Vite entry） |

设计系统展示页：`pnpm dev` 后访问 `/design-system.html`，包含色彩、字体、材质与氛围、按钮、输入、Badge、Tabs、表格、档案卡、空态、Dialog 与动效；可在页头切换 FOLK TABOO / UNCANNY，以及日间/夜间。

---

## 11. Avoid

- 大面积朱砂、红底黑字、红黑恐怖海报式对比。
- 符咒、八卦、骷髅、鬼脸、血迹、灯笼、云纹、汉字壁纸。
- 全站宋体/书法体；按钮和数据禁用宋体。
- 荧光色、霓虹描边、玻璃拟态、渐变文字、彩色发光阴影。
- 所有卡片统一仿古、所有页面统一档案布局。
- 用复杂纹理覆盖正文、交互控件或代码。
- 直接改变业务状态语义来迎合配色。
- 本地字体之外加载网络字体或 CDN 资源。
- 为视觉效果增加业务功能、改变数据结构或接口。

---

## 12. Acceptance

- FOLK TABOO：第一眼能感到“被封存的秘录”，但 5 秒内能看懂输入、结果、历史。
- UNCANNY：第一眼是冷峻、精确的现代界面；异常只出现在边缘，且不影响可读性与操作。
- 墨黑 / 旧纸 / 朱砂形成稳定比例，朱砂不成为大面积背景。
- 组件、页面、弹窗使用同一套 token，没有重复硬编码色值；两套体系切换后没有旧主题残留。
- 键盘焦点、错误、禁用、加载、空态、移动端完整。
- `prefers-reduced-motion` 下无阻塞、无闪烁。
- 业务流程、请求、存储不变；E2E 选择器与数据测试不变。

---

# Part II — UNCANNY · 诡异感（第二套体系）

## 13. Direction

**一间冷峻的观测室，对所有仪器都过于熟悉。**

界面精确、克制、几乎完全正常：低饱和的绿灰深色、清晰的信息层级、现代无衬线正文。异常不在画面中央，只在边缘——一条刻线比另一条低了一像素，扫描线在静态时几乎看不见，远处的光在极慢地呼吸。它让人先觉得“这里一切正常”，再觉得“有一点点不对”，而不是先感到恐惧。

视觉气质只来自五个地方：

1. **材料**：灭菌般的深绿黑、石墨灰、冷灰蓝、苍白灰绿；没有木、纸、布料。
2. **颜色**：95% 是低明度中性色，苍白灰绿只占最后 5%；红色只给危险。
3. **字体**：标题用衬线（拉丁优先，中文回退宋体），正文用系统无衬线，数据与编号用等宽。
4. **符号**：错位刻线、双重边框、配准刻度、亚像素缝；全部抽象成 UI 语言，不出现眼睛、人形、监控画面。
5. **动作**：呼吸、漂移、缓慢淡入；频率低，幅度不超过 1px。

不做：恐怖游戏 UI、闪烁故障、霓虹荧光、高饱和绿色、血迹/监视器/人形剪影、全屏噪点、持续抖动、把失真加在正文或输入控件上。

**模式**：暗色「夜观」是签名；亮色「白室」是同一间房间在冷日光下，不是第二套品牌；另保留跟随系统。

---

## 14. Tokens — 色彩

### 14.1 Primitive

| Token | Value | 角色 |
| --- | --- | --- |
| `--void` | `#090C0B` | 页面最底层 |
| `--deep` | `#101613` | 工作台 / 次级背景 |
| `--dusk` | `#19211C` | 卡片 / 面板 |
| `--slate` | `#222C25` | 抽屉 / 浮层 |
| `--ash` | `#56645A` | 装饰 / 弱信息（≥3:1，不用于正文） |
| `--mist` | `#89978A` | 次级文字 / 占位 |
| `--pale` | `#BCC6B9` | 强调文字 / 次级正文 |
| `--bone` | `#DCE0D5` | 主文字 |
| `--spectral` | `#A4B98A` | 主强调色（按规范保留的苍白灰绿） |
| `--spectral-dark` | `#6F8259` | 深强调 / 按压 |
| `--disturbed` | `#86565A` | 危险填充 / 异常状态 |
| `--cold-blue` | `#71848A` | 辅助状态 / 错位刻线的第二色 |

派生的可读色调（为满足 4.5:1，规范原色只做填充）：

| Token | Value | 用途 |
| --- | --- | --- |
| `--disturbed-text` | `#C09195` | 危险文字 |
| `--disturbed-strong` | `#6E4448` | 危险按钮底 |
| `--cold-blue-text` | `#9FB3B8` | 信息文字 |
| `--success-text` | `#9DB28B` | 成功文字 |
| `--warning-text` | `#C0A574` | 警告文字 |

### 14.2 Semantic — Dark「夜观」

| Token | Value | 角色 |
| --- | --- | --- |
| `--color-bg-primary` | `#090C0B` | 页面 |
| `--color-bg-secondary` | `#101613` | 工作台 |
| `--color-bg-elevated` | `#19211C` | 面板 / 顶栏 |
| `--color-bg-overlay` | `#222C25` | 抽屉 / 弹窗 |
| `--color-text-primary` | `#DCE0D5` | 正文 |
| `--color-text-secondary` | `#BCC6B9` | 次级正文 |
| `--color-text-muted` | `#89978A` | 元信息 / 占位 |
| `--color-border-default` | `#26332B` | 默认边框 |
| `--color-border-emphasis` | `#3C4C41` | 强调边框 |
| `--color-accent-primary` | `#A4B98A` | 主操作 |
| `--color-status-danger-text` | `#C09195` | 危险文字 |
| `--focus-ring` | `#A4B98A` | 2px 焦点环 |

### 14.3 Semantic — Light「白室」

| Token | Value | 角色 |
| --- | --- | --- |
| `--color-bg-primary` | `#E5E9E1` | 冷白底 |
| `--color-bg-secondary` | `#DDE2DA` | 工作台 |
| `--color-bg-elevated` | `#EEF1EA` | 面板 / 顶栏 |
| `--color-text-primary` | `#0E1211` | 正文 |
| `--color-text-muted` | `#4A584E` | 元信息 |
| `--color-border-default` | `#B1BCB0` | 默认边框 |
| `--color-accent-primary` | `#4F6440` | 主操作 |
| `--focus-ring` | `#4F6440` | 焦点环 |

亮色不是暖纸：它保持冷灰绿、同一套错位刻线与扫描线，只是房间从夜里转为冷日光。

---

## 15. Atmosphere — 氛围

全部由 `--atmos-*` 统一出口，组件不直接写梯度或噪点。

| Effect | Token | 暗色 / 亮色 | 实现与边界 |
| --- | --- | --- | --- |
| Fog | `--atmos-wash` | radial 叠加 / 同结构更浅 | 页面底层低频雾；不覆盖正文 |
| Noise | `--atmos-grain` | 160px PNG · 约 5% / 3.5% | 只做背景颗粒；输入与结果区不覆盖 |
| Vignette | `--atmos-vignette` | 0.5 / 0.2 | 页面边缘；不做四角发光 |
| Glow | `--atmos-glow`, `--atmos-glow-soft`, `--atmos-glow-strong` | 苍白灰绿 · 14% / 8% | 品牌、局部强调；不做发光描边 |
| Scanline | `--atmos-scanline` + `--atmos-scanline-opacity` | 4% 线 × 0.35 / 5% 线 × 0.22 | 固定叠加层，指针穿透；不在弹窗内容上再叠一层 |

使用原则：

- 同一区域最多同时启用两种效果：页面背景 = Fog + Noise + Vignette；特殊状态 = Glow。
- Scanline 是全局最底层，不参与任何布局；`prefers-reduced-motion` 下漂移停止。
- 效果强度以“截图缩小到 50% 时几乎看不见”为准。

---

## 16. Signature — 错位刻线

- **双框**：同一副 1px 方框画两次，第二副偏移 1px，使用 `--sig-border`（苍白灰绿）与 `--sig-border-alt`（冷蓝）。用于品牌、输入框四角、确认框。
- **品牌印记**：28px 方框 + 断角方印图形；`--sig-rotation: 0deg`，`--sig-frame-shadow: 1px 1px 0 0 #71848A` 形成冷蓝错位；不旋转、不发光。
- **亚像素缝**：提示框左下/右上角分别因 `--sig-frame-shift: 1px` 向内外偏移 1px；面板分隔线内侧再用 `--sig-rule` 补一条 5% 线。
- 错位只出现在结构线与边框，不进入文字、图标与表单控件内部。

---

## 17. Typography & Motion

### 17.1 字体

| 角色 | 字体 | 规格 |
| --- | --- | --- |
| 品牌 / 标题 | Iowan Old Style / Palatino → 思源宋体 / Songti SC | 18–26px / 600 / 0.04–0.08em |
| 正文 / 控件 | 思源黑体 / PingFang SC / Microsoft YaHei | 15px / 1.6–1.75 |
| 数据 / 编号 / Key | JetBrains Mono → Consolas | 9–12px / tabular-nums |
| 展示标题 | 同一衬线栈 | 28–36px |

- 规范字号阶梯：`--type-xs` 12 / `--type-sm` 14 / `--type-md` 16 / `--type-lg` 20 / `--type-xl` 28 / `--type-2xl` 36。
- 工作界面保持产品密度阶梯（`--text-*`），不因规范阶梯放大按钮与表单。
- 不加载网络字体；拉丁衬线优先，中文回退宋体，字符仍完整可读。

### 17.2 动效

| Token | 值 | 用途 |
| --- | --- | --- |
| `--dur-fast` | 150ms | hover / focus / 按压 |
| `--dur-normal` | 250ms | 状态变化 |
| `--dur-slow` | 800ms | 页面切换、印记落定 |
| `--dur-atmosphere` | 3000ms | 氛围渐变 |
| `--dur-panel` | 320ms | 抽屉 / 弹窗（交互，不拖慢） |

- 阴影与边框的过渡用 `--ease`；氛围用 `--ease-atmosphere`。
- 没有持续闪烁、故障抖动、频闪文字；`prefers-reduced-motion` 下统一取消。
- 失真只允许在装饰层，周期 ≥ 20s，幅度 ≤ 1px，且不改变布局。

---

## 18. Components — 组件差异

组件结构与 FOLK TABOO 相同，差异全部由 token 表达：

- **Button**：主按钮 `#A4B98A` 底 + `#090C0B` 字（9.25:1），hover `#B7CBA0`；危险按钮 `#6E4448` 底 + 米白字；圆角 6px。次要按钮为深表面 + 绿灰边。
- **Input**：近黑凹面 `#080C0A`，默认 1px `#26332B` 边，focus 变苍白灰绿 + 2px 14% 焦点环；错误使用 `--disturbed-text`，不复用 focus 色。
- **Card**：`--dusk` 底 + 1px 暗边；不叠纸纹；强调卡只提高边框与标题层级。
- **Dialog**：`#222C25` 表面 + 1px 强调边 + 深阴影；危险确认靠按钮与文案，不靠红色大面积铺底。
- **Table**：表头 `#141C17`，行线 hairline；行 hover 用 4.5% 白叠层；状态只用 Badge。
- **Tabs**：文字 + 1px 苍白灰绿指示线；选中只改文字与线。
- **Badge**：危险 / 警告 / 未知（灰）/ 正常 / 待核实，文字语义固定，不因体系改变。
- **Navigation**：顶栏 `--dusk` + 扫描线纹理；当前项用 1px 强调线与编号，不用色块。
- **Tooltip**：原生 `title` 与焦点提示，不引入第三方浮层库；文字使用 `--text-primary` 与 `--surface-overlay`。
- **Select**：沿用 `--input-*` 与原生控件，`color-scheme` 随明暗切换。
- 圆角：3px（标签/小控件）/ 6px（按钮/卡片）/ 10px（浮层），不使用胶囊按钮（状态 pill 除外）。

---

## 19. Contrast & Boundaries

| 组合 | Dark | Light |
| --- | --- | --- |
| text-primary / bg | 14.65:1 | 15.20:1 |
| text-secondary / bg | 11.15:1 | 10.26:1 |
| text-muted / bg | 6.41:1 | 5.86:1 |
| text-muted / surface | 4.71:1 | 6.45:1 |
| on-brand / brand | 9.25:1 | 5.91:1 |
| danger text / bg | 7.23:1 | 5.80:1 |
| success text / bg | 8.58:1 | 5.64:1 |
| info text / bg | 8.41:1 | 5.89:1 |
| focus ring / bg | 9.25:1 | 5.24:1 |

边界：

- `--ash`（3.15:1）只用于装饰编号与结构线，不承载正文。
- 危险色只给危险、异常、失败；不作为装饰、不用于 hover 高亮。
- 扫描线、噪点、失真不得覆盖正文、输入区、结果 Markdown 与弹窗内容。
- 两套体系共用状态语义与交互，UNCANNY 不改变任何业务含义。
- 切换体系后，键盘焦点、错误、禁用、加载、空态与移动端布局仍然完整。
