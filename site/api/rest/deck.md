---
title: "创作物、字典与选择池"
description: "创作物的列表、保存、详情、状态动作、大纲保存，以及字典与选择池查询。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

创作物的列表、保存、详情、状态动作、大纲保存，以及字典与选择池查询。本域共 11 个端点。

## 创作物

### POST /api/deck/deck/list

分页查询创作物，支持名称、类型、状态、归档范围与创建时间筛选。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `pageNum` | `number` | 否 | 整数；最小 1 | 页码（重声明补校验注解；declare 不重置父类默认值 1/20） |
| `pageSize` | `number` | 否 | 整数；最小 1 | — |
| `keyword` | `string` | 否 | — | 名称模糊匹配 |
| `deckType` | `string` | 否 | 取值：DECK \| DOC \| POSTER | 类型精确匹配（DeckType code） |
| `deckStatus` | `string` | 否 | 取值：DRAFT \| ITERATING \| FINALIZED \| ARCHIVED | 状态精确匹配（DeckStatus code） |
| `archivedScope` | `number` | 否 | 取值：0 \| 1 | 归档范围：0/null=默认不含归档，1=仅归档（此时状态筛选强制 ARCHIVED） |
| `createdTimeStart` | `string` | 否 | 时间格式：yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss | 创建时间起（前端 createdTimeArr 拆分） |
| `createdTimeEnd` | `string` | 否 | 时间格式：yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss | 创建时间止 |

**响应 data**

分页，行字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `deckId` | `string` | — |
| `deckCode` | `string` | — |
| `deckName` | `string` | — |
| `deckType` | `string` | — |
| `deckTypeName` | `string` | — |
| `topic` | `string` | — |
| `deckStatus` | `string` | — |
| `deckStatusName` | `string` | — |
| `currentVersionSeq` | `number \| null` | 当前版本谱系序号（DRAFT 无版本时为 null） |
| `versionCount` | `number` | — |
| `adjustCount` | `number` | — |
| `activeBranch` | `string` | — |
| `defaultBrandKitId` | `string \| null` | — |
| `defaultBrandKitName` | `string \| null` | — |
| `hasRunningTask` | `boolean` | 是否存在进行中任务（finalize/archive 操作可见性标志） |
| `createdBy` | `string \| null` | 属主判断必需（operList isOwner，v1 06-oper-column 链路） |
| `createdTime` | `Date \| null` | — |
| `updatedTime` | `Date \| null` | — |
| `createdTimeStr` | `string \| null` | — |
| `updatedTimeStr` | `string \| null` | — |
| `operList` | `OperItem[]` | 操作列（Service 注入，v1 setting() 语义） |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

archivedScope=1 时只查已归档；创建时间参数接收 yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss。

### POST /api/deck/deck/save

新建或编辑创作物，deckId 为空表示新建。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | 空=新建；非空=编辑基本信息（仅 DRAFT/ITERATING 态可编辑） |
| `deckType` | `string` | 是 | 取值：DECK \| DOC \| POSTER | — |
| `deckName` | `string` | 是 | 非空；最长 100 字符 | — |
| `topic` | `string` | 是 | 非空；最长 200 字符 | — |
| `requirement` | `string` | 否 | — | 需求描述（可空；空串=清除） |
| `defaultBrandKitId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | 默认品牌规范（可空=清除；填写时须存在且启用，INV-7） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `deckId` | `string` | — |
| `deckCode` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

仅支持 DECK 类型；编辑仅草稿或迭代中可用；默认品牌规范须存在且未删除；名称不超过 100 字，主题不超过 200 字。

### POST /api/deck/deck/detail

查询创作物详情，可按开关加载统计与最近任务。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `withStats` | `boolean` | 否 | — | 是否加载统计（versionCount/adjustCount/exportCount），默认 false |
| `withLatestTask` | `boolean` | 否 | — | 是否加载最近任务（taskId/taskType/taskStatus），默认 false |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `deckId` | `string` | — |
| `deckCode` | `string` | — |
| `deckName` | `string` | — |
| `deckType` | `string` | — |
| `deckTypeName` | `string` | — |
| `topic` | `string` | — |
| `requirement` | `string \| null` | — |
| `deckStatus` | `string` | — |
| `deckStatusName` | `string` | — |
| `draftOutline` | `Record<string, unknown> \| null` | 草稿大纲（节点树整体嵌入 object；首个版本生成后只读） |
| `defaultBrandKitId` | `string \| null` | — |
| `defaultBrandKitName` | `string \| null` | 品牌规范名称冗余展示（常驻，不随 withStats 开关） |
| `currentVersionId` | `string \| null` | — |
| `activeBranch` | `string` | — |
| `finalVersionId` | `string \| null` | — |
| `archivedFromStatus` | `string \| null` | — |
| `archivedFromStatusName` | `string \| null` | — |
| `userId` | `string` | — |
| `createdBy` | `string \| null` | — |
| `createdName` | `string \| null` | — |
| `createdTime` | `Date \| null` | — |
| `updatedBy` | `string \| null` | — |
| `updatedName` | `string \| null` | — |
| `updatedTime` | `Date \| null` | — |
| `dataVersion` | `number` | — |
| `createdTimeStr` | `string \| null` | — |
| `updatedTimeStr` | `string \| null` | — |
| `hasRunningTask` | `boolean` | 是否存在进行中任务（operList 计算输入，常驻） |
| `stats` | `DeckDetailStats \| null` | 统计块（withStats=true 加载） |
| `stats.versionCount` | `number` | — |
| `stats.adjustCount` | `number` | — |
| `stats.exportCount` | `number` | — |
| `latestTask` | `DeckDetailLatestTask \| null` | 最近任务块（withLatestTask=true 加载；无任务为 null） |
| `latestTask.taskId` | `string` | — |
| `latestTask.taskType` | `string` | — |
| `latestTask.taskTypeName` | `string` | — |
| `latestTask.taskStatus` | `string` | — |
| `latestTask.taskStatusName` | `string` | — |
| `operList` | `OperItem[]` | 操作列（Service 注入） |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在

**备注**

withStats 与 withLatestTask 默认 false；brandKitName 与 hasRunningTask 始终返回。

### POST /api/deck/deck/archive

归档创作物，记录归档前状态。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_DECK_TASK_RUNNING` — 存在进行中的任务，请稍后再试

**备注**

仅非归档状态可归档；存在进行中任务时拒绝。

### POST /api/deck/deck/restore

恢复已归档创作物到归档前状态。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

归档前状态缺失或非法时兜底回到草稿。

### POST /api/deck/deck/delete

软删除已归档创作物。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

仅已归档状态可删除；写入删除标记，记录保留。

### POST /api/deck/deck/finalize

定稿创作物，锚定当前版本为定稿版本。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `confirm` | `boolean` | 是 | — | 二次确认（必须 true；false/缺省在 Service 层守卫拒绝） |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_DECK_TASK_RUNNING` — 存在进行中的任务，请稍后再试

**备注**

仅迭代中状态可定稿；confirm 必须为 true；当前须有版本且无进行中任务。

### POST /api/deck/deck/unfinalize

解锁定稿，回到迭代中状态。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `confirm` | `boolean` | 是 | — | 二次确认（必须 true；false/缺省在 Service 层守卫拒绝） |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

仅已定稿状态可解锁；confirm 必须为 true；定稿版本记录保留。

### POST /api/deck/deck/outline-save

保存草稿状态的大纲，首版生成后只读。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `outline` | `OutlineNodeAO[]` | 是 | 至少 1 项；最多 50 项 | 大纲节点树（1~50 节点；DRAFT 态可编辑，首版生成后只读——Service 层守卫） |
| `outline[].nodeId` | `string` | 否 | 最长 32 字符 | 节点 ID（可空：空由保存时按序生成 n1/n2/...） |
| `outline[].title` | `string` | 是 | 非空；最长 50 字符 | 节点标题（≤50 字） |
| `outline[].points` | `string[]` | 否 | 每项最长 200 字符 | 要点列表（每条 ≤200 字符） |
| `outline[].note` | `string` | 否 | 最长 500 字符 | 备注（≤500） |
| `outline[].pageHint` | `number` | 否 | 整数 | 页数提示（该节点建议占页数） |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_OUTLINE_INVALID` — 大纲不合法或当前状态不可编辑

**备注**

仅草稿状态可写；节点 1 到 50、标题不超过 50 字；points 每条不超过 200 字；note 不超过 500 字；pageHint 为整数。

## 字典

### POST /api/deck/dict/batch

批量查询创作物域枚举字典。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.dict.controller.ts`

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

keys 取 deckType、deckStatus；返回值为键到选项数组的映射。

## 选择池

### POST /api/deck/select/deck-list

查询创作物选择池，返回 value 与 label 选项。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/deck/deck.select.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | — | 名称模糊匹配（可空） |
| `deckStatus` | `string` | 否 | 取值：DRAFT \| ITERATING \| FINALIZED \| ARCHIVED | 状态精确匹配（可空；缺省返回全部非归档） |

**响应 data**

数组，元素字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `value` | `string` | — |
| `label` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

默认返回全部非归档创作物；可按名称与状态筛选。
