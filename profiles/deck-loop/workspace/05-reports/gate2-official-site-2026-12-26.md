# Gate 2 验证报告 — 代码→交付门控（official-site）

**模块**：official-site（S-04，增量 official-site-20261226）
**扫描路径**：`site/`（`.vitepress/`、`scripts/`、`api-src/`、`api/`、`guide/`、`self-host/`、`index.md`、`about.md`、`404.md`）；关联文件 `.github/workflows/site.yml`、`.gitignore`
**检查时间**：2026-12-26
**执行方式**：主会话（执行注册表 `gate2: session`）
**输入**：Gate 1 报告 `gate1-official-site-2026-12-26.md`（PASS，3 WARN）；F 阶段交付报告；`interaction/site/index.md` §6 栈规则适用性表

## 1. 后端规则扫描

本模块无后端代码（纯静态站），后端清单**不适用**。

关联工作流 ADR-020（server-node 改动，不计入本模块，INFO 记录）：`pnpm build` 通过；`pnpm test` **17 套件 / 116 用例通过**（含新增 `self-hosted-web.spec.ts` 11 例）；web `typecheck` + 10/10 测试 + build 通过；mcp-server 重建后 **4 套件 / 42 用例通过**；生产部署两次 CD 成功（51952897444 / 51953223503）并经外网双健康判定。

## 2. 前端规则扫描（按 index.md §6 适用性表逐项）

| 规则组 | 适用 | 结果 | 证据 |
|--------|------|------|------|
| `<script setup>` + 组合式 API | 适用 | PASS | 主题组件 7/7 均为 `<script setup lang="ts">`（SiteLayout / SiteHome / SiteFooter / PluginVersion / GeneratedNotice / NotFoundView / SearchButton） |
| TypeScript 全量类型；禁 `any` | 适用 | PASS | `site/.vitepress`、`site/scripts` 中 `: any` / `as any` / `<any>` 命中 0 |
| 用户可见文案去 AI 味（ER-04、copywriting.md §1～§2） | 适用且更严 | PASS | `check:facts` 扫 22 个手写页 + 4 个注释层文件：禁用词 0、emoji 0；主会话独立扫描（`site/index.md`、`about.md`、`404.md`、`guide/`、`self-host/`、主题组件）emoji 0、禁用词 0 |
| 禁止硬编码（色值/字号/间距/圆角只在 `tokens.css`） | 适用 | PASS（1 INFO） | `theme/` 组件与样式、`config.ts` 中色值字面量仅 `config.ts:120` 的 `theme-color: #141414`（meta 不能引用 CSS 变量，与 `--dl-bg-page` 同值） |
| 不加载网络字体 / 第三方脚本 / 访问统计（NFR-8、NFR-11） | 适用 | PASS | 全量 grep（fonts.googleapis / gstatic / cdn. / analytics / baidu / umami / plausible / matomo / clarity / hotjar / 外链 `<script src>`）0 命中 |
| 实际验证（G-06） | 适用 | PASS | `pnpm build` + `pnpm preview` 真实浏览器（系统 Edge）跑 `check:search`：14 个验收词全部命中前 5、5 个两字词各命中 16 条、`zzzz` 显示「没有结果」、「版本」回车打开 `/guide/versions.html` |
| 内容与代码一致（NFR-6） | 适用 | PASS | `pnpm check:api`：32 工具（6 组）、56 端点（auth 8 / deck 11 / version 7 / deliver 9 / asset 21）、21 个错误码，生成物 15 页**零漂移**；`check:facts`：工具名 32、端点 56、错误码 21、环境变量词表 26 全部对上 |
| 链接有效（NFR-7） | 适用 | PASS | VitePress 构建期死链检查（未设 `ignoreDeadLinks`）通过，产物 37 个 HTML |
| 首屏体积（NFR-8） | 适用 | PASS | `check:budget`：脚本 65.8 KB / 100 KB，脚本+样式 88.7 KB / 150 KB（gzip） |
| Action / 字典 / 列表页 / 表单页 / 详情页 / Mock / 引擎用法（FX-006～121、F-01～20、自检 11 条） | 不适用 | — | 零 Action、无字典、无后端契约（index.md §2、§3、§6 已记录） |
| 文档版本与变更记录（FX-138～141） | 适用 | PASS | 9 份 PageSpec 均带版本记录；设计文档 changelog（D1 §10 / PRD §11 / 契约 §6）已填 |

## 3. 主会话独立复核（命令与结果）

| 命令 | 结果 |
|------|------|
| `cd site && pnpm check`（check:api → build → check:facts → check:budget） | 通过；build 3.63s，产物含 sitemap.xml 与 robots.txt；`sync-brand` 复制 6 个品牌文件 |
| `cd site && pnpm check:search` | 通过（system Edge，channel=msedge）：14 验收词 + 5 两字词 + 无结果 + 回车断言 |
| `cd server-node && pnpm build && pnpm test` | build 通过；17 套件 / 116 用例通过 |
| `cd mcp-server && pnpm build && pnpm test` | build 通过；4 套件 / 42 用例通过 |
| `cd web && pnpm typecheck && pnpm test && pnpm build` | typecheck 通过；10/10；build 通过 |
| `pnpm install --frozen-lockfile`（server-node / web / site） | 均通过（lockfile up to date） |

## 4. 问题处置（F 阶段报告 → 主会话）

| 发现 | 处置 |
|------|------|
| `assets/brand/*.svg` 与 `web/public/logo.svg` 的 XML 注释含 `--dl-*`（XML 注释不允许 `--`，浏览器拒绘） | **已修**：6 个 SVG 的注释改为「(token dl-primary)」写法；站点顶栏沿用 F 阶段的 `logo-full.png`（由 `sync-brand` 从 `logo-full-800w.png` 复制），无需再改 |
| `theme.md` 两个令牌对比度不足（`--dl-border-strong #4a4a4a` 1.86:1、`--dl-text-tertiary #7a7a7a` 3.84:1） | **已修**：`tokens.css` 已改为 `#737373`（约 3.5:1）与 `#8a8a8a`；`theme.md` 同步令牌值与说明 |
| `ZCODE_HTTP_PROXY` 不在仓库 `process.env` 读取范围内 | **已记入契约**：`api-official-site-content.md` §4.2.2.1 增加显式白名单例外说明 |
| 生成页「禁止手改」注释位于 frontmatter 之后（VitePress 要求 frontmatter 在文件最前） | **已记入契约**：`api-official-site-content.md` §4.1.4 改为「frontmatter 在最前，其后紧跟生成物注释」 |
| 导航与侧栏用 `/about.html` 等 `.html` 后缀 | 接受（D1 §5.1 不启用 `cleanUrls`，静态服务器直开可用） |
| `404.md` 为 `<NotFoundView />` 挂载形式 | 接受（VitePress lean hydration 限制；未知路径与 `/404.html` 均已验证显示正常） |
| `BIZ_MANAGE_UI_UNAVAILABLE` 未入错误码参考 | 接受（mcp-server 工具级错误码，非 REST 错误码；PRD §5.4 错误码页范围为 REST 信封与 §4.3.3 注册表） |
| `deploy/README-node.md` 4 处旧口径、`README.md` 2 处旧口径、`deploy/README-node.md` init-schema 路径 | **已修**：按 ADR-020 与真实路径/命令改正；README 增补 `site/` 行与测试口径 |
| `plugin/skills/deck-loop/SKILL.md` 素材格式缺 `jpeg` | **已修**：改为 `jpg/jpeg/png/svg/webp`（与代码白名单一致） |
| `web` 编辑弹层辅色上限 5 与后端允许 16 不一致 | 保留现状（页面同时写明 Web 编辑 5 个与接口 16 个，属既有设计差异，不影响本模块） |

## 5. 未验证项（WARN，非阻塞，按用户策略继续并记录）

| # | 项 | 原因 / 后续 |
|---|----|------------|
| W1 | `site.yml` 的 `deploy` 作业首次真实执行（scp → rsync → 发布后三条正文断言） | 依赖 DNS（阿里云 A 记录 `deckloop → 39.96.50.69`）、宝塔新建纯静态站（根 `/www/wwwroot/deckloop.tonyxyz.cn`，目录已预建属主 www）与 SSL 证书；三项完成后重跑工作流即可闭环。`check` 作业逻辑与本地 `pnpm check` 等价 |
| W2 | 多浏览器验收（NFR-12：Chrome / Firefox / Safari） | 本机仅有系统 Edge；发布上线前由用户或后续在主流浏览器各开一遍 |
| W3 | 可访问性自动扫描（axe 等） | 未接入工具；已按令牌核对对比度、设焦点环与 reduced-motion、全部入口键盘可达；留待发布前补跑 |
| W4 | `pnpm dev` 开发服务器 | 未单独启动验证；`pnpm build` + `pnpm preview` 已覆盖构建与预览路径 |

## 6. 总结

**判定：PASS（0 FAIL；WARN 4 项，均为环境/后续验证项，按用户策略继续并记录）**

- 阻断集合：`check:api`（零漂移）、`build`（零死链）、`check:facts`（词表/禁用词/emoji）、`check:budget`（65.8/88.7 KB）四项通过，主会话独立复跑确认
- 搜索验收（NFR-4）真实浏览器通过
- 内容规模：15 个生成页（32 工具 / 56 端点 / 21 错误码）+ 22 个手写页（19 指南与自部署 + 首页 / 关于 / 404）
- 关联 ADR-020 改动：build + 17/116 用例通过，已上线并双健康验证
