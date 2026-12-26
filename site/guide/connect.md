---
title: 连接远程账号
description: 了解本地与远程模式的差异，通过浏览器授权、环境变量或配置文件连接自己的 deck-loop 系统。
outline: [2, 3]
---

# 连接远程账号

本页说明本地模式与远程模式的区别、三种配置方式的优先级、浏览器授权流程与凭据的安全边界，以及超时、查看状态与断开连接的处理。连接远程后，MCP 工具读写你的 deck-loop 系统，与 Web 管理站同库实时。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>plugin/README.md</code>、<code>plugin/commands/deck-connect.md</code>、<code>mcp-server/src/tools/account.ts</code>、<code>mcp-server/src/tools/switchable-backend.ts</code>、<code>web/src/views/connect/index.vue</code>、<code>web/src/services/connect.ts</code>）</p>

## 本地与远程

| 项目 | 本地模式 | 远程模式 |
|------|---------|---------|
| 数据来源 | 本机 `~/.deck-loop/` 下的 SQLite 本地库 | 你的 deck-loop 系统（与 Web 管理站同库） |
| 是否需要账号与服务器 | 不需要 | 需要账号与 API 基址 |
| 默认状态 | 默认模式，无需配置 | 配置后生效 |

两种模式的数据互相独立：切换模式就是切换数据源，本地库与远程库不会自动同步；当前 32 个工具中没有本地与远程之间的同步工具。

## 三种配置方式

优先级从高到低：环境变量 > 配置文件 > 默认本地。

### 环境变量（MCP 配置预置）

适合集中管理或多机部署。在客户端的 MCP 配置 `env` 字段填 `DECK_LOOP_API_URL` 与 `DECK_LOOP_API_TOKEN`：

```json
{
  "mcpServers": {
    "deck-loop": {
      "command": "npx",
      "args": ["-y", "deck-loop-mcp"],
      "env": {
        "DECK_LOOP_API_URL": "https://deckloop.example.com/api",
        "DECK_LOOP_API_TOKEN": "dlpat_..."
      }
    }
  }
}
```

环境变量优先于配置文件；`DECK_LOOP_API_URL` 须包含 `/api` 后缀。

### 配置文件

`~/.deck-loop/config.json` 写入：

```json
{
  "mode": "remote",
  "apiUrl": "https://deckloop.example.com/api",
  "token": "dlpat_..."
}
```

手工配置时，token 从 Web 管理站的「设置 → API token」签发，明文只在签发时显示一次。

### 默认本地

不填任何配置就是本地模式。ZCode 与 Claude Code 通过市场安装后，MCP 自动接线；只做本地创作时不需要配置。

### 浏览器授权（推荐）

浏览器授权不需要手工复制 token，所有工具通用。对 agent 说「连接我的 deck-loop 系统」或使用 `/deck-connect` 命令：

> **给 agent 的指令：**
> 连接我的 deck-loop 系统，API 基址是 https://deckloop.example.com/api（换成你的域名）。

## 浏览器授权步骤

1. agent 向你确认 API 基址后，只传 `apiUrl` 调用 `remote_connect`。
2. 插件在本机回环地址启动临时监听，并自动打开网站授权页 `/connect`。
3. 你在自己的系统上登录（可使用 passkey 或密码）并核对页面显示的连接请求，点「确认连接」。
4. 网站签发一个 90 天有效的个人 API token，并回跳到本机回环地址；token 自动回传插件。
5. 插件把连接配置写入 `~/.deck-loop/config.json` 并切换到远程模式，工具返回 `mode: remote`。

网站授权页显示「连接请求」与连接方名称、回传地址；确认后页面显示已授权。授权请求也可以在网站的 `/connect` 页看到并确认。

::: warning 注意

- token 只回传到本机回环地址（`127.0.0.1`、`localhost`、`[::1]`）；网站拒绝其他回调地址，防止 token 外泄。
- 浏览器授权过程中密码不进对话也不落盘；只传 `apiUrl` 时凭据不进对话。
- 授权页签发的 token 有效期 90 天；可在网站「设置 → API token」吊销，吊销立即生效。

:::

## 超时怎么办

浏览器授权最长等待 120 秒。超过时间未完成授权时，`remote_connect` 返回 `connected: false` 与 `loginUrl`。你可以打开返回的链接完成授权，或重新调用 `remote_connect`；也可以改用环境变量或配置文件方式，token 从网站设置页签发。

## 查看与断开

- `connection_status` 返回当前 `mode`、`apiUrl`、`tokenPrefix`、`expiresAt` 与 `localDatabase` 路径；它只读取本地配置，不发起网络请求。
- `remote_disconnect` 断开远程连接并回到本地模式：清除远程 token 配置，本地库保留。

## token 从哪里来

个人 API token 在 Web 管理站的「设置 → API token」页签发，明文以 `dlpat_` 开头，只在签发时显示一次；默认有效期 90 天，可自定义 1 到 365 天或设为永久。吊销即时生效，因为服务端每次校验都会查库。说明见 [Web 管理站 · 设置与连接授权](/guide/web/settings.html) 与 [REST 端点 · 账号、同步与个人 API token](/api/rest/auth.html)。

## 下一步

- [创作流程](/guide/workflow.html)
- [故障排查](/guide/troubleshooting.html)
