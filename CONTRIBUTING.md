# 参与贡献 / Contributing

Deck-Loop 用自然语言驱动 AI 生成与微调演示文稿，并提供 Web 管理站与版本树。形态（ADR-018）：coding agent 创作 + Web 管理站，云端 PG 单源；`mcp-server/` 双模式（local SQLite / remote 同库）；`plugin/` 是 ZCode 薄包装。动手改之前先读 [README](README.md) 与 [RELEASING.md](RELEASING.md)。

## 开发环境

| 依赖 | 版本 | 说明 |
|---|---|---|
| Node.js | 24（插件 / 服务端 CI 用） | `mcp-server` 要求 Node ≥ 20 |
| pnpm | 12（需 Node ≥ 22；精确版本由各包 `package.json` 的 `packageManager` 钉住） | 各包独立锁文件（CI 固定 pnpm 12）；依赖构建脚本的放行清单在各包 `pnpm-workspace.yaml` |
| PostgreSQL | — | 云端服务单源（本地 SQLite 用于 mcp-server local 模式 / 测试用 pg-mem） |

```bash
# 后端（NestJS + TypeORM/PostgreSQL，读 .env，缺省 8080）
cd server-node && pnpm i && pnpm build && pnpm run start:dev

# Web 管理站（Vite dev 5173，代理 /api → 后端）
cd web && pnpm i && pnpm dev

# MCP server
cd mcp-server && pnpm i && pnpm build
pnpm start        # local 模式（~/.deck-loop/ SQLite）
```

测试口径见 README「仓库状态」：后端 jest 套件、MCP 集成 + headless 三格式冒烟、web 行为测试与 typecheck/build；CI（`.github/workflows/ci.yml`）在 push/PR 上跑 backend 与 mcp 两个 job。

## 目录结构

```
server-node/       NestJS 10 + PostgreSQL/TypeORM 云端服务（唯一数据源，API 契约）
web/               Vue 3 + Ant Design Vue 管理站
mcp-server/        MCP server（28 tools，local/remote 双模式，headless 导出）与市场打包脚本 scripts/
plugin/            ZCode 插件薄包装（MCP 配置 + skill + /new-deck）
deploy/            部署文档与宝塔部署脚本
marketplace.json   根市场清单（CI 回写，不要手改）；.claude-plugin/marketplace.json（Claude/Cursor 清单）
profiles/deck-loop/  设计文档 / ADR / 门控报告（ai-project-engine）
```

## 分支与提交

- `main` 为主分支；可切短分支（`feat/<主题>`）再合并
- 提交信息采用 Conventional Commits（`feat:` / `fix:` / `chore(release):` / `chore(marketplace):`），中英文均可
- 只提交自己的改动；不要卷入其他会话的未提交文件
- `marketplace.json` 由 `Release Plugin` 自动回写并带 `[skip ci]` 提交，**不要手改根清单**；`.claude-plugin/marketplace.json` 与 `mcp-server/package.json` 的版本在打 tag 前手动对齐（见 RELEASING.md）
- 用户可见变化同步更新 README / plugin/README / deploy/README-node（引擎规则 DR-03）；改了设计架构后按引擎规则刷新 `doc-center.json`（DR-04）

## 约定与门禁

- 后端数据源改为 PostgreSQL（ADR-016）；API 契约冻结兼容，改契约要落设计文档
- 服务器只有 1.6G 内存：**构建/测试一律在 CI 或本地完成**，服务器只接收构建产物并跑 `deploy/baota/deploy.sh`
- `deploy-baota.yml` 连续 push 必须串行且只留最新（concurrency `baota-deploy`）；`build-bundle.yml` 默认不触碰服务器
- 测试不访问真实外网；MCP 的 headless 导出测试需要 Chromium/Edge（CI 自动装 Playwright chromium）
- npm 发布走 Trusted Publishing（OIDC，无 token）；`deck-loop-mcp` 的 package.json 由 `build-marketplace.mjs` 生成，不要手改发布面

## 报告问题

提 issue 时带上：使用方式（ZCode / Claude Code / Cursor / Codex / Web 站）、版本（`marketplace.json` 或 npm 版本）、复现步骤、相关日志；不要贴远程 token 或凭据。
