# deck-loop 后端部署 — Node/NestJS 版

> v3 技术栈。v1 的 Java 部署说明已随 v1 归档作废。
> **ADR-020（2026-12-26）**：`/api` 前缀由服务端持有（`setGlobalPrefix('api')` 常开），
> 网关只把整站原样反代到 Node，不剥前缀；设置 `WEB_DIST_DIR` 后 Web 管理站也由 Node 进程
> 托管（静态文件 + SPA 兜底）。旧写法「Nginx 静态根 + `/api/` 剥前缀反代」不再受支持。

## 运行时

- **Node 24（LTS）** 为部署目标（宝塔 Node 版本管理器安装）；工程 `engines.node >= 20`，开发机 22 与服务器 24 同源验证

## 拓扑（ADR-020）

```
浏览器 ──HTTPS 443──> 网关（整站原样反代，不剥前缀；宝塔「反向代理」项目默认生成物）
                        │  proxy_pass http://127.0.0.1:18080;
                        ▼
             deck-loop-core（Node，HOST=127.0.0.1）
               ├─ /api/**        NestJS 控制器（含 /api/files 文件流、/api/deliver/export/download）
               └─ 其余 GET/HEAD   Web 管理站（WEB_DIST_DIR：/www/wwwroot/deck-loop-web 静态文件 + SPA 兜底）
                        ▼
                 PostgreSQL（deck_loop 库；与 UniGate 共用实例、不同 database）
coding agent ──MCP 远程模式（X-Api-Token）──> https://<域名>/api/...（同一入口）
```

为什么这样切：2026-12-26 站点在面板里被重建为「反向代理」项目后，写在 Nginx 手写段里的
静态根、SPA 兜底与前缀剥离全部丢失，整站回 HTTP 200 的错误信封。前缀与静态站收归服务端
之后，面板保存、重挂证书、重建项目都只影响「整站反代到 18080」这一条原生规则。

> **ADR-016（2026-11-24）**：持久层已由 MongoDB 迁至 PostgreSQL（TypeORM）。服务器只跑**一个数据库进程**；
> MongoDB 已于 2026-11-24 完成迁移并从服务器**卸载**（下文「PostgreSQL 切换 runbook」保留为流程存档）。

## 1. 服务器准备（宝塔）

1. 宝塔 → 软件商店 → **Node 版本管理器**：安装 **Node 24**（当前 LTS，部署目标版本；工程 engines 下限 >=20，本机 22 开发同源）
2. PostgreSQL：宝塔软件商店安装 **PostgreSQL**（或 `apt install postgresql`），建库建用户：
   ```bash
   sudo -u postgres psql -c "CREATE USER deck_loop WITH PASSWORD '<密码>';"
   sudo -u postgres psql -c "CREATE DATABASE deck_loop OWNER deck_loop;"
   # UniGate 同理另建库：CREATE DATABASE unigate OWNER unigate;（共实例，省一个数据库进程的内存）
   ```
   表/索引**不随应用启动自动建**（运行时 `synchronize=false` 红线）：首次由 `node server-node/dist/scripts/init-schema.js`
   （在 /www/wwwroot/deck-loop 下执行）一次性建表（见 runbook）；此后 schema 变更走显式脚本。密码建议用 hex（避免 URL 编码问题）

## 2. 上传工程

```bash
# 本机打包（不含 node_modules）
cd server-node && npm run build   # 确认 dist/ 最新
tar --exclude node_modules --exclude .git -czf ../deck-node.tgz .
# 【自动部署】main push 时 deploy-baota.yml 自动完成：runner 构建 server-node 与 web →
# 产物 deck-node-<sha>.tgz 与 deck-web-<sha>.tgz 上传 → deploy.sh 解包 → 发布 web 到
# /www/wwwroot/deck-loop-web → 重启宝塔启动脚本 → 健康检查（§6 两条判定）；失败时输出
# 宝塔日志尾部并以非零退出码结束。
#
# 【手工获取包】GitHub 仓库 → Actions → 最新 CI 运行 → Artifacts
# 下载 deck-loop-backend-deploy（deck-node-<sha>.tgz），上传到 /www/wwwroot/deck-loop/ 解压
cd /www/wwwroot/deck-loop && npm ci --omit=dev
```

## 3. 环境变量（/www/wwwroot/deck-loop/.env，宝塔 Node 项目界面或 PM2 ecosystem 填）

```ini
PORT=18080
HOST=127.0.0.1
# PostgreSQL（ADR-016；密码仅存本文件，不入仓库）
DATABASE_URL=postgresql://deck_loop:<密码>@127.0.0.1:5432/deck_loop
AUTH_TOKEN_SECRET=<随机长串>
EXPORT_SIGN_SECRET=<随机长串>
ASSET_URL_SECRET=<随机长串>
ASSET_STORAGE_DIR=/www/wwwroot/deck-loop/data/assets
# ADR-020：签发 URL（文件流与导出下载都在 /api 前缀下）
ASSET_URL_PUBLIC_BASE_URL=https://<你的域名>/api/files
EXPORT_DOWNLOAD_BASE_URL=https://<你的域名>/api
# ADR-020：web 构建产物目录（绝对路径）。设置后 Node 进程托管 Web 管理站（静态 + SPA 兜底）；
# 不设置则只提供 /api，首页由网关自己托管
WEB_DIST_DIR=/www/wwwroot/deck-loop-web
# ADR-018：AI 网关/渠道域退役——CONFIG_ENC_KEY / GATEWAY_CHANNELS / GLM_API_KEY
# 不再消费（旧 .env 中残留可删）；AI 产出唯一路径 = coding agent 经 MCP 直写。
# 可选：AGENT_CONTENT_MAX_MB（agent-create content 上限，缺省 2）
```

> 从 ADR-018 旧拓扑升级：把 `ASSET_URL_PUBLIC_BASE_URL` 从 `https://<域名>/files` 改为
> `https://<域名>/api/files`，加上 `WEB_DIST_DIR`，并按下节改网关规则。

生成随机串：`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## 4. 起服务（宝塔「Node 项目」二选一）

- **宝塔方式**：网站 → Node 项目 → 添加：项目目录 /www/wwwroot/deck-loop、启动脚本 `npm run start`（根 launcher：`node server-node/dist/main.js`）、Node 版本 24、端口 18080（与 `.env` 的 `PORT` 一致）、开启外网映射=否（走 §5 网关）、环境变量按上节填入
- **PM2 方式**（宝塔 Node 管理器内置；在 /www/wwwroot/deck-loop 下执行）：
  ```bash
  pm2 start server-node/dist/main.js --name deck-loop-core --max-memory-restart 300M
  pm2 save && pm2 startup
  ```

内存参考：Node 进程 ~120-200MB（`--max-memory-restart 300M` 兜底）——对比 v1 JVM 数百 MB，1GB 小机无压力。

## 5. 网关（ADR-020）

网关只做一件事：把整站原样反代到 `http://127.0.0.1:18080`（`proxy_pass` 不带 URI、不写
静态根、不剥 `/api` 前缀）。这正是宝塔「反向代理」项目（站点 → 反向代理 → 目标
`http://127.0.0.1:18080`）生成的默认配置，面板保存、重挂证书、重建站点之后无需人工再改。

- 宝塔方式：网站 → 添加站点时项目类型选「反向代理」，或站点设置 → 反向代理 → 添加
  （目标 URL 填 `http://127.0.0.1:18080`，**不要**加尾斜杠）。
- 自管 Nginx：见 `deploy/nginx-deck-loop.conf` 的 A 段（整站原样反代）或 B 段（Nginx
  自己托管 web 静态文件，只反代 `location /api/`，同样不剥前缀）。

## 6. 验证（两条判定缺一不可，ADR-020）

```bash
# ① 接口 + /api 前缀 + 数据库往返（合法格式邮箱 + 错误密码）
curl -s -X POST https://<你的域名>/api/auth/account/login \
  -H 'Content-Type: application/json' -d '{"email":"health@check.local","password":"x"}'
# 期望 {"status":false,"code":"BIZ_AUTH_CREDENTIALS",...}

# ② 自托管 Web 管理站：首页必须是 HTML
curl -s https://<你的域名>/ | head -c 15
# 期望 <!doctype html>
```

只断言 HTTP 200 是假绿：全局异常过滤器对未知路由也回 200 的错误信封（`{"status":false,
"code":"500",...}`）。① 回「系统繁忙」= 前缀没对上（网关剥了前缀或服务端版本太旧）；
② 回 JSON = `WEB_DIST_DIR` 未设置或路径下没有 `index.html`。

本地 MCP 开测（ADR-017，推荐形态）：`cd mcp-server && pnpm i && pnpm build && pnpm start`，
经 ZCode 插件（`plugin/`）或任意 MCP 客户端接入；数据落本机 `~/.deck-loop/`，不依赖本服务端。
云端服务保留为可选 BYO-key 网关 + 后续可选同步（Phase 4）底座。

> Tauri 桌面客户端已于 ADR-017 移除（git 历史可恢复）；原「安装版 API 基址注入」
> 注意事项随之作废。

## Web 管理站部署（ADR-018，web-mgmt-20261125）

web/ 为纯 Web 管理站（Vue3 + AntdV4，779f3d6 client/ 恢复剥 Tauri）：四功能组
（素材/Deck/版本树/预览放映+导出下载）直读直写云端 PG；**服务端零渲染**——预览/放映
在浏览器侧经共享 render-template 渲染，导出由 MCP 本地 headless 完成后回传。

### 构建

```bash
cd web
pnpm install          # pnpm 12
pnpm typecheck && pnpm test && pnpm build   # 三绿后产物在 web/dist/
```

- **同源部署（推荐）**：无需任何 env——API 基址缺省相对 `/api`，请求经网关原样转给 Node（§5，ADR-020）。
- **跨源部署**：构建前写 `web/.env.production`（gitignore）：
  `VITE_API_BASE_URL=https://api.<你的域名>/api`，再 `pnpm build`。
- 渲染模板经 TS 路径别名 `@render` 共享 `mcp-server/src/render/render-template.ts`
  （纯 TS 零 node 依赖）——构建机需保留仓库相对目录结构（web/ 与 mcp-server/ 同级）。

### 发布（ADR-020：随 CD 一起发布，Node 自托管）

- **自动**：`deploy-baota.yml` 同时构建 `web/dist`，打 `deck-web-<sha>.tgz` 随部署包上传；
  `deploy.sh` 解包到暂存目录、校验 `index.html` 后 `rsync -a --delete --exclude='.*'` 同步到
  `/www/wwwroot/deck-loop-web`（清掉旧的内容哈希文件，保留面板点文件），属主设 `www`。
- **手动（仅应急）**：
  ```bash
  cd web && pnpm install --frozen-lockfile && pnpm build
  tar -czf deck-web.tgz -C dist .
  scp -P <端口> deck-web.tgz root@<服务器>:/tmp/
  ssh -p <端口> root@<服务器> 'rm -rf /tmp/web.new && mkdir /tmp/web.new && tar -xzf /tmp/deck-web.tgz -C /tmp/web.new \
    && rsync -a --delete --exclude=".*" /tmp/web.new/ /www/wwwroot/deck-loop-web/ && chown -R www:www /www/wwwroot/deck-loop-web'
  ```
- 服务器 `.env` 须有 `WEB_DIST_DIR=/www/wwwroot/deck-loop-web`；Node 重启后自己托管静态文件
  （`/` 与 SPA 深链回 `index.html`，`/assets/*` 带内容哈希长缓存，其余短缓存，响应由 Node 压缩），
  网关不需要为 web 写任何 location（见 §5）。
- 旧目录里的历史哈希文件靠 `rsync --delete` 清理；手工发布时不要漏掉 `--delete`。

### 验证

1. 浏览器打开站点 → 未登录跳 `/auth`；注册/登录 → `/deck` 列表。
2. 设置 → API token → 签发（明文仅显示一次）→ 配置到 MCP 远程模式
   （`DECK_LOOP_MODE=remote` + `DECK_LOOP_API_URL=https://<域名>/api` + `DECK_LOOP_API_TOKEN`）。
3. 深链刷新（如 `/deck/<id>`、`/assets?tab=prompt`）不回 404（SPA 兜底生效）。

## 运维要点

- **更新版本**：本地 `npm run build` → 打包 `dist/ + package.json + pnpm-lock?`（或整包）上传 → `npm ci --omit=dev` → `pm2 restart deck-loop-core`
- **备份**：`pg_dump -U deck_loop -h 127.0.0.1 deck_loop | gzip > deck_loop-$(date +%F).sql.gz` + `/www/wwwroot/deck-loop/data/assets/` 目录（素材文件不在库里）
- **日志**：`pm2 logs deck-loop-core`（宝塔 Node 项目界面可看）
- **单实例假设**：会话撤销表/登录失败计数在内存——只跑一个实例；多实例前需引 Redis（代码已注释演进点）。个人 API token 校验每次查库（吊销即时生效，无内存撤销表，ADR-018）
- **web 更新**：由 CD 随部署包发布（见「Web 管理站部署」）；手工覆盖后无需重启进程（静态文件由 Node 读取，直接生效）

## PostgreSQL 切换 runbook（ADR-016，一次性；破坏性步骤均需人工确认）

目标：线上**零停机准备 + 一次重启切换**；Mongo 数据全程只读不动。

```bash
# A. 准备（应用仍跑在 Mongo 上，无影响）
#   1. 装 PostgreSQL + 建库建用户（见 §1）
#   2. /www/wwwroot/deck-loop/.env 追加 DATABASE_URL（MONGODB_URI 暂留，供迁移脚本读源）
printf '\nDATABASE_URL=postgresql://deck_loop:<密码>@127.0.0.1:5432/deck_loop\n' >> /www/wwwroot/deck-loop/.env
#   3. 新构建的部署包解到【暂存目录】（不动线上目录）
mkdir -p /www/wwwroot/deck-loop-staging && tar -xzf /tmp/deck-loop-deploy/<新包>.tgz -C /www/wwwroot/deck-loop-staging

# B. 建表 + 干跑（只读 Mongo，不写 PG）
cd /www/wwwroot/deck-loop && node server-node/dist/scripts/init-schema.js          # 目标库非空会拒绝
node server-node/dist/scripts/migrate-mongo-to-pg.js --dry-run                      # 逐表行数/样本/丢弃键

# C. 迁移 + 校验（幂等，可重跑追平切换窗口内的新写入）
node server-node/dist/scripts/migrate-mongo-to-pg.js                               # 聚合不一致退出码 1

# D. 切换（一次重启，秒级中断）——需确认后执行
#   暂存包替换线上目录（同 deploy.sh 解包：--no-same-owner + chown www）
#   → su -s /bin/bash www -c 'cd /www/wwwroot/deck-loop && nohup node server-node/dist/main.js >> /www/wwwlogs/deck-loop-cd.log 2>&1 &'
curl -s -X POST https://api.deckloop.tonyxyz.cn/api/auth/account/login \
  -H 'Content-Type: application/json' -d '{"email":"health@check","password":"x"}'
#   期望 BIZ_AUTH_CREDENTIALS（证明 PG 往返）；再用真实账号登录核对创作物/版本/渠道俱在

# E. 收尾（观察 1-2 天后，单独授权）
#   合并分支到 main（CD 接管）→ .env 移除 MONGODB_URI → 面板停 mongod → 回收 mongodb 依赖
```

**回滚**：D 步失败 → 线上目录换回旧包（旧包只认 `MONGODB_URI`）→ 重启即回 Mongo；Mongo 数据未动。
（切换后新应用写入 PG 的数据不会回灌 Mongo——测试环境可接受，切换后请尽快验证。）

## 导出渲染（ADR-015 服务端零渲染依赖；ADR-017 起本地 headless）

导出（PDF/图片/PPTX）渲染在**用户本地**执行（ADR-017：MCP 进程内 playwright-core
系统 Edge + pptxgenjs；原 Tauri WebView2 路径已随客户端移除），服务器**零渲染依赖**
——无需 Chromium、无需安装 CJK 字体、无需 swap 扩容，1GB 小内存服务器彻底解套。

服务端仅接收产物回传（`POST /deliver/export/upload`，multipart）：

- **EXPORT_ARTIFACT_MAX_MB**：产物大小上限（默认 50MB；multer limits 与 Service
  双重校验，超限拒绝 BIZ_EXPORT_UPLOAD_INVALID）。
- 产物落盘 `EXPORT_ARTIFACT_DIR`（默认 `./data/exports`），魔数白名单校验
  （PDF=`%PDF-`、PPTX/图片包 ZIP=`PK`）。
- 网站侧**无导出发起入口**（ADR-018）：导出记录页仅下载已回传产物；预览/放映
  为浏览器侧渲染（web/src/render 共享 render-template），不请求任何渲染端点。
