# 官网与文档站 — 自部署页（self-host）

| 属性 | 值 |
|------|-----|
| 模块 | official-site（S-04） |
| 页面 | `/self-host/`、`/self-host/server`、`/self-host/gateway`、`/self-host/operations` |
| 版本 | v1.0（2026-12-26） |
| 输入 | `prd-official-site.md` §5.5 / `official-site-architecture.md` §7.2 / ADR-020 / `deploy/README-node.md` / `deploy/deck-loop.env.example` |

内容一律按 **ADR-020 终态**撰写：`/api` 全局前缀常开、网关不剥前缀、`WEB_DIST_DIR` 设置后由 Node 进程托管 Web 管理站、签发 URL 指向 `/api/files` 与 `/api`、两条健康判定缺一不可。写页面时打开 `deploy/README-node.md`、`deploy/deck-loop.env.example` 逐条核对命令与变量名；`check:facts` 会校验环境变量名与 REST 路径。

## 1. 通用

- 四页共用 `site/index.md` §4 的三栏布局与 `guide.md` §1 的页面模板（frontmatter `outline: [2, 3]`；首段一行「适用对象：自部署者」+ 事实来源 `deploy/README-node.md`）。
- 代码块语言标注（`bash` / `ini` / `nginx` / `json`）。
- 不写具体版本号；不写未在 `deploy/` 中出现的脚本或变量。
- 每页末尾「下一步」指向下一阅读页。

## 2. `/self-host/` 自部署概览

| 区块 | 内容 |
|------|------|
| 首页段 | 一段：在自己服务器上运行 deck-loop 服务端需要什么，哪些组件可选（MCP 插件仍装在使用者本机） |
| 拓扑 | 文字分层图（与 `official-site-architecture.md` §7.2 一致）：浏览器 → 网关（整站原样反代）→ deck-loop-core（Node：`/api/**` 控制器 + `WEB_DIST_DIR` 自托管 Web 管理站）→ PostgreSQL；coding agent 经 `https://<域名>/api/...` 远程写入 |
| 前提 | 四条：Linux 服务器；Node 20 或更高（CI 与推荐版本 24）；PostgreSQL；可选 Nginx / 宝塔面板 |
| 章节入口 | 三个链接卡片位（无底色、无边框）：数据库与服务端、网关与域名、验证与运维，各一句「读完能做什么」 |
| 提示块 | ADR-020 口径：网关只做整站原样反代，前缀由服务端持有，不在网关剥 |

## 3. `/self-host/server` 数据库与服务端

| 小节 | 结构与要点 |
|------|-----------|
| 数据库 | 编号步骤：建用户与库（代码块，SQL）、`DATABASE_URL` 写法（`postgresql://用户:密码@127.0.0.1:5432/库名`）、说明密码用 hex 免转义；引导按 `deploy/README-node.md` 执行建表与迁移脚本（`init-schema`、`migrate-web-agent`，命令逐字取自 README） |
| 环境变量 | 表格：变量 / 必填 / 默认值 / 说明。至少覆盖 `PORT`、`HOST`、`DATABASE_URL`、`AUTH_TOKEN_SECRET`、`EXPORT_SIGN_SECRET`、`ASSET_URL_SECRET`、`ASSET_STORAGE_DIR`、`ASSET_URL_PUBLIC_BASE_URL`（`https://<域名>/api/files`）、`EXPORT_DOWNLOAD_BASE_URL`（`https://<域名>/api`）、`WEB_DIST_DIR`（web 构建产物绝对路径；设置即由进程托管 Web 管理站）、`AGENT_CONTENT_MAX_MB`（可选）。密钥类写「用 `openssl rand -hex 32` 生成」，不写示例真值 |
| 构建或获取产物 | 两条路径各给一种：CI 产物（`deploy/` 部署流程）或源码构建（`pnpm install`、`pnpm build`，web 另有 `pnpm build`）；提示块：不要在内存小的服务器上装依赖与构建（与 `deploy/README-node.md` 一致） |
| 启动 | 启动命令（`node server-node/dist/main.js` 或 `pnpm start`）与启动日志应包含的两句关键信息：API 前缀 `/api`、Web 管理站是否自托管 |
| 提示块 | 单实例运行说明（会话撤销表与登录失败计数在内存） |

## 4. `/self-host/gateway` 网关与域名

| 小节 | 结构与要点 |
|------|-----------|
| 两种拓扑 | 小表：A 整站原样反代到 Node（推荐，网关零手写规则）；B Nginx 自己托管 web 静态文件，只反代 `location /api/` |
| 拓扑 A | 一段说明 + 宝塔「反向代理」项目（站点类型选反向代理，目标 `http://127.0.0.1:18080`）生成的效果示意代码块（`nginx`）：`location ^~ / { proxy_pass http://127.0.0.1:18080; ... }`。注意块：`proxy_pass` 后**不要**尾斜杠或路径——带 URI 会改写请求路径，`/api/...` 到服务端就对不上了 |
| 拓扑 B | 代码块（`nginx`）：静态根指向 web 构建产物；`location /api/ { proxy_pass http://127.0.0.1:18080; }`（不剥前缀）；`/api/files` 与导出下载同样走 `/api/`；`client_max_body_size 60m` |
| HTTPS | 证书由面板或 certbot 签发；HTTP 跳转 HTTPS；只开 443 即可 |
| 域名与端口 | 单域名同源（API 基址填 `https://<域名>/api`）；`HOST=127.0.0.1` 使 Node 只被网关访问 |
| 提示块（危险） | 不要在网关层剥 `/api` 前缀；不要在 `proxy_pass` 里写尾斜杠；不要给站点写 `root` 指向空目录（`deploy/nginx-deck-loop.conf` 样例按 ADR-020 重写） |

## 5. `/self-host/operations` 验证与运维

| 小节 | 结构与要点 |
|------|-----------|
| 两条健康判定 | 编号两条，各给一条 `curl` 与期望片段：① `POST https://<域名>/api/auth/account/login`（合法格式邮箱 + 错误密码）返回 `BIZ_AUTH_CREDENTIALS`（证明前缀、路由与数据库往返）；② `GET https://<域名>/` 返回以 `<!doctype html` 开头的 HTML（自托管模式）。提示块：只看 HTTP 200 会误判——未知路由也回 200 错误信封 |
| 首次使用 | 注册账号 → 登录 → 设置页签发个人 API token（`dlpat_`）→ 插件里配置远程或浏览器授权（链接 `/guide/connect.html`） |
| 升级 | 编号步骤：拉新产物（CI 部署或手动）→ 重启 → 重跑两条健康判定；说明 web 产物与 server-node 产物一起更新 |
| 备份 | PostgreSQL 逻辑备份（`pg_dump` 示例）；素材与导出产物目录（`ASSET_STORAGE_DIR`、`EXPORT_ARTIFACT_DIR`） |
| 日志与排障 | 应用日志位置；常见现象三条（`EADDRINUSE`、网关剥前缀导致全部「系统繁忙」、`WEB_DIST_DIR` 未设置或路径不含 `index.html` 时首页回 JSON） |
| 许可义务 | 提示块：AGPL-3.0-only，通过网络向他人提供修改后的版本时须公开修改后的源码 |

## 6. 质量校验

| 项 | 结果 |
|----|------|
| FX-001～005 模块元信息 | 适用（`site/index.md` §1） |
| FX-006～016 Action、FX-017～020 字典、FX-021～121 列表/表单/详情 | 不适用（内容型静态页） |
| FX-122～125 路由 | 适用：四条路径与 `site/index.md` §5 一致 |
| FX-126～137 全局一致性 | 适用：文案（`copywriting.md`）、外链新标签页、焦点可见 |
| FX-138～141 版本记录 | 适用（§7） |

## 7. 版本记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-12-26 | 初版：四页结构与要点，按 ADR-020 终态（整站原样反代、`WEB_DIST_DIR` 自托管、`/api` 前缀、两条健康判定）撰写 |
