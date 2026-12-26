---
title: "素材、品牌规范、话术、选择池、字典与文件流"
description: "素材、品牌规范与话术模板的管理与选择池，asset 域字典，以及素材文件流端点。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

素材、品牌规范与话术模板的管理与选择池，asset 域字典，以及素材文件流端点。本域共 21 个端点。

## 素材

### POST /api/asset/asset/list

分页查询素材，可按名称、分类、类型与状态筛选。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `pageNum` | `number` | 否 | 整数；最小 1 | 分页（AO 键→查询键映射见 AssetRepository.findPage 白名单） |
| `pageSize` | `number` | 否 | 整数；最小 1 | — |
| `keyword` | `string` | 否 | 最长 128 字符 | 关键词（assetName like，≤128） |
| `category` | `string` | 否 | 最长 64 字符 | 分类（eq，≤64） |
| `assetType` | `string` | 否 | 取值：IMAGE \| LOGO | 素材类型（eq，值域 IMAGE/LOGO） |
| `assetStatus` | `string` | 否 | 取值：ACTIVE \| DISABLED | 素材状态（eq，值域 ACTIVE/DISABLED） |

**响应 data**

分页，行字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `assetId` | `string` | — |
| `assetName` | `string` | — |
| `thumbnailUrl` | `string \| null` | 限时签名缩略图 URL（Service 组装） |
| `category` | `string \| null` | — |
| `assetType` | `string` | — |
| `assetTypeLabel` | `string` | — |
| `assetStatus` | `string` | — |
| `assetStatusLabel` | `string` | — |
| `refCount` | `number` | — |
| `fileSize` | `number` | — |
| `updatedTime` | `Date \| null` | — |
| `createdBy` | `string \| null` | — |
| `operList` | `OperItem[]` | — |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

keyword 为名称模糊匹配；category 为精确匹配。

### POST /api/asset/asset/upload

上传图片素材，按内容哈希查重与复活。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（multipart/form-data）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `file` | `file` | 是 | — | 上传文件（multipart 文件字段） |
| `assetName` | `string` | 否 | 最长 128 字符 | 素材名称（≤128，缺省取文件名） |
| `category` | `string` | 否 | 最长 64 字符 | 分类（≤64） |
| `assetType` | `string` | 否 | 取值：IMAGE \| LOGO | 素材类型（值域 IMAGE/LOGO，缺省 IMAGE） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `assetId` | `string` | — |
| `assetUrl` | `string` | 限时访问 URL（上传即时返回） |
| `thumbnailUrl` | `string` | — |
| `width` | `number \| null` | — |
| `height` | `number \| null` | — |
| `fileHash` | `string` | — |
| `duplicated` | `boolean` | hash 命中复用既有素材时 true（INV-20，不新建） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_ASSET_TYPE_INVALID` — 素材类型或格式不支持

**备注**

multipart 提交 file 与素材表单字段；支持 jpg、jpeg、png、svg、webp，单个不超过 10MB；同内容返回 duplicated=true 并复用已有素材。

### POST /api/asset/asset/save

编辑素材名称与分类。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `assetId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `assetName` | `string` | 是 | 非空；最长 128 字符 | — |
| `category` | `string` | 否 | 最长 64 字符 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `assetId` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

素材名称不超过 128 字，分类不超过 64 字。

### POST /api/asset/asset/disable

停用素材，引用方仍可读取历史快照。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `assetId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

被版本引用的素材只能停用，不能删除。

### POST /api/asset/asset/enable

重新启用已停用的素材。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `assetId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

已处于停用状态的素材启用后，可再次被引用。

### POST /api/asset/asset/delete

删除未被引用的素材。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `assetId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_ASSET_IN_USE` — 素材被引用中，不可删除

**备注**

仅引用计数为 0 的素材可删除；被版本或品牌规范引用时返回 BIZ_ASSET_IN_USE，只能停用。

### POST /api/asset/asset/file-url

批量签发素材文件限时地址，单次最多 50 个。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `assetIds` | `string[]` | 是 | 至少 1 项；最多 50 项；每项 ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

数组，元素字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `assetId` | `string` | — |
| `fileUrl` | `string \| null` | 限时签名 URL；素材不存在/已删除时 null |
| `expiresIn` | `number` | 有效期（秒） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

返回 assetId、fileUrl 与 expiresIn；素材不存在或已删除时 fileUrl 为 null。

## 品牌规范

### POST /api/asset/brandkit/list

分页查询品牌规范，支持名称模糊搜索。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `pageNum` | `number` | 否 | 整数；最小 1 | — |
| `pageSize` | `number` | 否 | 整数；最小 1 | — |
| `keyword` | `string` | 否 | 最长 50 字符 | — |

**响应 data**

分页，行字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `brandKitId` | `string` | — |
| `kitName` | `string` | — |
| `colors` | `BrandKitColorsVO \| null` | — |
| `colors.primary` | `string` | — |
| `colors.assistants` | `string[]` | — |
| `fonts` | `BrandKitFontsVO \| null` | — |
| `fonts.title` | `string \| null` | — |
| `fonts.body` | `string \| null` | — |
| `logoAssetId` | `string \| null` | — |
| `isDefault` | `number` | 1-是 / 0-否（YesNo INT(1) 语义，前端按布尔渲染） |
| `updatedTime` | `Date \| null` | — |
| `createdBy` | `string \| null` | — |
| `operList` | `OperItem[]` | — |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

默认规范置顶展示；isDefault 为 1 表示默认。

### POST /api/asset/brandkit/save

新建或编辑品牌规范，设置色彩、字体与 Logo。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | brandKitId 空=新建 |
| `kitName` | `string` | 是 | 非空；最长 50 字符 | — |
| `colors` | `BrandKitColorsAO` | 是 | 对象 | — |
| `colors.primary` | `string` | 是 | 非空；最长 32 字符 | — |
| `colors.assistants` | `string[]` | 否 | 最多 16 项；每项最长 32 字符 | — |
| `fonts` | `BrandKitFontsAO \| null` | 否 | 对象 | — |
| `fonts.title` | `string` | 否 | 最长 64 字符 | — |
| `fonts.body` | `string` | 否 | 最长 64 字符 | — |
| `logoAssetId` | `string \| null` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | logo 素材引用（启用态校验 INV-16） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `brandKitId` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_BRANDKIT_LOGO_INVALID` — 品牌 Logo 素材无效或未启用

**备注**

brandKitId 为空表示新建；logoAssetId 须指向启用状态素材；colors.primary 必填，assistants 最多 16 个；规范名称不超过 50 字。

### POST /api/asset/brandkit/delete

删除品牌规范，默认规范或被创作物引用时拒绝。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_BRANDKIT_IS_DEFAULT` — 默认品牌规范不可删除
- `BIZ_ASSET_IN_USE` — 素材被引用中，不可删除

**备注**

默认规范返回 BIZ_BRANDKIT_IS_DEFAULT；被创作物引用返回 BIZ_ASSET_IN_USE。

### POST /api/asset/brandkit/set-default

设为默认品牌规范，单事务切换。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

已是默认规范时幂等返回。

### POST /api/asset/brandkit/provider-get

读取品牌规范详情，未命中时 data 为 null。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `brandKitId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `userId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | v1 OHS 跨域调用显式属主字段（契约冻结保留）；HTTP 端点强制会话属主 （api-assets §3.3「全部查询强制 user_id」+ NR-05），本字段仅进程内 AssetDomainService.getBrandKit(brandKitId, userId) 显式传参路径使用。 |

**响应 data**

可为 null（未命中时 data 为 null）。

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `brandKitId` | `string` | — |
| `kitName` | `string` | — |
| `colors` | `BrandKitColorsVO \| null` | — |
| `colors.primary` | `string` | — |
| `colors.assistants` | `string[]` | — |
| `fonts` | `BrandKitFontsVO \| null` | — |
| `fonts.title` | `string \| null` | — |
| `fonts.body` | `string \| null` | — |
| `logoAssetId` | `string \| null` | — |
| `logoUrl` | `string \| null` | logo 限时 URL；logo 已停用/删除时不签发（INV-16 读侧弱化） |
| `isDefault` | `number` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

返回 logo 限时地址 logoUrl；logo 已停用或删除时不签发。

## 话术

### POST /api/asset/prompt/list

分页查询话术模板，可按标题内容与场景筛选。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `pageNum` | `number` | 否 | 整数；最小 1 | — |
| `pageSize` | `number` | 否 | 整数；最小 1 | — |
| `keyword` | `string` | 否 | 最长 128 字符 | — |
| `category` | `string` | 否 | 最长 64 字符 | — |
| `templateScene` | `string` | 否 | 取值：WHOLE \| TARGETED | — |

**响应 data**

分页，行字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `templateId` | `string` | — |
| `title` | `string` | — |
| `content` | `string` | — |
| `category` | `string \| null` | — |
| `templateScene` | `string` | — |
| `templateSceneLabel` | `string` | — |
| `useCount` | `number` | — |
| `updatedTime` | `Date \| null` | — |
| `createdBy` | `string \| null` | — |
| `operList` | `OperItem[]` | — |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

支持关键词、分类与 templateScene 筛选。

### POST /api/asset/prompt/save

新建或编辑话术模板，校验占位符语法。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `templateId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | templateId 空=新建 |
| `title` | `string` | 是 | 非空；最长 50 字符 | — |
| `content` | `string` | 是 | 非空；最长 2000 字符 | 话术正文（含 {占位符}；INV-21 校验在 Service） |
| `category` | `string` | 否 | 最长 64 字符 | — |
| `templateScene` | `string` | 是 | 非空；取值：WHOLE \| TARGETED | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `templateId` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_PROMPT_PLACEHOLDER_SYNTAX` — 话术占位符语法错误

**备注**

标题不超过 50 字，正文不超过 2000 字；占位符为 {名称} 形式，最多 10 处，不允许空名、嵌套或多余花括号；templateScene 取 WHOLE 或 TARGETED。

### POST /api/asset/prompt/delete

删除指定话术模板。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `templateId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

删除后不可恢复。

### POST /api/asset/prompt/touch

话术模板使用计数加一。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `templateId` | `string` | 是 | 非空；ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

在话术被引用后调用，用于列表按使用次数排序。

## 选择池

### POST /api/asset/select/asset-list

查询启用状态的素材选择池，返回选项数组。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `assetType` | `string` | 否 | 取值：IMAGE \| LOGO | — |
| `keyword` | `string` | 否 | 最长 128 字符 | — |

**响应 data**

数组，元素字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `value` | `string` | — |
| `label` | `string` | — |
| `assetType` | `string` | — |
| `assetTypeLabel` | `string` | — |
| `thumbnailUrl` | `string \| null` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

仅返回 ACTIVE 素材；可按类型与关键词筛选；单页上限 200 条。

### POST /api/asset/select/brandkit-list

查询品牌规范选择池，返回选项数组。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | 最长 50 字符 | — |

**响应 data**

数组，元素字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `value` | `string` | — |
| `label` | `string` | — |
| `isDefault` | `number` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

默认规范置顶；可按关键词筛选。

### POST /api/asset/select/prompt-list

查询话术模板选择池，返回选项数组。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | 最长 50 字符 | — |
| `templateScene` | `string` | 否 | 取值：WHOLE \| TARGETED | — |

**响应 data**

数组，元素字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `value` | `string` | — |
| `label` | `string` | — |
| `templateScene` | `string` | — |
| `templateSceneLabel` | `string` | — |
| `useCount` | `number` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

可按场景与关键词筛选；按使用次数降序。

## 字典

### POST /api/asset/dict/batch

批量查询素材域枚举字典。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/asset/asset.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `keys` | `string[]` | 是 | 至少 1 项；每项最长 64 字符 | — |

**响应 data**

字典映射：键为字典 key，值为 `{ value, label }` 选项数组。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

keys 取 assetType、assetStatus、templateScene。

## 文件流

### GET /api/files/:userId/:name

按限时签名地址读取素材文件流。

- 鉴权：公开（凭证自证）
- 出处：`server-node/src/asset/asset.files.controller.ts`

**路径参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `userId` | `string` | 是 | — |
| `name` | `string` | 是 | — |

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `expires` | `string` | 是 | — |
| `sign` | `string` | 是 | — |

**响应 data**

文件流。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息

**备注**

公开端点，由 expires 与 sign 签名自证；签名无效、过期或文件不存在时由全局过滤器返回 500 错误信封；SVG 响应附带 CSP default-src 'none'。
