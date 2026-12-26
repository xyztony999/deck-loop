# 官网与文档站 — 主题与设计令牌（theme）

| 属性 | 值 |
|------|-----|
| 模块 | official-site（S-04） |
| 版本 | v1.0（2026-12-26） |
| 输入 | ADR-014 / `07-ui-design-language.md` v2.0 / `assets/brand/BRAND.md` / `prd-official-site.md` §7 / `site/index.md` §4 |

## 1. 主题形态

- **仅暗色**。VitePress 配置 `appearance: false`，不出现浅色主题与切换按钮。
- 三层色面沿用 ADR-014：页面底 → 表面 → 浮层；同一页面只有一层表面，不做卡中卡。
- 主色 `#6b8ab5` 只作 accent（链接、选中态、主按钮、焦点环、标题装饰条），不作大面积底色。
- 取值集中在 `.vitepress/theme/tokens.css`（`:root` 自定义属性）。其它样式文件、组件、配置只引用变量，不出现色值、字号、间距、圆角的字面量（`site/index.md` §6）。
- 不加载网络字体、第三方脚本、访问统计（PRD NFR-8、NFR-11）。

## 2. 颜色令牌

| 令牌 | 值 | 用途 | 对比度核对（WCAG 2.1 AA） |
|------|-----|------|------|
| `--dl-bg-page` | `#141414` | 页面底：两侧留白、侧栏底 | — |
| `--dl-bg-surface` | `#1f1f1f` | 表面：正文区、顶栏、代码块 | — |
| `--dl-bg-elevated` | `#262626` | 浮层：搜索弹层、下拉菜单、提示气泡 | — |
| `--dl-border` | `#2e2e2e` | 分隔线、表格线、代码块边框 | 界面边界 ≥ 3:1 对表面（`#2e2e2e` 对 `#1f1f1f` 作装饰线，不承担唯一边界信息） |
| `--dl-border-strong` | `#737373` | 输入框边框、可交互边界 | 对 `#1f1f1f` ≥ 3:1（实测约 3.5:1；F 阶段按「不达标只调令牌值」由 `#4a4a4a` 修正） |
| `--dl-text-primary` | `#e6e6e6` | 正文、标题 | 对 `#1f1f1f` ≥ 12:1 |
| `--dl-text-secondary` | `#a8a8a8` | 辅助说明、页脚、面包屑路径 | 对 `#1f1f1f` ≥ 6.5:1 |
| `--dl-text-tertiary` | `#8a8a8a` | 仅用于占位文字与不可交互的装饰性文字 | 不用于正文信息（F 阶段由 `#7a7a7a` 修正，原值对比度不足） |
| `--dl-primary` | `#6b8ab5` | 链接、选中态、焦点环、主按钮底、标题装饰条 | 对 `#141414` ≥ 5:1 |
| `--dl-primary-hover` | `#7d9ac4` | 主按钮悬停、链接悬停 | — |
| `--dl-on-primary` | `#141414` | 主按钮文字、选中指示条上的文字 | 对 `#6b8ab5` ≥ 4.5:1（白字对主色只有约 3.5:1，小字不合格，故不用白字） |
| `--dl-success` / `--dl-warning` / `--dl-danger` | `#6fae8a` / `#c9a45c` / `#d1706b` | 仅用于提示块的标题与「危险」提示块边框 | 均对 `#1f1f1f` ≥ 4.5:1 |
| `--dl-code-bg` | `#1a1a1a` | 行内代码底、代码块底 | 与表面区分靠明度差，不靠颜色 |
| `--dl-code-text` | `#d6d6d6` | 代码文字 | 对 `#1a1a1a` ≥ 10:1 |

> 对比度以 F 阶段实现后实测为准；上表数值不达标时只允许调整令牌值，不允许在别处覆盖。

## 3. 字体与排版

- 字体栈（不加载网络字体）：
  - 正文：`system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`
  - 代码：`ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", "Microsoft YaHei", monospace`
- 字号与行高：

| 角色 | 字号 | 行高 | 字重 | 说明 |
|------|------|------|------|------|
| 一级标题 h1 | 36px（小于 768px 时 28px） | 1.3 | 600 | 每页一个 |
| 二级标题 h2 | 26px | 1.35 | 600 | 带 3px 主色左竖条（内边距 12px） |
| 三级标题 h3 | 20px | 1.4 | 600 | 无装饰 |
| 正文 | 16px | 1.75 | 400 | 内容宽最大 688px（`site/index.md` §4.1） |
| 辅助文字 | 14px | 1.6 | 400 | 页面说明、页脚、图注 |
| 表格 | 14px | 1.6 | 400 | 表头 600 |
| 代码（块与行内） | 14px | 1.6 | 400 | 行内代码左右内边距 4px、圆角 4px |
| 首页主标题 | 48px（小于 768px 时 32px） | 1.15 | 700 | 首页 hero |

- 正文段落间距 16px；列表项之间 8px；标题上间距：h2 48px、h3 32px。
- 中文与拉丁字符、数字之间不手动加空格；标点用全角。

## 4. 间距、圆角、层级

- 间距刻度：4 / 8 / 12 / 16 / 24 / 32 / 48 / 64（px）。
- 圆角：行内元素 4px；输入框 6px；代码块、表格容器、提示块 8px；搜索弹层 10px。
- 层级：顶栏 20；左侧栏 10；搜索遮罩 50；搜索弹层 60（数值只在 `tokens.css` 定义）。

## 5. 组件样式

| 组件 | 规格 |
|------|------|
| 链接 | 主色文字，下划线只在悬停时出现；正文中链接不用按钮样式 |
| 主按钮（首页行动入口） | 底 `--dl-primary`，字 `--dl-on-primary`，圆角 8px，高 40px，左右内边距 20px；悬停 `--dl-primary-hover`；不用阴影 |
| 次按钮（首页第二入口） | 透明底，1px `--dl-border-strong` 边框，字 `--dl-text-primary` |
| 行内代码 | `--dl-code-bg` 底，`--dl-code-text` 字，圆角 4px |
| 代码块 | `--dl-code-bg` 底，1px `--dl-border` 边框，圆角 8px；顶部一行：左侧语言名（14px 次要色），右侧「复制」按钮（文字按钮，无底色）；复制后文字变为「已复制」，1.5 秒后恢复；不显示行号 |
| 表格 | 表头底 `--dl-bg-elevated`，行分隔 1px `--dl-border`，无纵向网格线；首列左对齐；窄屏时外层容器横向滚动（`overflow-x: auto`），页面整体不横向滚动 |
| 提示块 | 三级，标题固定为「提示」「注意」「危险」：无底色，1px 边框（提示=主色、注意=警告色、危险=危险色），左侧 3px 同色竖条，圆角 8px |
| 模式徽标（本地 / 远程 / 两者） | 14px 文字，1px `--dl-border-strong` 边框，圆角 4px，无底色，放在页面首段之后 |
| 生成的页面说明条 | 正文上方一行，14px 次要色，左侧 3px 主色竖条，文字「本页由脚本生成，内容取自代码」 |
| 页脚 | 文字链接 14px 次要色，上边框 1px `--dl-border` |
| 焦点环 | 2px `--dl-primary` 实线，外偏移 2px（`:focus-visible`） |
| 滚动条 | 可选细滚动条，颜色取 `--dl-border-strong`，不强制 |

## 6. VitePress 变量映射

在 `tokens.css` 里把 VitePress 默认变量接到 `--dl-*`（不改默认主题源码）：

| VitePress 变量 | 接到 |
|----------------|------|
| `--vp-c-bg` / `--vp-c-bg-alt` / `--vp-c-bg-soft` / `--vp-c-bg-elv` | `--dl-bg-page` / `--dl-bg-surface` / `--dl-bg-surface` / `--dl-bg-elevated` |
| `--vp-c-text-1` / `-2` / `-3` | `--dl-text-primary` / `--dl-text-secondary` / `--dl-text-tertiary` |
| `--vp-c-brand-1` / `-2` / `-3` | `--dl-primary` / `--dl-primary-hover` / `--dl-primary` |
| `--vp-c-divider` / `--vp-c-border` / `--vp-c-gutter` | `--dl-border` / `--dl-border` / `--dl-border` |
| `--vp-button-brand-bg` / `-text` / `:hover` 的底 | `--dl-primary` / `--dl-on-primary` / `--dl-primary-hover` |
| `--vp-code-block-bg` / `--vp-code-bg` | `--dl-code-bg` / `--dl-code-bg` |
| `--vp-font-family-base` / `-mono` | §3 字体栈 |
| `--vp-sidebar-width` | `272px` |
| `--vp-layout-max-width` | `1440px` |
| `--vp-home-hero-name-color` / `--vp-home-hero-name-background` | `--dl-text-primary` / 不设渐变 |

VitePress 默认主题在浅色和暗色两套变量上都给值；`appearance: false` 时暗色值生效。映射写在 `.dark` 选择器或 `:root`（以 F 实现实测为准，效果等同即可）。

## 7. 动效

- 过渡 150ms ease（颜色、边框、背景）；不使用大幅位移、视差、自动播放动画。
- 系统设置 `prefers-reduced-motion: reduce` 时关闭全部过渡与平滑滚动（PRD NFR-5）。

## 8. 品牌资产引用（`sync-brand.mjs`）

`assets/brand/` 是唯一来源（`assets/brand/BRAND.md`）。每次 `pnpm dev` / `pnpm build` 前把下表文件复制到 `site/public/brand/`（该目录不入库）；其余品牌资产（logo）在主题组件里经路径别名引用，不复制。

| 目标（`public/brand/`） | 来源（`assets/brand/`） | 用在哪 |
|------------------------|------------------------|--------|
| `favicon.ico` | `favicon.ico` | `<link rel="icon">` |
| `favicon.png` | `icon-64.png` | `<link rel="icon" type="image/png">` |
| `apple-touch-icon.png` | `icon-180.png` | `<link rel="apple-touch-icon">` |
| `og-image.png` | `og-image.png` | 首页与关于页的 `og:image`（绝对 URL） |
| `logo-full.svg` | `logo-full.svg` | 顶栏 logo（也可经别名直接引用源文件，二选一，F 阶段定） |

`head` 里配置 `og:type=website`、`og:title`、`og:description`、`og:image`（`https://deckloop.tonyxyz.cn/brand/og-image.png`）、`twitter:card=summary_large_image`；主题色 `theme-color` 取 `#141414`。

## 9. 响应式断点

与 `site/index.md` §4.4 一致：

| 断点 | 值 | 布局变化 |
|------|-----|---------|
| 宽屏 | ≥ 960px | 三栏：侧栏 272px · 正文 ≤ 688px · 页内目录 224px |
| 中屏 | 768–959px | 侧栏收进抽屉（顶栏出现菜单按钮）；页内目录收进正文顶部下拉条 |
| 窄屏 | 480–767px | 顶栏只保留 logo、搜索、菜单；首页英雄区单列 |
| 超窄屏 | < 480px | 正文两侧留白 16px；表格容器内横向滚动 |

## 10. 版本记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-12-26 | 初版：暗色三层色面与对比度核对、排版、间距圆角层级、组件样式、VitePress 变量映射、动效、品牌资产同步清单、响应式断点 |
