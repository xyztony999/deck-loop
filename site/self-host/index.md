---
title: 自部署概览
description: 在自己的服务器上运行 deck-loop 服务端与 Web 管理站需要哪些组件、按什么顺序部署，以及硬性约束。
outline: [2, 3]
---

# 自部署概览

在自己的服务器上运行 deck-loop 服务端，需要 PostgreSQL、Node 服务与一个网关。MCP 插件仍装在使用者本机，服务端负责账号、数据存储、Web 管理站托管与导出产物交付。本页说明组件、部署顺序与硬性约束。

<p class="dl-meta">适用对象：自部署者 · 内容依据：取自仓库文档（<code>deploy/README-node.md</code>、<code>deploy/deck-loop.env.example</code>、<code>deploy/nginx-deck-loop.conf</code>、<code>deploy/baota/deploy.sh</code>、<code>server-node/src/common/configure-app.ts</code>、<code>server-node/src/scripts/init-schema.ts</code>）</p>

## 部署拓扑

```text
浏览器 ──HTTPS 443──> 网关（整站原样反代，不剥前缀）
                        │  proxy_pass http://127.0.0.1:18080;
                        ▼
             deck-loop-core（Node 进程，HOST=127.0.0.1）
               ├─ /api/**       NestJS 控制器（全局前缀 api，含 /api/files 文件流）
               └─ 其余 GET/HEAD  Web 管理站（WEB_DIST_DIR：静态文件 + SPA 兜底）
                        ▼
                 PostgreSQL（deck_loop 库）

coding agent ──MCP 远程（X-Api-Token）──> https://你的域名/api/...
```

服务端持有 `/api` 全局前缀；网关只把整站原样反向代理到 Node，不剥前缀、不写静态根。设置 `WEB_DIST_DIR` 后，Node 进程同时托管 Web 管理站的静态文件与 SPA 兜底；不设置时 Node 只提供 `/api/`，由网关自己托管 Web 静态文件。导出渲染在用户本机的 MCP 进程执行，服务器不需要浏览器或中文字体。

## 前提

- Linux 服务器；构建在 CI 或本地完成，服务器只接收构建产物。
- Node 20 或更高版本；部署目标与 CI 使用 Node 24。
- PostgreSQL（单实例，一个 `deck_loop` 数据库）。
- 可选 Nginx 或宝塔面板：宝塔「反向代理」项目可以只靠默认配置完成整站反代；自管 Nginx 也可以自己托管静态文件后只反代 `/api/`。

## 硬性约束

- **构建不在服务器上做**：服务器内存不足以安装依赖与构建，构建在 CI 或本地完成，服务器只解包产物并重启。
- **运行时不自动建表**：应用 `synchronize=false`，首次部署用 `init-schema.js` 一次性建表；之后结构变更走显式脚本。
- **只运行一个实例**：会话撤销表与登录失败计数保存在进程内存；个人 API token 每次查库，吊销即时生效。多实例前需要引入共享存储。

## 部署顺序

先在[数据库与服务端](/self-host/server.html)准备 PostgreSQL、构建产物、环境变量与 Node 进程；再在[网关与域名](/self-host/gateway.html)配置整站反代或 `/api/` 反代、证书与请求体上限；最后按[验证与运维](/self-host/operations.html)完成两条健康判定、备份与升级设置。

## 章节入口

- [数据库与服务端](/self-host/server.html)：建库建用户、环境变量、建表与启动。
- [网关与域名](/self-host/gateway.html)：两种网关拓扑、HTTPS、请求体上限与升级注意事项。
- [验证与运维](/self-host/operations.html)：两条健康判定、首次使用、备份、升级与常见故障。

::: tip 提示

网关只做整站原样反代，`/api` 前缀由服务端持有；不要在网关层剥前缀，也不要在 `proxy_pass` 里写尾斜杠或路径。

:::

## 下一步

- [数据库与服务端](/self-host/server.html)
