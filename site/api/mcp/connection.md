---
title: "MCP 工具 · 连接与管理站"
description: "连接与管理站组的 MCP 工具，仅在市场包入口注册，负责远程连接、状态查询与管理站打开。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页包含连接与管理站组 4 个工具。

## remote_connect

连接远程 deck-loop 系统，推荐浏览器授权，凭据不进对话。

- 适用模式：仅市场包入口注册
- 远程模式对应端点：POST /api/auth/account/login、POST /api/auth/token/issue
- 出处：`mcp-server/src/tools/account.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `apiUrl` | `string` | 是 | deck-loop API 基址（含 /api 前缀）；格式：uri |
| `email` | `string` | 否 | 仅密码直连时需要；格式：email |
| `password` | `string` | 否 | 密码直连形态（缺省走浏览器授权）；最小长度：1 |
| `open` | `boolean` | 否 | 浏览器授权：自动打开授权页；默认值：true |

**返回要点**

- 成功：mode、apiUrl、tokenPrefix、expiresAt
- 超时：connected 为 false，并返回 loginUrl 与提示

**可能的错误**

- `BIZ_AUTH_CREDENTIALS` — 邮箱或密码错误

**备注**

推荐只传 apiUrl 走浏览器授权：插件在本机回环地址监听回调，打开网站授权页供你登录确认，token 自动回传，最长等待 120 秒。
也可传 email 与 password 直连，密码只在本机内存使用，不落盘。
apiUrl 须包含 /api 前缀，例如 https://你的域名/api。

**示例调用参数**

```json
{
  "apiUrl": "https://deckloop.example.com/api"
}
```

**原始描述（agent 读到的原文）**

> 连接远程 deck-loop 系统（与网站同库实时）。**推荐：只传 apiUrl（浏览器授权）**——自动打开网站授权页，用户以自己账号（passkey/密码均可）确认，token 自动签发回传，凭据不进对话；工具会等待最长 120s，超时返回 loginUrl 可重试。备选：email+password 直连（密码仅内存使用不落盘）。需要向用户索取 apiUrl——不要猜测；无服务端时用本地模式（默认）。

## remote_disconnect

断开远程连接并回到本地模式，本地库保留。

- 适用模式：仅市场包入口注册
- 出处：`mcp-server/src/tools/account.ts`

**参数**

无参数。

**返回要点**

- mode：local
- apiUrl、tokenPrefix、expiresAt 清空
- localDatabase：本地库路径

**可能的错误**

- 无列出的业务错误码。

**备注**

只清本地连接配置，不删除本地库、素材与产物。

**原始描述（agent 读到的原文）**

> 断开远程连接，回本地模式（本地库保留；远程 token 配置清除）。

## connection_status

查看当前连接模式、API 基址、token 前缀与本地库路径。

- 适用模式：仅市场包入口注册
- 出处：`mcp-server/src/tools/account.ts`

**参数**

无参数。

**返回要点**

- mode：local 或 remote
- apiUrl、tokenPrefix、expiresAt
- localDatabase

**可能的错误**

- 无列出的业务错误码。

**备注**

只读取本地配置，不发起网络请求。

**原始描述（agent 读到的原文）**

> 当前连接状态：local/remote、远程 apiUrl/token 前缀/到期、本地库路径。

## manage_open

打开图形管理站，本地模式为内嵌站点，远程模式为你的网站。

- 适用模式：仅市场包入口注册
- 出处：`mcp-server/src/tools/account.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `open` | `boolean` | 否 | 自动用系统浏览器打开；默认值：true |

**返回要点**

- mode：local 或 remote
- url：管理站地址
- note：说明文字

**可能的错误**

- 无列出的业务错误码。

**备注**

本地管理站只监听 127.0.0.1，随 MCP 进程存活；缺少 web 前端产物时返回错误（本地管理站未启用）。

**示例调用参数**

```json
{
  "open": true
}
```

**原始描述（agent 读到的原文）**

> 打开图形管理站：local=内嵌本地网站（同一套 web 前端连本地库，127.0.0.1 绑定）；remote=你的 deck-loop 网站。用户要「网页上看/管理素材/浏览版本」时用它。默认自动开浏览器；本地站随 MCP 进程存活。
