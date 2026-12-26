---
title: Web 管理站 · 导出交付
description: 导出记录页为什么没有导出按钮、记录状态的含义、下载方式与下载链接有效期。
outline: [2, 3]
---

# Web 管理站 · 导出交付

Web 管理站的「导出交付」页位于 `/deliver`，用于查看导出记录与下载已回传的产物。本页说明为什么这里没有导出按钮、各状态的含义、下载方式与下载链接有效期。

<p class="dl-meta">适用模式：远程（本地模式可通过内嵌管理站访问同一套页面） · 内容依据：取自仓库文档（<code>web/src/views/deliver/</code>、<code>server-node/src/deliver/deliver.controller.ts</code>、<code>server-node/src/deliver/deliver.errors.ts</code>、<code>profiles/deck-loop/workspace/02-detailed/interaction/web/delivery/delivery.md</code>）</p>

## 为什么这里没有「导出」按钮

新导出只能由 MCP 工具 `export_deck` 发起：MCP 进程在本机用系统浏览器渲染或生成产物，再把产物回传服务端。服务端不做渲染，网站也没有导出发起、取消或重试入口，只提供导出记录与产物下载。页面顶部提示为：「新导出请在 coding agent 中经 deck-loop MCP 发起（export_deck），完成后此处可下载。」

## 导出记录

查询条件：创作物（搜索选择）、导出格式、导出状态、创建时间范围。列表展示导出编码（`EX` 开头）、创作物名称（点击回到详情工作台）、版本序号、导出格式、导出状态、文件大小、创建时间与操作列。

操作列只保留下载：已成功（SUCCEEDED）的记录可以下载；排队中、渲染中、已失败、已取消的记录不提供下载。取消与重试由 MCP 侧处理，网站不显示这两个操作。页面顶部提示与空态文案都指向 MCP 工作流。

## 状态含义

| 状态 | 中文 | 含义 |
|------|------|------|
| QUEUED | 排队中 | 导出任务已创建，等待本机渲染与回传 |
| RENDERING | 渲染中 | 历史兼容状态 |
| SUCCEEDED | 已成功 | 产物已回传，可以下载 |
| FAILED | 已失败 | 渲染或回传失败，失败摘要显示在记录中 |
| CANCELLED | 已取消 | 任务已取消 |

## 下载

点击已成功记录的下载操作时，页面先调用下载凭证接口换取限时地址，再以附件形式保存文件；附件名由服务端生成，格式为 `DL-{创作物编码}-v{版本序号}.{扩展名}`。下载凭证有效期 30 分钟（1800 秒），凭证过期或瞬时失败时页面会自动重新换取一次并重试下载；再次失败会提示「下载失败，请重新下载」。

产物未成功、凭证无效或过期、产物文件缺失时返回 `BIZ_EXPORT_NOT_DOWNLOADABLE`（导出产物不可下载），页面透传该提示。重新点击下载即可换取新凭证。

## 与 agent 工具的关系

| 页面动作 | 对应 MCP 工具 |
|----------|--------------|
| 发起导出（在 agent 会话中） | `export_deck` |
| 查询导出记录 | `export_list` |

远程模式下 `export_deck` 会在提交任务、本机渲染后上传产物；上传成功后，本页记录变为已成功并可下载。端点与参数见 [REST 端点 · 导出、放映与字典](/api/rest/deliver.html) 与 [MCP 工具 · 导出与预览](/api/mcp/deliver.html)。

## 下一步

- [Web 管理站 · 设置与连接授权](/guide/web/settings.html)
- [预览、定稿与导出](/guide/export.html)
