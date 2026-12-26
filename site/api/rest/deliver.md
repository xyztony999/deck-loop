---
title: "导出、放映与字典"
description: "导出任务的发起、列表、取消、回传、失败上报、下载凭证与下载，以及放映数据与字典查询。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

导出任务的发起、列表、取消、回传、失败上报、下载凭证与下载，以及放映数据与字典查询。本域共 9 个端点。

## 导出

### POST /api/deliver/export/submit

发起导出，创建排队中的导出任务并返回 exportId。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | 归属创作物（须 FINALIZED，D2 守卫） |
| `exportFormat` | `string` | 是 | 取值：PDF \| IMAGES \| PPTX | 导出格式：ExportFormat code（PDF/IMAGES/PPTX；PPTX beta 需 confirm） |
| `confirm` | `boolean` | 否 | — | PPTX beta 二次确认（api-delivery §4.4：confirm 才受理，否则 BIZ_EXPORT_PPTX_UNSUPPORTED_TEMP） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `exportId` | `string` | 导出任务 ID |
| `exportStatus` | `string` | 受理状态（受理即 QUEUED；后续经 list/同步拉取观察推进） |
| `needConfirm` | `boolean` | 是否 beta 需确认格式（PPTX=true；客户端据此展示 beta 标识） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_EXPORT_NOT_FINALIZED` — 仅定稿版本可导出

**备注**

创作物须已定稿，导出锚定定稿版本；PPTX 未传 confirm=true 时返回 needConfirm=true 且不创建任务；本接口只创建任务，渲染由调用方完成并回传。

### POST /api/deliver/export/list

分页查询导出记录，可按创作物、格式、状态与时间筛选。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `pageNum` | `number` | 否 | 整数；最小 1 | 页码（重声明补校验注解；declare 不重置父类默认值 1/20） |
| `pageSize` | `number` | 否 | 整数；最小 1 | — |
| `deckId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | 归属创作物精确匹配（null=全部） |
| `exportFormat` | `string` | 否 | 取值：PDF \| IMAGES \| PPTX | 导出格式精确匹配（ExportFormat code） |
| `exportStatus` | `string` | 否 | 取值：QUEUED \| RENDERING \| SUCCEEDED \| FAILED \| CANCELLED | 导出状态精确匹配（ExportStatus code） |
| `createdTimeStart` | `string` | 否 | 时间格式：yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss | 创建时间起（yyyy-MM-dd HH:mm:ss，前端 timeRange 拆分） |
| `createdTimeEnd` | `string` | 否 | 时间格式：yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss | 创建时间止 |

**响应 data**

分页，行字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `exportId` | `string` | — |
| `exportCode` | `string` | — |
| `deckId` | `string` | — |
| `deckName` | `string \| null` | deckName 冗余（deliver 域只读直查 dl_deck） |
| `versionId` | `string` | — |
| `versionSeq` | `number \| null` | versionSeq 冗余（dl_deck_version 只读投影） |
| `exportFormat` | `string` | — |
| `exportFormatName` | `string` | exportFormat 中文标签（v1 exportFormatName） |
| `exportStatus` | `string` | — |
| `exportStatusName` | `string` | exportStatus 中文标签（v1 exportStatusName） |
| `fileSize` | `number \| null` | 产物大小（字节；未成功为 null） |
| `errorMsg` | `string \| null` | 失败摘要（FAILED 终态） |
| `createdBy` | `string \| null` | 属主判断必需（OperResolver isOwner） |
| `createdTime` | `Date \| null` | — |
| `createdTimeStr` | `string \| null` | — |
| `operList` | `OperItem[]` | 操作列（Service 注入，禁止手动 set） |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

行内 operList 按状态给出下载、取消或重试操作；RENDERING 仅作历史兼容。

### POST /api/deliver/export/cancel

取消排队中的导出任务，终态时幂等返回。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `exportId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_EXPORT_NOT_DOWNLOADABLE` — 导出产物不可下载

**备注**

排队中或历史渲染中的任务可取消为 CANCELLED；已终态重复取消不报错。

### POST /api/deliver/export/upload

回传导出产物，推进任务为已成功。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**请求体（multipart/form-data）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `file` | `file` | 是 | — | 上传文件（multipart 文件字段） |
| `exportId` | `string` | 是 | — | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `exportId` | `string` | 导出任务 ID |
| `exportStatus` | `string` | 受理状态（受理即 QUEUED；后续经 list/同步拉取观察推进） |
| `needConfirm` | `boolean` | 是否 beta 需确认格式（PPTX=true；客户端据此展示 beta 标识） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_EXPORT_NOT_DOWNLOADABLE` — 导出产物不可下载
- `BIZ_EXPORT_UPLOAD_INVALID` — 导出产物回传不合法

**备注**

multipart 同时提交 file 与 exportId；仅排队中任务可回传；校验 PDF 或 ZIP 魔数与大小上限（默认 50MB，可用 EXPORT_ARTIFACT_MAX_MB 调整）。

### POST /api/deliver/export/fail

上报导出渲染失败，把任务推进为已失败。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `exportId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | 导出任务 ID |
| `errorMsg` | `string` | 否 | 最长 512 字符 | 失败摘要（≤512 截断；可空） |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_EXPORT_NOT_DOWNLOADABLE` — 导出产物不可下载

**备注**

errorMsg 超过 512 字会截断；终态任务重复上报幂等返回。

### POST /api/deliver/export/download-ticket

为已成功的导出记录换取限时下载地址。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `exportId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `exportId` | `string` | — |
| `url` | `string` | 限时下载 URL（GET /deliver/export/download?exportId=...&token=...） |
| `expiresIn` | `number` | 凭证有效期（秒，默认 1800） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_EXPORT_NOT_DOWNLOADABLE` — 导出产物不可下载

**备注**

须为任务属主且状态为 SUCCEEDED；下载凭证有效期 30 分钟（1800 秒）。

### GET /api/deliver/export/download

凭下载票据下载导出文件流，附件名由服务端生成。

- 鉴权：公开（凭证自证）
- 出处：`server-node/src/deliver/deliver.controller.ts`

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `exportId` | `string` | 是 | — |
| `token` | `string` | 是 | — |

**响应 data**

文件流。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_EXPORT_NOT_DOWNLOADABLE` — 导出产物不可下载

**备注**

公开端点，由 exportId 与 token 签名自证；凭证过期、无效或产物缺失返回 BIZ_EXPORT_NOT_DOWNLOADABLE。

## 放映

### POST /api/deliver/present/data

获取定稿版本的放映数据，图片块注入素材限时地址。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.present.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `deckId` | `string` | — |
| `deckName` | `string` | — |
| `finalVersionSeq` | `number \| null` | 定稿版本谱系序号 |
| `pages` | `PresentPageVO[]` | — |
| `pages[].pageId` | `string \| null` | — |
| `pages[].index` | `number` | 页序（1 起） |
| `pages[].title` | `string \| null` | — |
| `pages[].note` | `string \| null` | 演讲者备注 |
| `pages[].blocks` | `PresentBlockVO[]` | — |
| `pages[].blocks[].blockId` | `string \| null` | — |
| `pages[].blocks[].blockType` | `string \| null` | TEXT/IMAGE/PLACEHOLDER（api-version §4.1，未入枚举池的值对象字符串） |
| `pages[].blocks[].text` | `string \| null` | — |
| `pages[].blocks[].assetId` | `string \| null` | 图片块素材引用 |
| `pages[].blocks[].assetFileUrl` | `string \| null` | 图片块素材限时 URL（签发未命中为 null；演示端按 URL 渲染） |
| `pages[].blocks[].style` | `Record<string, unknown> \| null` | 样式（契约透传，object 结构） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_EXPORT_NOT_FINALIZED` — 仅定稿版本可导出

**备注**

仅已定稿创作物可用，锚定定稿版本；返回 pages[] 与 blocks[] 渲染就绪结构。

## 字典

### POST /api/deliver/dict/batch

批量查询导出交付域枚举字典。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deliver/deliver.dict.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `keys` | `string[]` | 是 | 至少 1 项 | — |

**响应 data**

字典映射：键为字典 key，值为 `{ value, label }` 选项数组。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

keys 取 exportFormat、exportStatus。
