---
title: 验证与运维
description: 两条健康判定、首次使用步骤、备份与升级方法、日志位置、面板重写站点配置后的影响与许可义务。
outline: [2, 3]
---

# 验证与运维

部署完成后必须做两条健康判定，缺一不可。本页还说明首次使用步骤、备份与升级、日志与常见故障、面板重写站点配置后的影响，以及许可义务。

<p class="dl-meta">适用对象：自部署者 · 内容依据：取自仓库文档（<code>deploy/README-node.md</code>、<code>deploy/baota/deploy.sh</code>、<code>server-node/src/common/configure-app.ts</code>、<code>server-node/src/common/filters/biz-exception.filter.ts</code>、<code>LICENSE</code>）</p>

## 两条健康判定

1. 接口、`/api` 前缀与数据库往返：用合法格式的邮箱加错误密码调用登录接口，应返回 `BIZ_AUTH_CREDENTIALS`。

```bash
curl -s -X POST https://你的域名/api/auth/account/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"health@check.local","password":"x"}'
```

期望响应包含 `BIZ_AUTH_CREDENTIALS`。只返回 HTTP 200 不能说明正常，必须看响应正文。

2. 自托管 Web 管理站：访问首页，应返回以 `<!doctype html` 开头的 HTML。

```bash
curl -s https://你的域名/ | head -c 15
```

期望输出为 `<!doctype html`（不区分大小写）。

::: warning 注意

不能只看 HTTP 状态码。全局异常过滤器对未知路由也返回 HTTP 200 的错误信封（`{"status":false,"code":"500",...}`）。第 1 条回「系统繁忙，请稍后再试」表示前缀没对上（网关剥了前缀或服务端版本过旧）；第 2 条回 JSON 表示 `WEB_DIST_DIR` 未设置或目录下没有 `index.html`。

:::

## 首次使用

1. 浏览器打开站点，未登录会跳到登录页；先注册账号，再用邮箱与密码登录。
2. 进入「设置 → API token」签发个人 API token（明文以 `dlpat_` 开头，只显示一次）；默认有效期 90 天，可自定义 1 到 365 天或永久。
3. 在插件的 MCP 配置里填写 `DECK_LOOP_API_URL=https://你的域名/api` 与 `DECK_LOOP_API_TOKEN`，或走浏览器授权流程；连接方式见[连接远程账号](/guide/connect.html)。
4. 在 agent 会话里调用 `connection_status` 确认模式为 `remote`，再开始创作。

## 升级

1. 拉取新产物：由 CI 自动构建并上传 server-node 与 web 部署包，或手动在构建机重新构建后上传 `server-node/dist`、生产依赖与 `web/dist`。
2. 更新文件：`deploy/baota/deploy.sh` 会解包到临时目录并校验 `index.html`，再用 `rsync -a --delete --exclude='.*'` 同步到 Web 目录（清理旧的内容哈希文件，保留面板点文件）；手动更新时同样不要漏掉 `--delete`。
3. 重启 Node 进程（宝塔 Node 项目重启或 `pm2 restart deck-loop-core`）。web 产物与 server-node 产物一起更新。
4. 重跑两条健康判定。数据库结构有变更时，按顺序先运行对应脚本（例如 `init-schema.js` 或 `migrate-web-agent.js`，升级旧库先加 `--dry-run` 确认）。

## 备份

PostgreSQL 逻辑备份：

```bash
pg_dump -U deck_loop -h 127.0.0.1 deck_loop | gzip > deck_loop-$(date +%F).sql.gz
```

同时备份素材与导出产物目录：`ASSET_STORAGE_DIR`（默认 `./data/assets`，部署示例为 `/www/wwwroot/deck-loop/data/assets`）与 `EXPORT_ARTIFACT_DIR`（默认 `./data/exports`）。素材与导出产物文件不在数据库里，需要单独备份；Web 管理站构建产物可重新构建，无需备份。

## 日志与排障

应用日志在宝塔 Node 项目日志界面查看，或使用 `pm2 logs deck-loop-core`；宝塔 Node 日志示例路径为 `/www/wwwlogs/nodejs/deck_loop.log`。

| 现象 | 原因 | 处理 |
|------|------|------|
| 启动报 `EADDRINUSE` | 端口被占用，或旧进程未退出 | 结束占用端口的进程，或修改 `PORT`；确认只运行一个实例 |
| 所有接口回「系统繁忙，请稍后再试」 | 网关剥了 `/api` 前缀，或 `proxy_pass` 带了 URI（尾斜杠或路径） | 检查网关配置，改为 `proxy_pass http://127.0.0.1:18080;`，不带尾斜杠或路径 |
| 首页回 JSON 错误信封 | `WEB_DIST_DIR` 未设置，或目录下没有 `index.html` | 检查 `.env` 中的 `WEB_DIST_DIR` 指向 web 构建产物目录且存在 `index.html`，重启 Node；启动日志会提示是否自托管 |

面板重写站点配置后的影响：若站点被面板重建为「反向代理」项目，只要目标仍是整站反代到 Node（`proxy_pass http://127.0.0.1:18080;` 不带 URI），网站与 API 都可用，不需要人工再改配置。若面板把反向代理规则清空（生成空的代理段），站点会不可用；重新添加目标 `http://127.0.0.1:18080` 的反向代理，并用上面的两条健康判定确认。

## 许可义务

::: tip 提示

deck-loop 使用 AGPL-3.0-only 许可证。通过网络向他人提供修改后的版本时，需要向使用者提供修改后的源码；原文见 <a href="https://github.com/xyztony999/deck-loop/blob/main/LICENSE" target="_blank" rel="noopener">LICENSE</a>，说明见[关于 deck-loop](/about.html)。

:::

## 下一步

- [故障排查](/guide/troubleshooting.html)
- [自部署概览](/self-host/index.html)
