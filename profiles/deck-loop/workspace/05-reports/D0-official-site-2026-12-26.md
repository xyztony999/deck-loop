# D0 需求澄清 · 官网（介绍 / API / 帮助文档）（2026-12-26）

模块：official-site（新模块，supporting 域，冷启动）

## 需求原文

> 给 deckloop 上官网，包括介绍、api、详尽的帮助文档等，注意注意不要乱加 ai 味道的提示词

## 澄清决策（主会话 AskUserQuestion，用户裁决）

| # | 分叉 | 决策 |
|---|------|------|
| 1 | 执行方式 | **多代理模式**：主会话编排；设计 D1→D4 一个子代理连续完成，门控只读子代理，前端一个子代理；编译/测试由主会话跑 |
| 2 | 阶段计划 | **全链 + WARN 继续**：D0→D1→D2→D3→D4→Gate 1→F→Gate 2；无后端阶段；门控 WARN 继续执行并记入报告 |
| 3 | 域名与部署 | **deckloop.tonyxyz.cn，宝塔纯静态站点**（根目录 `/www/wwwroot/deckloop.tonyxyz.cn`）。`api.deckloop.tonyxyz.cn` 继续承载应用。DNS、建站、证书由用户在面板操作，目录与发布流程由本流水线准备 |
| 4 | 关联的部署隐患 | **ADR-020 根治**（独立工作流，主会话执行，不计入本模块设计）：Node 自托管 Web 管理站 + `/api` 全局前缀常开，网关只做整站原样反代。官网「自部署指南」按 ADR-020 终态撰写 |

## 默认理解（主会话给定，用户未另选即生效）

| 项 | 取值 |
|----|------|
| 技术形态 | VitePress 静态站，仓内 `site/`（独立 pnpm 包，不进 server-node / web 的构建链）；产物为纯静态文件，无后端、无账号、无动态内容 |
| 语言 | 仅中文 |
| 主题 | 仅暗色，沿用品牌设计语言（见硬约束 2） |
| API 参考的生成 | MCP tools 与 REST 端点两份参考页均由脚本从代码生成，生成物入仓，CI 校验漂移 |
| 内容范围（基线） | 介绍；快速开始；帮助文档（使用流程、Web 管理站各页面、本地模式、FAQ、故障排查）；API 参考；自部署指南；许可证与仓库链接 |

## 硬约束

1. **文案口径**（用户明示，双重强调）。官网与文档全部直白陈述功能与操作步骤。禁止：emoji 与感叹号堆砌；口号式夸赞；「强大 / 轻松 / 一键 / 赋能 / 极致」类形容；空洞的同义反复；把实现细节或内部黑话当卖点（如「推理消耗你的 coding plan」）。给 agent 的示例指令必须真实可用、与工具流程对得上，以 `plugin/skills/deck-loop/SKILL.md` 与 `mcp-server/src/tools/` 的实际 schema 为准。写入 PRD 验收标准与 D4 文案规范，Gate 逐页检查。与引擎规则 ER-04 同向且更严。
2. **设计语言**。品牌暗色、单一分层（页面底 `#141414` → 表面 `#1f1f1f` → 浮层 `#262626`）；禁卡中卡；`#6b8ab5` 只作 accent；不做浅色主题。logo 与图标取 `assets/brand/`（规范见 `assets/brand/BRAND.md`）。依据 ADR-014 与领导评审结论。
3. **内容准确性**。文档描述必须与代码一致，事实源见下节。不写尚未实现的能力；不确定的内容不写。
4. **不改动既有模块的设计结论**。官网只读引用现有能力，不新增、不修改 REST / MCP 接口。

## 内容事实源

| 内容 | 事实源 |
|------|--------|
| MCP tools（名称、参数、返回、错误） | `mcp-server/src/tools/*.ts`（register.ts 汇总）、`mcp-server/src/plugin-main.ts` |
| REST 端点（路径、入参、出参、错误码） | `server-node/src/**/*.controller.ts` 与同目录 AO / VO；`profiles/deck-loop/workspace/02-detailed/api/api-web-agent.md`、`06-node-api-conventions.md` |
| 鉴权（会话 `X-Auth-Token`、个人 token `X-Api-Token` / `dlpat_`） | `server-node/src/platform/`（AuthGuard、ApiTokenGuard、api-token.controller.ts） |
| 安装与连接方式（ZCode / Claude Code / Cursor / Codex；本地 / 远程；浏览器授权） | `plugin/README.md`、`plugin/skills/deck-loop/SKILL.md`、`plugin/commands/deck-connect.md`、`marketplace.json`、`.claude-plugin/marketplace.json` |
| 使用流程（outline → 整稿 → 定向调整 → 定稿 → 导出；版本树） | `plugin/skills/deck-loop/SKILL.md`、ADR-008/009、`02-detailed/prd/` |
| Web 管理站各页面 | `web/src/`（路由、视图）、`02-detailed/interaction/web/` PageSpec |
| 本地模式数据目录与内嵌管理站 | `mcp-server/src/paths.ts`、`mcp-server/src/tools/switchable-backend.ts`、`server-node/src/local/local-core.ts`、ADR-019 |
| 导出（PDF / PNG / PPTX，系统浏览器要求） | `mcp-server/src/tools/export.ts`、`mcp-server/src/render/`、ADR-015/017 |
| 自部署 | `deploy/README-node.md`、`deploy/deck-loop.env.example`、`deploy/nginx-deck-loop.conf`、`.github/workflows/`、ADR-020 |
| 品牌与许可证 | `assets/brand/BRAND.md`、`LICENSE`（AGPL-3.0-only） |
| 版本号 | `mcp-server/scripts/build-marketplace.mjs` 产出的 manifest、GitHub Release |

## 派生约束（D1–D4 输入）

- 模块性质：纯静态站。D3 的产物不是运行时接口，而是三份契约——API 参考页的内容生成契约（源文件 → 抽取字段 → 生成文件格式）、构建与发布契约（包位置、命令、产物、触发路径、部署目标、校验）、只读引用清单。
- 发布：CI 在路径命中（`site/**`、`assets/brand/**`、`mcp-server/src/tools/**`、`server-node/src/**` 及其 API 文档源）时构建并发布到服务器静态目录；构建阶段必须校验生成物无漂移、内部链接无死链。
- 面板侧前提：`deckloop.tonyxyz.cn` 是宝塔纯静态站点，不涉及反代与手写配置段（2026-12-26 事故的反面）。
- 技术风险（D4 / F 需给出结论与验收标准）：VitePress 内置本地搜索对中文的分词（验收：用「版本树」「远程」「导出」「素材」等词能搜到对应页面）；API 参考长表格的阅读体验；品牌 logo 的引用方式（避免多份拷贝漂移）。
- vue3-engine 前端栈规则的适用范围：自定义 Vue 组件、样式令牌、类型约束、文案规则适用；SPA 路由、请求层、AntdV 组件映射等规约不适用于 VitePress 内容页。D4 须写明适用范围，供 F 阶段与 Gate 2 扫描对齐。
