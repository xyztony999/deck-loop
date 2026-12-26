---
title: Web 管理站 · 设置与连接授权
description: 账户资料修改、API token 签发与吊销、外观设置，以及 /connect 连接授权页的流程与安全边界。
outline: [2, 3]
---

# Web 管理站 · 设置与连接授权

「设置」页位于 `/settings`，包含账户、API token、外观三个页签；`/connect` 是 MCP 插件的连接授权页。本页说明每个区域的用法与相关规则。

<p class="dl-meta">适用模式：远程（本地模式可通过内嵌管理站访问同一套页面） · 内容依据：取自仓库文档（<code>web/src/views/settings/</code>、<code>web/src/views/connect/index.vue</code>、<code>web/src/services/connect.ts</code>、<code>server-node/src/platform/api-token.controller.ts</code>、<code>profiles/deck-loop/workspace/02-detailed/interaction/web/settings/settings.md</code>）</p>

## 账户

账户页签显示账号资料与会话：

- 邮箱只读。
- 昵称可编辑，保存后顶栏昵称同步更新；昵称不能为空，最长 64 字。
- 会话显示为 30 天滑动续期，每次使用自动续期。
- 「退出登录」按钮需要确认，退出后清除浏览器中的登录态与字典缓存并回到登录页，同时服务端撤销当前会话。

## API token

API token 用于 coding agent 的 deck-loop MCP 远程模式鉴权（环境变量 `DECK_LOOP_API_TOKEN`）。token 等价于账号权限，泄露后应立即吊销。

### 列表

列表展示名称、Token 前缀（等宽字体，以 `dlpat_` 开头）、状态、创建时间、有效期、最近使用与操作。状态分为生效中、已过期、已吊销；有效期为永久时显示「长期」；从未使用时最近使用显示「—」。只有未吊销的 token 显示吊销操作。列表永不回显 token 明文。

### 签发

点击「签发 token」打开弹层：用途名必填且不超过 50 字（例如「ZCode 桌面」）；有效期可选 90 天（默认）、自定义 1 到 365 天或永久。签发成功后弹层切换为明文展示：token 全文只读输入框与复制按钮，并提示「token 仅显示这一次，关闭后无法再次查看。请配置到 MCP 环境变量 DECK_LOOP_API_TOKEN。」关闭后没有再次查看入口。

### 吊销

吊销需要二次确认，确认后该 token 立即失效且不可恢复；使用该 token 的 MCP 会以 `BIZ_AUTH_TOKEN_INVALID`（API token 无效或已过期，请在网站设置页重新签发）提示。服务端每次校验 token 都会查库，因此吊销即时生效。token 管理接口仅会话可调用，个人 API token 不能管理 token。

## 外观

外观页签提供主题三态：跟随系统、亮色、暗色，默认跟随系统。预览画布中的文档表面始终为白纸样式，不受主题影响。

## 连接授权页 /connect

`/connect` 是 MCP 插件的浏览器授权页，打开时带连接方名称与回环回调地址参数。典型流程：

1. 在 agent 会话里发起连接，插件打开网站 `/connect` 页。
2. 未登录时先跳到登录页，登录后自动回到 `/connect` 页。
3. 页面显示「连接请求」，列出连接方名称、将签发的个人 API token（90 天有效，可随时在设置页吊销）与回传的本机回环地址。
4. 核对地址后点「确认连接」；网站签发 token 并回跳到本机回环地址，页面显示已授权，可关闭页面返回 agent。
5. 插件收到 token 后落盘并切换到远程模式，凭据不进入对话。

安全边界：

- 回调地址只允许 `http` 协议的 `127.0.0.1`、`localhost` 或 `[::1]`（任意端口）；其他地址会显示「无法发起连接」与原因。
- 页面提示「仅本机回环地址可接收 token；如有疑虑请核对上方地址。」
- 连接成功页面提示「token 已回传本机插件，可关闭此页返回 agent。」

## 与 agent 工具的关系

| 页面或动作 | 对应工具或端点 |
|-----------|----------------|
| 浏览器授权连接 / 断开 / 查看状态 | `remote_connect` / `remote_disconnect` / `connection_status` |
| 签发 / 吊销 / 列出 API token | REST 端点 `/api/auth/token/issue`、`/api/auth/token/revoke`、`/api/auth/token/list` |
| 账户资料与退出登录 | REST 端点 `/api/auth/account/profile`、`/api/auth/account/logout` |

完整参数与返回见 [MCP 工具 · 连接与管理站](/api/mcp/connection.html) 与 [REST 端点 · 账号、同步与个人 API token](/api/rest/auth.html)。连接流程与超时处理见 [连接远程账号](/guide/connect.html)。

## 下一步

- [连接远程账号](/guide/connect.html)
- [故障排查](/guide/troubleshooting.html)
