---
title: 故障排查
description: 按现象查原因与处理：插件安装、Windows 启动、远程连接、授权超时、导出失败、素材与品牌规范限制、网站登录锁定、下载失效与错误码表。
outline: [2, 3]
---

# 故障排查

本页按现象列出原因与处理步骤，覆盖插件安装、连接、创作、导出、网站使用中的常见问题，并在末尾给出错误码对照表。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>server-node/src/**/*.errors.ts</code>、<code>server-node/src/common/exceptions.ts</code>、<code>server-node/src/platform/login-failure.guard.ts</code>、<code>mcp-server/src/tools/remote-client.ts</code>、<code>mcp-server/src/tools/switchable-backend.ts</code>、<code>plugin/README.md</code>）</p>

## 插件安装后读取到旧版本或加载失败

| 现象 | 原因 | 处理 |
|------|------|------|
| 插件仍是旧版本，或工具列表缺少新工具 | 客户端使用缓存的旧插件包，或更新未重新获取 | 在 ZCode 发现页重新获取插件；其他客户端更新配置里的包或重新安装；重启客户端后复查工具列表 |
| 加载失败、工具列表为空 | Node 版本低于 20，或 Windows 上 `npx` 无法启动 | 升级到 Node 20 或更高版本；Windows 见「Windows 上 Cursor / Codex 无法启动」 |

## ZCode 克隆失败

| 现象 | 原因 | 处理 |
|------|------|------|
| 在 ZCode 里添加 `xyztony999/deck-loop` 时克隆失败 | 本机无法访问 GitHub | 设置环境变量 `ZCODE_HTTP_PROXY=http://127.0.0.1:10808`（ZCode 只认这个变量），然后重新获取 |

## Windows 上 Cursor / Codex 无法启动

| 现象 | 原因 | 处理 |
|------|------|------|
| MCP 启动失败，日志提示无法启动命令 | `npx` 是 `.cmd` 脚本，部分客户端在 Windows 上无法直接启动 | 把 MCP 配置改为 `"command": "cmd", "args": ["/c", "npx", "-y", "deck-loop-mcp"]`；Codex CLI 在 `config.toml` 里同样 `command` 用 `cmd`、`args` 前加 `/c` |

## 远程连接失败或 token 无效

| 现象 | 原因 | 处理 |
|------|------|------|
| 工具返回 `BIZ_AUTH_TOKEN_INVALID`，提示 token 无效或已过期，请在网站设置页重新签发 | token 被吊销、已过期、复制不完整，或与当前账号不匹配 | 用 `connection_status` 核对当前模式与 `apiUrl`；到网站「设置 → API token」重新签发，更新 `DECK_LOOP_API_TOKEN`；或重新发起浏览器授权 |
| 工具返回 `DECK_LOOP_REMOTE_UNREACHABLE`（远程服务不可达） | API 基址不对、缺少 `/api` 后缀、协议或域名错误，或本机到服务器网络不通 | 确认 `DECK_LOOP_API_URL` 为 `https://你的域名/api`；确认域名可访问、证书有效；检查网关是否正常转发到 Node |

## 浏览器授权返回 connected:false

| 现象 | 原因 | 处理 |
|------|------|------|
| `remote_connect` 返回 `connected: false` 与 `loginUrl` | 120 秒内未在授权页完成确认，浏览器未打开或被拦截 | 打开返回的 `loginUrl` 完成授权，或重新调用 `remote_connect`；也可以改用环境变量或配置文件方式，token 在网站设置页签发 |

## manage_open 提示本地管理站未启用

| 现象 | 原因 | 处理 |
|------|------|------|
| 本地模式调用 `manage_open` 返回本地管理站未启用的错误 | 缺少 web 前端产物：`DECK_LOOP_WEB_DIST`（或市场包 `server.cjs` 同级的 `web/`）目录下没有 `index.html` | 安装包含 `web/` 产物的完整市场包；本地开发时先构建 web，并把 `DECK_LOOP_WEB_DIST` 指向构建产物目录后重试 |

## 创作物状态不允许操作（BIZ_DECK_STATUS_FORBIDDEN）

| 现象 | 原因 | 处理 |
|------|------|------|
| 写入版本、定稿、归档、删除或编辑基本信息被拒，返回 `BIZ_DECK_STATUS_FORBIDDEN`（当前创作物状态不允许该操作） | 当前状态不允许该操作：已定稿或已归档不能写入版本；非迭代中不能定稿；非归档不能恢复或删除；已归档不能编辑 | 按返回提示处理：已定稿先调用 `deck_unfinalize` 解锁，已归档先调用 `deck_restore` 恢复，再执行需要的操作；不要绕过状态守卫 |

## 定向调整被拒绝（BIZ_VERSION_TARGET_INVARIANCE）

| 现象 | 原因 | 处理 |
|------|------|------|
| `version_create` 带 `scope` 返回 `BIZ_VERSION_TARGET_INVARIANCE`（定向调整产物越界） | 页数发生变化；非目标页或非目标块被修改；缺少或多出 `pageId` / `blockId`；`scope.pageId` 或 `scope.blockId` 不存在于基线；载荷超过页数、指令长度或体积上限 | 先调用 `version_get` 读取基线并深拷贝，只修改目标页或目标块，保留全部 `pageId` 与 `blockId`；需要增删页面或块时改用不带 `scope` 的整稿调整 |

## 导出失败

| 现象 | 原因 | 处理 |
|------|------|------|
| 返回未定稿相关错误：`BIZ_DECK_STATUS_FORBIDDEN`（创作物未定稿）或 `BIZ_EXPORT_NOT_FINALIZED`（仅定稿版本可导出） | 创作物尚未定稿，或定稿版本快照缺失 | 先调用 `deck_finalize` 定稿；确认创作物状态为已定稿且有版本 |
| 本机浏览器启动失败，导出记录变为已失败 | 本机没有可用的 Edge 或 Chrome | 安装 Edge 或 Chrome 后重新调用 `export_deck`；导出记录的失败摘要会写入 `errorMsg` |
| 返回 `BIZ_EXPORT_UPLOAD_INVALID`（导出产物回传不合法） | 回传时任务不在排队中、文件魔数与格式不符，或超过大小上限 | 确认导出格式；默认产物上限为 50MB，可用 `EXPORT_ARTIFACT_MAX_MB` 调整；重新调用 `export_deck` 发起新的导出 |
| 导出记录为 FAILED，页面看不到下载按钮 | 渲染或回传失败，记录已落为失败终态 | 在记录中查看失败摘要，按摘要处理（如安装浏览器、补齐素材）后重新导出 |

## 素材上传被拒（BIZ_ASSET_TYPE_INVALID）

| 现象 | 原因 | 处理 |
|------|------|------|
| 上传或 `asset_add` 返回 `BIZ_ASSET_TYPE_INVALID`（素材类型或格式不支持） | 文件为空；扩展名不在 jpg、jpeg、png、svg、webp 中；单文件超过 10MB | 转换为支持的格式，或压缩到 10MB 以内后重试 |

## 素材删不掉（BIZ_ASSET_IN_USE）

| 现象 | 原因 | 处理 |
|------|------|------|
| 删除素材返回 `BIZ_ASSET_IN_USE`（素材被引用中，不可删除） | 素材被版本或品牌规范引用，引用计数大于 0 | 在 Web 管理站素材库把素材停用，不要删除；停用后引用方仍可读取历史快照中的素材 |

## 品牌规范删不掉（BIZ_BRANDKIT_IS_DEFAULT）

| 现象 | 原因 | 处理 |
|------|------|------|
| 删除品牌规范返回 `BIZ_BRANDKIT_IS_DEFAULT`（默认品牌规范不可删除） | 该规范是当前默认规范 | 先把其他规范设为默认，再删除该规范 |
| 删除品牌规范返回 `BIZ_ASSET_IN_USE` | 该规范被创作物设为默认品牌规范 | 在创作物详情或新建向导中取消该默认品牌规范，再删除规范 |
| 保存品牌规范返回 `BIZ_BRANDKIT_LOGO_INVALID` | Logo 素材无效或未启用 | 选择启用状态的 Logo 素材后重新保存 |

## 话术保存被拒（BIZ_PROMPT_PLACEHOLDER_SYNTAX）

| 现象 | 原因 | 处理 |
|------|------|------|
| 保存话术返回 `BIZ_PROMPT_PLACEHOLDER_SYNTAX`（话术占位符语法错误） | 占位符不是 `{名称}` 形式（空名、嵌套花括号或多出花括号），或占位符超过 10 处 | 改为 `{名称}` 形式，名称非空且不含花括号与空白，最多 10 处后重试 |

## 网站登录被锁

| 现象 | 原因 | 处理 |
|------|------|------|
| 登录返回失败次数过多已锁定，请约 N 分钟后重试 | 同一邮箱连续失败 5 次，锁定 10 分钟 | 等待提示的分钟数后重试，并核对邮箱与密码；锁定期间更换正确密码也要等到锁定结束 |

## 网站下载链接失效

| 现象 | 原因 | 处理 |
|------|------|------|
| 下载提示 `BIZ_EXPORT_NOT_DOWNLOADABLE`（导出产物不可下载）或提示下载失败 | 下载凭证超过 30 分钟有效期；导出记录不是已成功状态；产物文件缺失 | 在 Web 管理站「导出交付」页重新点击下载以换取新凭证；确认记录状态为已成功 |

## HTTP 状态码与错误信封的读法

| 现象 | 原因 | 处理 |
|------|------|------|
| 收到 JSON `{ "status": false, "code": "...", "msg": "..." }`，但 HTTP 状态码是 200 | 服务端全局异常过滤器把业务错误、参数校验失败与未处理异常统一转为响应信封并返回 HTTP 200 | 以 `status` 与 `code` 判断结果：`BIZ_*` 是业务规则拒绝，按 `msg` 调整做法；`code` 为 `500` 且 `msg` 是字段校验消息表示参数校验失败；`code` 为 `500` 且 `msg` 为「系统繁忙，请稍后再试」表示未处理异常，检查服务端日志 |
| 网关返回 403、413 或 502 | 不是业务错误信封，可能是访问控制、证书、代理配置或请求体超过网关上限 | 检查网关的访问与代理配置；请求体上限见[网关与域名](/self-host/gateway.html)；确认服务端进程正在运行 |

## 错误码表

条目与 [REST 端点 · 错误码](/api/rest/errors.html) 一致；工具失败时返回 `{ code, message }` 且 `isError` 为 true。

| 错误码 | 含义与处理 |
|--------|-----------|
| `BIZ_AUTH_SESSION_EXPIRED` | 会话已过期，请重新登录；在网站重新登录，或检查会话 token |
| `BIZ_AUTH_TOKEN_INVALID` | API token 无效或已过期，请在网站设置页重新签发 |
| `BIZ_AUTH_CREDENTIALS` | 邮箱或密码错误；同一邮箱连续失败 5 次锁定 10 分钟；注册信息不完整或格式错误也返回该码 |
| `BIZ_AUTH_EMAIL_EXISTS` | 邮箱已注册；换一个邮箱或直接登录 |
| `BIZ_DECK_STATUS_FORBIDDEN` | 当前创作物状态不允许该操作；按提示解锁、恢复或检查返回的提示语 |
| `BIZ_DECK_NOT_FOUND` | 创作物不存在；核对 deckId 与当前账号 |
| `BIZ_DECK_TASK_RUNNING` | 存在进行中的任务，请稍后再试；等待任务结束后重试 |
| `BIZ_DECK_OUTLINE_INVALID` | 大纲不合法或当前状态不可编辑；仅草稿可写，节点 1 到 50、标题不超过 50 字 |
| `BIZ_VERSION_NOT_FOUND` | 版本不存在；核对 versionId 与所属创作物；回退未确认时也返回该码 |
| `BIZ_VERSION_BRANCH_EXISTS` | 分支名已存在；换一个分支名 |
| `BIZ_VERSION_SAME_COMPARE` | 不支持相同版本比较；选择两个不同版本 |
| `BIZ_VERSION_TARGET_INVARIANCE` | 定向调整产物越界，非目标内容须保持不变；先读基线，只改目标页或块 |
| `BIZ_EXPORT_NOT_FINALIZED` | 仅定稿版本可导出；先调用 `deck_finalize` 定稿 |
| `BIZ_EXPORT_NOT_DOWNLOADABLE` | 导出产物不可下载；确认状态为已成功且凭证未过期，重新下载 |
| `BIZ_EXPORT_PPTX_UNSUPPORTED_TEMP` | PPTX 导出暂为 beta 功能，请确认后重试 |
| `BIZ_EXPORT_UPLOAD_INVALID` | 导出产物回传不合法；检查任务状态、文件魔数与大小上限 |
| `BIZ_ASSET_IN_USE` | 素材被引用中，不可删除；改用停用 |
| `BIZ_ASSET_TYPE_INVALID` | 素材类型或格式不支持；使用 jpg、jpeg、png、svg、webp 且单个不超过 10MB |
| `BIZ_BRANDKIT_IS_DEFAULT` | 默认品牌规范不可删除；先切换默认规范 |
| `BIZ_BRANDKIT_LOGO_INVALID` | 品牌 Logo 素材无效或未启用；选择启用状态素材 |
| `BIZ_PROMPT_PLACEHOLDER_SYNTAX` | 话术占位符语法错误；改为 `{名称}` 形式且最多 10 处 |

自部署相关的故障条目（`EADDRINUSE`、前缀不匹配、`WEB_DIST_DIR` 未设置等）见[验证与运维](/self-host/operations.html)。

## 下一步

- [常见问题](/guide/faq.html)
- [REST 端点 · 错误码](/api/rest/errors.html)
