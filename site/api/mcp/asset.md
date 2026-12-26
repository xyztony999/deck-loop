---
title: "MCP 工具 · 素材与品牌规范"
description: "素材组与品牌规范与话术组的 MCP 工具，涵盖素材上传、品牌规范与话术模板管理。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页包含素材组 2 个工具、品牌规范与话术组 7 个工具。

## asset_add

从本地路径添加图片素材，返回 assetId 供内容块引用。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/asset/upload
- 出处：`mcp-server/src/tools/asset.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `filePath` | `string` | 是 | 本地图片文件绝对路径；最小长度：1 |
| `assetName` | `string` | 否 | 素材名称（缺省取文件名）；最大长度：128 |
| `category` | `string` | 否 | 最大长度：64 |
| `assetType` | `IMAGE \| LOGO` | 否 | 默认值：IMAGE |

**返回要点**

- assetId、assetUrl、thumbnailUrl
- width、height、fileHash
- duplicated：命中相同文件时为 true，复用已有素材

**可能的错误**

- `BIZ_ASSET_TYPE_INVALID` — 素材类型或格式不支持

**备注**

支持 jpg、jpeg、png、svg、webp，单个文件不超过 10MB；相同内容复用已有素材记录；返回的 assetId 用于 IMAGE 块。

**示例调用参数**

```json
{
  "filePath": "/path/to/logo.png",
  "assetName": "品牌标志",
  "assetType": "LOGO"
}
```

**原始描述（agent 读到的原文）**

> 从本地文件路径添加图片素材（jpg/jpeg/png/svg/webp，≤10MB；同 hash 查重/复活）。返回 assetId——version_create 的 IMAGE 块经 assetId 引用（引用计数自动维护）。

## asset_list

分页查询素材列表，可按名称、类型与状态筛选。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/asset/list
- 出处：`mcp-server/src/tools/asset.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | — |
| `assetType` | `IMAGE \| LOGO` | 否 | — |
| `assetStatus` | `ACTIVE \| DISABLED` | 否 | — |
| `pageNum` | `integer` | 否 | 默认值：1；最小值：1 |
| `pageSize` | `integer` | 否 | 默认值：20；最小值：1；最大值：100 |

**返回要点**

- records[]：素材行（含 assetId、assetName、thumbnailUrl、assetType、assetStatus、refCount、fileSize 等）
- total、pageNum、pageSize

**可能的错误**

- 无列出的业务错误码。

**原始描述（agent 读到的原文）**

> 素材分页列表（keyword 名称模糊；assetType IMAGE/LOGO；assetStatus ACTIVE/DISABLED）。

## brandkit_save

新建或编辑品牌规范，设置色彩、字体与 Logo 素材。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/brandkit/save
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 否 | — |
| `kitName` | `string` | 是 | 最小长度：1；最大长度：50 |
| `colors` | `object` | 是 | — |
| `colors.primary` | `string` | 是 | 主色（6 位 hex） |
| `colors.assistants` | `string[]` | 否 | 最多项数：16 |
| `fonts` | `object` | 否 | — |
| `fonts.title` | `string` | 否 | — |
| `fonts.body` | `string` | 否 | — |
| `logoAssetId` | `string` | 否 | — |

**返回要点**

- brandKitId

**可能的错误**

- `BIZ_BRANDKIT_LOGO_INVALID` — 品牌 Logo 素材无效或未启用

**备注**

brandKitId 为空表示新建；logoAssetId 须指向启用状态的素材；colors.primary 为主色，assistants 为最多 16 个辅色。

**示例调用参数**

```json
{
  "kitName": "公司主规范",
  "colors": {
    "primary": "#6b8ab5",
    "assistants": [
      "#2f4368"
    ]
  },
  "fonts": {
    "title": "Microsoft YaHei",
    "body": "Microsoft YaHei"
  }
}
```

**原始描述（agent 读到的原文）**

> 新建/编辑品牌规范（kitName ≤50；colors.primary 主色 + assistants 辅色 ≤16；fonts.title/body 字体名；logoAssetId 须 ACTIVE 素材）。brandKitId 空=新建。生成 content 时按规范取 style.color/fontFamily。

## brandkit_list

分页查询品牌规范列表。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/brandkit/list
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | — |
| `pageNum` | `integer` | 否 | 默认值：1；最小值：1 |
| `pageSize` | `integer` | 否 | 默认值：20；最小值：1；最大值：100 |

**返回要点**

- records[]：品牌规范行（含 brandKitId、kitName、colors、fonts、logoAssetId、isDefault 等）
- total、pageNum、pageSize

**可能的错误**

- 无列出的业务错误码。

**原始描述（agent 读到的原文）**

> 品牌规范分页列表（keyword 名称模糊）。

## brandkit_set_default

把指定品牌规范设为默认规范，用户维度唯一。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/brandkit/set-default
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 是 | 最小长度：1 |

**返回要点**

- brandKitId
- isDefault：true

**可能的错误**

- 无列出的业务错误码。

**备注**

已是默认规范时幂等返回。

**示例调用参数**

```json
{
  "brandKitId": "1234567890123456789"
}
```

**原始描述（agent 读到的原文）**

> 设为默认品牌规范（用户维度唯一，INV-17 事务切换）。

## brandkit_delete

删除品牌规范，默认规范或被创作物引用时拒绝。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/brandkit/delete
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 是 | 最小长度：1 |

**返回要点**

- brandKitId
- deleted：true

**可能的错误**

- `BIZ_BRANDKIT_IS_DEFAULT` — 默认品牌规范不可删除
- `BIZ_ASSET_IN_USE` — 素材被引用中，不可删除

**备注**

这是破坏性操作，调用前须获得用户明确授权；被创作物引用时返回 BIZ_ASSET_IN_USE。

**原始描述（agent 读到的原文）**

> 删除品牌规范（被引用/默认规范守卫拒绝）。破坏性操作——须用户明确授权。

## prompt_save

新建或编辑话术模板，校验占位符与适用场景。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/prompt/save
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `templateId` | `string` | 否 | — |
| `title` | `string` | 是 | 最小长度：1；最大长度：50 |
| `content` | `string` | 是 | 最小长度：1；最大长度：2000 |
| `category` | `string` | 否 | 最大长度：64 |
| `templateScene` | `WHOLE \| TARGETED` | 是 | — |

**返回要点**

- templateId

**可能的错误**

- `BIZ_PROMPT_PLACEHOLDER_SYNTAX` — 话术占位符语法错误

**备注**

标题不超过 50 字，正文不超过 2000 字；占位符写作 {名称}，最多 10 处；templateScene 取 WHOLE 或 TARGETED。

**示例调用参数**

```json
{
  "title": "整稿优化",
  "content": "请优化「{主题}」整稿，突出「{重点}」。",
  "templateScene": "WHOLE"
}
```

**原始描述（agent 读到的原文）**

> 新建/编辑话术模板（title ≤50；content ≤2000，{名称} 占位符 ≤10 处；templateScene WHOLE=整稿 / TARGETED=定向）。templateId 空=新建。

## prompt_list

分页查询话术模板，可按标题内容与场景筛选。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/prompt/list
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | — |
| `templateScene` | `WHOLE \| TARGETED` | 否 | — |
| `pageNum` | `integer` | 否 | 默认值：1；最小值：1 |
| `pageSize` | `integer` | 否 | 默认值：20；最小值：1；最大值：100 |

**返回要点**

- records[]：话术行（含 templateId、title、content、templateScene、category、useCount 等）
- total、pageNum、pageSize

**可能的错误**

- 无列出的业务错误码。

**原始描述（agent 读到的原文）**

> 话术模板分页列表（keyword 标题/正文模糊；templateScene 筛）。

## prompt_delete

删除指定话术模板。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/asset/prompt/delete
- 出处：`mcp-server/src/tools/brandkit.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `templateId` | `string` | 是 | 最小长度：1 |

**返回要点**

- templateId
- deleted：true

**可能的错误**

- 无列出的业务错误码。

**备注**

这是破坏性操作，调用前须获得用户明确授权。

**原始描述（agent 读到的原文）**

> 删除话术模板。破坏性操作——须用户明确授权。
