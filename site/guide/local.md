---
title: 本地模式与数据目录
description: 本地数据目录结构、DECK_LOOP_HOME、随包的本地库、内嵌管理站、与远程库的独立关系，以及备份与清除。
outline: [2, 3]
---

# 本地模式与数据目录

不连接任何服务器时，deck-loop 以本地模式运行：数据保存在本机目录，随包的 sql.js 提供本地库，MCP 进程直接读写同一份数据。本页说明目录结构、内嵌管理站、本地与远程的关系，以及备份与清除的方法。

<p class="dl-meta">适用模式：本地 · 内容依据：取自仓库文档（<code>mcp-server/src/paths.ts</code>、<code>mcp-server/src/tools/switchable-backend.ts</code>、<code>mcp-server/src/tools/local-backend.ts</code>、<code>server-node/src/local/local-core.ts</code>）</p>

## 数据存在哪里

默认目录是 `~/.deck-loop/`，可用环境变量 `DECK_LOOP_HOME` 指向其他目录。

```text
~/.deck-loop/
├── deck-loop.db      本地 SQLite 库
├── config.json       远程连接配置（存在时）
├── assets/           素材文件
├── artifacts/        导出产物
└── previews/         HTML 放映预览
```

| 路径 | 内容 |
|------|------|
| `deck-loop.db` | 本地库，保存创作物、版本、素材记录、品牌规范、话术与导出记录等数据 |
| `assets/` | 素材文件的内容寻址存储 |
| `artifacts/` | 导出产物的本地产物文件 |
| `previews/` | `preview_deck` 生成的独立 HTML 放映文件 |
| `config.json` | 远程模式的连接配置（mode、apiUrl、token 等），只在配置过远程连接时存在 |

## 本地库是什么

本地库是随包的 sql.js（纯 JavaScript 与 wasm，跨平台），默认不需要单独安装数据库服务。本地模式为单用户、免鉴权，MCP 进程在进程内直接调用域服务；本地库文件是 `deck-loop.db`。

本地库与线上 PostgreSQL 使用同一套域模型与表结构定义；市场包默认使用 sql.js 引擎，仓库内开发可通过环境变量 `DECK_LOOP_LOCAL_ENGINE` 选择引擎。

## 在网页上管理本地数据

`manage_open` 打开图形管理站。本地模式下，MCP 进程在 `127.0.0.1` 上启动内嵌管理站，使用与线上同一套 web 前端连接本地库；只监听本机回环地址，随 MCP 进程存活。远程模式下 `manage_open` 打开的是你的 deck-loop 网站。

本地管理站需要 web 前端产物：市场包内随包提供；仓库内开发时需先构建 web 并让 `DECK_LOOP_WEB_DIST` 指向构建产物目录，或保证 `server.cjs` 同级存在 `web/`。缺少产物时调用 `manage_open` 会返回本地管理站未启用的错误。

## 本地与远程独立

本地库与远程库相互独立：切换模式就是切换数据源。当前 32 个工具中没有本地与远程之间的同步工具，库与库之间不会自动同步；`remote_disconnect` 回到本地模式时会保留本地库。

## 备份与清除

备份本地数据时，退出正在使用该数据目录的 MCP 进程，然后复制整个 `~/.deck-loop/` 目录（设置了 `DECK_LOOP_HOME` 时复制对应目录）。目录中 `deck-loop.db`、`assets/`、`artifacts/`、`previews/` 与 `config.json` 都应包含。

彻底清除本地数据时，退出正在使用该目录的 MCP 进程后删除整个数据目录。删除后本地库、素材、产物与预览都无法恢复；远程系统中的数据不受影响。

## 下一步

- [常见问题](/guide/faq.html)
- [故障排查](/guide/troubleshooting.html)
