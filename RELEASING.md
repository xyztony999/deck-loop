# 发版规定 / Release Policy

> 适用范围：Deck-Loop（github.com/xyztony999/deck-loop）——插件 / npm 包（`deck-loop-mcp`）与云端服务 / Web 管理站。
> 核心原则：**插件发版 = 打 `v*` tag 走 release-plugin.yml；云端服务发版 = 推送 `main` 自动部署的独立链路。两条线互不绑定。**

## 一、两条发布线

| 线 | 触发 | 产物 |
|----|------|------|
| 插件 / npm 包 | push tag `v*` | `release-plugin.yml`：构建 server-node → web → mcp-server → `build-marketplace.mjs --version <tag>` → GitHub Release `deck-loop-plugin-<v>.zip` → npm 发布 `deck-loop-mcp@<v>`（OIDC Trusted Publishing）→ 回写 `marketplace.json`（url/sha256/version）并提交回 `main` |
| 云端服务 / Web 站 | push `main`（且变量 `BAOTA_DEPLOY=true`） | `deploy-baota.yml`：构建 server-node 生产包 → scp 到服务器 → SSH `git pull` + `deploy/baota/deploy.sh` 重启 + 健康检查 |
| 服务端部署包（不部署） | push `feat/**` 或手动 | `build-bundle.yml`：构建 bundle 作为 Actions 产物；提交信息含 `[bundle-staging]` 时直传服务器暂存目录 `/tmp/deck-loop-staging` |

## 二、什么改动才发版

- **插件 / npm 发版**：影响 `mcp-server/`、插件打包（`mcp-server/scripts/`）、随插件分发的 `web/` 产物、`plugin/` 清单时
- **云端服务发版**：影响 `server-node/` 或 `deploy/baota/` 时，`main` 推送自动部署（若 `BAOTA_DEPLOY` 未开则只构建不部署）
- **不发版（只 commit）**：纯文档（README、design 记录、profiles）、注释、不改变产物的 CI 调整
- 多个插件改动攒批打一个 tag，不逢 commit 必发

## 三、版本号方案

- 插件版本 = tag `vX.Y.Z`（如 `v0.2.5`）即唯一来源；`build-marketplace.mjs --version` 用它生成 zip 名、`manifest.json`、npm 包 `package.json` 与 `marketplace.json`
- 打 tag 前保持以下文件版本一致（当前基线 `0.2.5`）：
  - `mcp-server/package.json` 的 `version`
  - `.claude-plugin/marketplace.json` 的 `plugins[0].version`（静态手维，CI 只回写根 `marketplace.json`）
  - 根 `marketplace.json` 由 CI 自动回写，**不要手改**
- 云端服务/Web 站没有独立版本号，以 `main` 提交与部署记录为准

## 四、发版时机（默认手动）

- 插件发版：默认维护者明确说发版才打 tag
- 云端服务：`main` 推送自动部署（维护者合并前确认 CI 绿）
- 标签只在插件确有改动时打；服务端小改动不需要打 tag

## 五、发版 checklist（打 tag 前必做）

1. **查并行 WIP**：`git status`，只提交本次要发布的改动。
2. **查最新版本**：`git tag --list 'v*'`、`gh release list`，避免撞号（当前最新 v0.2.5）。
3. **同步版本**：`mcp-server/package.json` 与 `.claude-plugin/marketplace.json` 的版本号改成 `X.Y.Z`（根 `marketplace.json` 不动）。
4. **门禁**：`main` 上 `ci.yml` 绿（backend jest 117 用例；mcp SQLite 集成 + headless 三格式冒烟）；本地可先跑 `server-node`、`mcp-server` 构建与测试。
5. **同步文档（DR-03）**：功能/安装方式/端点有变化时更新 `README.md`、`plugin/README.md`、`deploy/README-node.md`。
6. **确认服务端部署**：如本次也改了服务端，确认 `deploy-baota.yml` 触发并绿（`BAOTA_DEPLOY=true`）。
7. **提交并推送 `main`**，等 CI 绿。
8. **打 tag 推送**：`git tag vX.Y.Z && git push origin vX.Y.Z`。
9. **观察 `Release Plugin` 工作流全绿**，逐项核对：
   - GitHub Release `vX.Y.Z` 已创建，资产含 `deck-loop-plugin-X.Y.Z.zip`，标题 `deck-loop plugin vX.Y.Z`
   - `marketplace.json` 的 `version`/`url`/`sha256` 已更新并自动提交回 `main`（`chore(marketplace): vX.Y.Z 插件包 sha256 [skip ci]`）
   - npm：`deck-loop-mcp@X.Y.Z` 已发布（npm 步骤 `continue-on-error`，失败不阻塞 zip 交付——需在 Actions 日志确认，失败时按下方恢复）
10. **通知升级**：ZCode / Claude Code 市场刷新重取；Cursor/Codex 等用 Release zip 或 `npx -y deck-loop-mcp@X.Y.Z`。

### 漏步恢复

- **版本不一致 / 构建失败**：删本地+远端 tag（`git tag -d vX.Y.Z && git push origin :refs/tags/vX.Y.Z`）→ 修正提交 → 重打同名 tag。
- **npm 发布失败**（OIDC / 权限 / 版本已存在）：zip Release 已成功的话不受影响；修复 Trusted Publisher 配置后用同一 tag 重跑 workflow（需要重打 tag）或手动发布。npm 同一个版本号只能发一次，已发布的不要重发。
- **marketplace.json 未回写**：本地跑 `node mcp-server/scripts/update-marketplace.mjs` 后提交 `marketplace.json` 回 `main`。
- **服务端部署失败**：看 `Deploy to Baota` 日志（常见：PostgreSQL 未起、服务器 git 拉取抖动、1.6G 内存 OOM——构建必须在 CI 完成）；修复后重新推送或手动 `Run workflow`。

## 六、安装与升级口径

- **ZCode**：设置 → 插件管理 → 发现 → `+` → 输入 `xyztony999/deck-loop` → 获取/重取
- **Claude Code**：`/plugin marketplace add xyztony999/deck-loop` → `/plugin install deck-loop@deck-loop`
- **Cursor / Codex 等**：下载 Release 的 `deck-loop-plugin-<v>.zip` 解压，MCP 配置指向包内 `server.cjs`（Node ≥ 20）；或 `npx -y deck-loop-mcp`
- **本地 / 远程模式**：本地开箱即用（sql.js）；远程用 `remote_connect` 登录 deck-loop 账号（与网站同库）
