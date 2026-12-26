---
title: 数据库与服务端
description: 建库建用户、init-schema 建表、服务端环境变量、构建产物获取、启动方式与单实例运行说明。
outline: [2, 3]
---

# 数据库与服务端

本页在一台新服务器上准备 PostgreSQL、建表、配置环境变量、获取构建产物并启动 deck-loop-core。命令可直接复制执行，其中的域名、密码与目录按你的服务器替换。

<p class="dl-meta">适用对象：自部署者 · 内容依据：取自仓库文档（<code>deploy/README-node.md</code>、<code>deploy/deck-loop.env.example</code>、<code>server-node/src/common/configure-app.ts</code>、<code>server-node/src/scripts/init-schema.ts</code>、<code>server-node/src/main.ts</code>）</p>

## 数据库

1. 安装并启动 PostgreSQL（宝塔软件商店安装 PostgreSQL，或执行 `apt install postgresql`）。
2. 创建数据库用户与数据库：

```bash
sudo -u postgres psql -c "CREATE USER deck_loop WITH PASSWORD '替换为你的密码';"
sudo -u postgres psql -c "CREATE DATABASE deck_loop OWNER deck_loop;"
```

3. 组装 `DATABASE_URL`：`postgresql://deck_loop:密码@127.0.0.1:5432/deck_loop`。密码建议使用十六进制字符（例如用 `openssl rand -hex 16` 生成），避免 URL 编码问题。
4. 应用启动时不会自动建表（`synchronize=false`）。首次部署在服务器上执行一次建表脚本：

```bash
cd /www/wwwroot/deck-loop && node server-node/dist/scripts/init-schema.js
```

目标库已存在本应用的任一表时，脚本会拒绝执行；确需对空库或开发库强制对齐可加 `--force`（可能删列，先备份）。

从旧结构升级时，先干跑确认再执行迁移脚本：

```bash
cd /www/wwwroot/deck-loop && node server-node/dist/scripts/migrate-web-agent.js --dry-run
cd /www/wwwroot/deck-loop && node server-node/dist/scripts/migrate-web-agent.js
```

## 环境变量

环境变量写在 `/www/wwwroot/deck-loop/.env`，由宝塔 Node 项目界面、PM2 配置或加载器读取。

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `PORT` | 否 | `8080`（宝塔部署示例 `18080`） | Node 服务监听端口 |
| `HOST` | 否 | `0.0.0.0`（生产建议 `127.0.0.1`） | 监听地址；设为 `127.0.0.1` 时只允许本机网关访问 |
| `DATABASE_URL` | 是（生产必须配置） | 本地开发默认本地 `deck_loop` 库 | PostgreSQL 连接串：`postgresql://deck_loop:密码@127.0.0.1:5432/deck_loop` |
| `AUTH_TOKEN_SECRET` | 是（生产必须覆盖） | 仅供本地的默认值 | 会话令牌签名密钥，用 `openssl rand -hex 32` 生成 |
| `EXPORT_SIGN_SECRET` | 是（生产必须覆盖） | 仅供本地的默认值 | 导出下载凭证签名密钥，用 `openssl rand -hex 32` 生成 |
| `ASSET_URL_SECRET` | 是（生产必须覆盖） | 仅供本地的默认值 | 素材限时 URL 签名密钥，用 `openssl rand -hex 32` 生成 |
| `ASSET_STORAGE_DIR` | 否 | `./data/assets` | 素材文件存储目录，建议 `/www/wwwroot/deck-loop/data/assets` |
| `ASSET_URL_PUBLIC_BASE_URL` | 是（生产必须配置） | `http://localhost:8080/api/files` | 素材限时 URL 公共前缀，生产填 `https://你的域名/api/files` |
| `EXPORT_DOWNLOAD_BASE_URL` | 是（生产必须配置） | `http://localhost:8080/api` | 导出下载 URL 公共前缀，生产填 `https://你的域名/api` |
| `WEB_DIST_DIR` | 否 | 未设置（不自托管） | Web 构建产物绝对路径；设置后 Node 进程托管 Web 管理站（静态文件 + SPA 兜底），目录下须有 `index.html` |
| `AGENT_CONTENT_MAX_MB` | 否 | `2` | agent 直写 `content` 上限（MB），同时决定 JSON 请求体限额的基数 |
| `EXPORT_ARTIFACT_MAX_MB` | 否 | `50` | 导出产物回传大小上限（MB） |
| `EXPORT_ARTIFACT_DIR` | 否 | `./data/exports` | 导出产物落盘目录 |

三个密钥不要写默认值，也不要用示例值；生成命令为 `openssl rand -hex 32`，每个密钥单独生成。

## 获取与构建产物

方式一：CI 产物。推送 `main` 且仓库开启部署变量后，`.github/workflows/deploy-baota.yml` 在 GitHub Actions 构建 `server-node` 与 `web`，上传 `deck-node-*.tgz` 与 `deck-web-*.tgz` 到服务器 `/tmp/deck-loop-deploy`，再由 `deploy/baota/deploy.sh` 解包、发布、重启并做健康检查。服务器只接收产物，不在服务器上安装依赖或构建。

方式二：源码构建。在本地或构建机执行：

```bash
cd server-node && pnpm install --frozen-lockfile && pnpm build
cd ../web && pnpm install --frozen-lockfile && pnpm build
```

构建完成后把 `server-node/dist`、生产依赖与 `package.json` 上传到 `/www/wwwroot/deck-loop/server-node`，把 `web/dist` 内容上传到 `/www/wwwroot/deck-loop-web`。

::: tip 提示

不要在内存小的服务器上安装依赖或执行构建；服务器只接收构建产物。web 产物与 `server-node` 产物一起更新，更新后重启 Node 进程。

:::

## 启动

在项目目录 `/www/wwwroot/deck-loop` 下可以用以下方式启动：

```bash
node server-node/dist/main.js
```

或使用根目录的启动脚本：

```bash
pnpm start
```

也可以由宝塔「Node 项目」托管启动脚本，或使用 PM2：

```bash
pm2 start server-node/dist/main.js --name deck-loop-core --max-memory-restart 300M
pm2 save && pm2 startup
```

启动日志应包含两句关键信息：API 前缀为 `/api`，以及 Web 管理站是否自托管（已设置 `WEB_DIST_DIR` 且目录内有 `index.html` 时显示「Web 管理站自托管」与产物目录；否则显示未自托管提示）。

## 单实例运行

会话撤销表与登录失败计数保存在进程内存，因此只运行一个 Node 实例；重启会清空登录失败计数与已撤销的会话记录。个人 API token 校验每次查库，吊销即时生效。多实例部署前需要引入共享会话存储。

## 下一步

- [网关与域名](/self-host/gateway.html)
- [验证与运维](/self-host/operations.html)
