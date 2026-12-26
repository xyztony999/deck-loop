---
title: Web 管理站 · 概览与登录注册
description: Web 管理站能做什么与不能做什么、注册与登录规则、会话有效期，以及五个页面的入口。
outline: [2, 3]
---

# Web 管理站 · 概览与登录注册

Web 管理站用于管理创作物、版本树、素材库、导出记录与个人 API token。本页说明网站的职责边界、注册与登录规则、五个页面入口，以及它与 coding agent 工具的关系。

<p class="dl-meta">适用模式：远程（本地模式可通过内嵌管理站访问同一套页面） · 内容依据：取自仓库文档（<code>web/src/router/index.ts</code>、<code>web/src/views/auth/index.vue</code>、<code>server-node/src/platform/account.controller.ts</code>、<code>server-node/src/platform/login-failure.guard.ts</code>、<code>server-node/src/platform/session-token.service.ts</code>）</p>

## 管理站能做什么与不能做什么

能做：

- 查看创作物列表、新建与编辑基本信息、查看详情工作台。
- 查看版本树、对比两个版本、回退当前指针、从版本分叉出新分支、定稿与解锁、归档、恢复与删除创作物。
- 在草稿状态编辑大纲；首版生成后大纲只读。
- 管理素材库、品牌规范与话术库。
- 查看导出记录并下载已回传的导出产物。
- 修改账户资料、签发与吊销个人 API token、切换外观主题。

不能做：

- 写入或修改幻灯片内容。内容只能由 coding agent 经 MCP 工具写入，网站没有内容编辑与指令输入入口。
- 发起导出、取消导出或重试导出。新导出只能经 MCP 工具 `export_deck` 发起，在本机渲染后回传；网站只提供记录与下载。
- 预览画布只读，不提供选取、编辑或定向调整操作。

网站按单实例运行：会话撤销表与登录失败计数保存在进程内存，重启后清空。

## 登录与注册

### 注册

注册需要填写邮箱、密码与昵称，三项均必填。邮箱须为合法格式且全局唯一，最长 128 个字符；密码长度 8 到 64 位；昵称最长 64 个字符。注册成功返回账号 ID 与昵称，不会自动登录，页面会切回登录模式并保留邮箱；同一邮箱再次注册返回 `BIZ_AUTH_EMAIL_EXISTS`（邮箱已注册）。

### 登录

登录使用邮箱与密码。同一邮箱连续失败 5 次会锁定 10 分钟，锁定期间登录提示包含剩余分钟数；错误密码与锁定都返回 `BIZ_AUTH_CREDENTIALS`（邮箱或密码错误）。登录成功后返回会话 token、昵称与同步游标；会话 token 有效期 30 天，滑动续期，每次使用自动续期（剩余不足半程时由资料接口返回 `refreshedToken` 静默替换）。

浏览器保存会话 token 到本地存储；未登录访问任意页面会跳到登录页并带上 `redirect` 参数，登录后回到原页面。退出登录在「设置 → 账户」页完成，退出会撤销当前会话。

## 页面入口

| 页面 | 路径 | 说明 |
|------|------|------|
| 登录 / 注册 | `/auth` | 未登录时唯一可访问的页面；已登录访问会跳到创作物列表 |
| 创作物 | `/deck` | 启动首页；列表、新建与详情工作台 |
| 新建创作物 | `/deck/new` | 两步向导；带 `deckId` 参数时为编辑态 |
| 创作物详情 | `/deck/:deckId` | 版本树、预览画布、大纲编辑与交 agent 调整引导 |
| 版本对比 | `/deck/:deckId/compare` | 左右双画布对比两个版本 |
| 放映 | `/deck/:deckId/present` | 全屏放映任意版本 |
| 素材库 | `/assets` | 素材、品牌规范、话术三个页签 |
| 导出交付 | `/deliver` | 导出记录与下载 |
| 设置 | `/settings` | 账户、API token、外观三个页签 |
| 连接授权 | `/connect` | MCP 插件浏览器授权页 |

各页面的操作说明见 [Web 管理站 · 创作物](/guide/web/deck.html)、[Web 管理站 · 素材库](/guide/web/assets.html)、[Web 管理站 · 导出交付](/guide/web/deliver.html)、[Web 管理站 · 设置与连接授权](/guide/web/settings.html)。

## 与 agent 工具的关系

网站与 MCP 工具读写同一套数据：在网站里新建的创作物、上传的素材、设置的默认品牌规范，agent 可以直接通过 `deck_list`、`asset_list`、`brandkit_list` 看到；agent 写入的新版本会出现在网站的版本树与预览画布中。同一操作在网站上可通过接口完成，在 agent 会话中对应到工具，例如定稿对应 `deck_finalize`、解锁对应 `deck_unfinalize`、回退对应 `version_rollback`。工具说明见 [MCP 工具 · 创作物](/api/mcp/deck.html) 与 [MCP 工具 · 版本](/api/mcp/version.html)。

## 下一步

- [Web 管理站 · 创作物](/guide/web/deck.html)
- [Web 管理站 · 设置与连接授权](/guide/web/settings.html)
