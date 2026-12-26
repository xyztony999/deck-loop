---
title: 素材、品牌规范与话术
description: 上传与引用图片素材、建立品牌规范、编写带占位符的话术模板，以及引用保护与删除限制。
outline: [2, 3]
---

# 素材、品牌规范与话术

本页说明素材、品牌规范与话术模板的用法与限制：支持哪些图片格式、素材如何被内容引用、为什么被引用的素材删不掉、默认品牌规范为什么不能删除、话术占位符怎么写，以及这些内容在网站上哪里管理。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>mcp-server/src/tools/asset.ts</code>、<code>mcp-server/src/tools/brandkit.ts</code>、<code>server-node/src/asset/asset.errors.ts</code>、<code>server-node/src/asset/asset.constant.ts</code>、<code>profiles/deck-loop/workspace/02-detailed/api/api-assets.md</code>）</p>

## 素材

`asset_add` 从本机文件路径添加图片素材，支持 jpg、jpeg、png、svg、webp，单个文件不超过 10MB。参数 `filePath` 必填，`assetName`、`category`、`assetType` 可选；`assetType` 取 `IMAGE` 或 `LOGO`，默认 `IMAGE`。返回 `assetId`、限时访问地址、文件哈希与 `duplicated` 标记；相同内容再次上传会复用已有素材（`duplicated` 为 true）或复活已删除的同内容记录。

`asset_list` 分页查询素材，可按名称关键词、素材类型与状态筛选，返回引用计数 `refCount`、文件大小、缩略图地址等字段。

在内容里引用素材：在页面块的 `IMAGE` 类型中使用 `assetId`，例如 `{ "blockId": "p1-b2", "blockType": "IMAGE", "assetId": "（asset_add 返回的 assetId）" }`。字段与页面树结构见[内容契约](/api/content-contract.html)。

> **给 agent 的指令：**
> 把（换成你的本地图片路径）加为素材，记下返回的 assetId。

## 引用保护

::: warning 注意

素材被版本或品牌规范引用后（`refCount` 大于 0），只能在 Web 管理站停用，不能删除。尝试删除会返回 `BIZ_ASSET_IN_USE`（素材被引用中，不可删除）。停用后引用方仍可读取历史快照中的素材。

:::

停用与启用由 Web 管理站素材库或 REST 端点完成；MCP 工具只提供上传与列表。网站素材库入口见 [Web 管理站 · 素材库](/guide/web/assets.html)。

## 品牌规范

品牌规范保存主色、辅色、标题字体、正文字体与 Logo 素材，可作为创作物的默认品牌规范；生成内容时可按规范取色与取字体。

- `brandkit_save`：新建或编辑品牌规范。`brandKitId` 为空表示新建；`kitName` 必填且不超过 50 字；`colors.primary` 必填；`colors.assistants` 最多 16 个；`fonts.title` 与 `fonts.body` 可选；`logoAssetId` 必须指向启用状态的素材，否则返回 `BIZ_BRANDKIT_LOGO_INVALID`。
- `brandkit_list`：分页查询品牌规范，可按名称关键词筛选；默认规范置顶。
- `brandkit_set_default`：把指定规范设为默认。默认规范在用户维度唯一，切换在单个事务内完成；已是默认时幂等返回。
- `brandkit_delete`：删除品牌规范。默认规范不能删除，返回 `BIZ_BRANDKIT_IS_DEFAULT`；被创作物引用时返回 `BIZ_ASSET_IN_USE`。删除是破坏性操作，调用前须获得用户明确授权。

Web 管理站的品牌规范编辑弹层把辅色限制为最多 5 个，并要求色值为 `#RRGGBB` 格式；通过 MCP 或 REST 直接保存时以接口约束为准。

## 话术模板

话术模板保存可复用的调整指令文本，在 agent 会话中参考使用。

- `prompt_save`：新建或编辑话术。`title` 必填且不超过 50 字；`content` 必填且不超过 2000 字；`category` 可选；`templateScene` 必填，取 `WHOLE`（整稿场景）或 `TARGETED`（定向场景）。`templateId` 为空表示新建。
- `prompt_list`：分页查询话术，可按标题与正文关键词、场景筛选。
- `prompt_delete`：删除话术模板；这是破坏性操作，调用前须获得用户明确授权。

占位符写法为 `{名称}`：名称非空、不含花括号与空白、不超过 64 个字符；单条话术最多 10 处占位符；正文中不能残留多余的花括号或嵌套花括号。不符合时保存返回 `BIZ_PROMPT_PLACEHOLDER_SYNTAX`（话术占位符语法错误）。

> **给 agent 的指令：**
> 新建一条整稿场景的话术，标题为（换成你的标题），正文为「请优化 {主题} 的整稿，突出 {重点}。」

## 在网站上管理

Web 管理站的「素材库」页有三个页签：素材库、品牌规范、话术库，支持上传素材、编辑名称与分类、停用与启用、删除、设置默认规范、新建与删除话术。详细操作见 [Web 管理站 · 素材库](/guide/web/assets.html)。

## 下一步

- [版本树](/guide/versions.html)
- [Web 管理站 · 素材库](/guide/web/assets.html)
