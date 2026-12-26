---
title: "MCP 工具 · 创作物"
description: "创作物组的 MCP 工具，涵盖新建、查询、更新、大纲、定稿、归档与删除。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页包含创作物组 10 个工具。

## deck_create

新建草稿状态的创作物，返回 deckId 与 deckCode。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/save
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckName` | `string` | 是 | 创作物名称（≤100 字）；最小长度：1；最大长度：100 |
| `topic` | `string` | 是 | 主题（≤200 字）；最小长度：1；最大长度：200 |
| `requirement` | `string` | 否 | 需求描述（可空） |
| `defaultBrandKitId` | `string` | 否 | 默认品牌规范（须存在且启用，INV-7） |

**返回要点**

- deckId：创作物 ID
- deckCode：创作物业务编码（DL+日期+4 位序号）

**可能的错误**

- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

创作物类型固定为 DECK，初始状态为 DRAFT，活动分支为 main，版本树为空；defaultBrandKitId 须指向存在且未删除的品牌规范。

**示例调用参数**

```json
{
  "deckName": "2026 年第三季度业务复盘",
  "topic": "回顾营收、交付与下季度计划"
}
```

**原始描述（agent 读到的原文）**

> 新建创作物（DRAFT 态，空版本树，active_branch=main）。返回 deckId/deckCode。后续用 outline_save 写大纲、version_create 写整稿。

## deck_list

分页查询创作物，可按名称、状态与归档范围筛选。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/list
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `keyword` | `string` | 否 | — |
| `deckStatus` | `DRAFT \| ITERATING \| FINALIZED \| ARCHIVED` | 否 | — |
| `archivedScope` | `0 \| 1` | 否 | 1=仅归档 |
| `pageNum` | `integer` | 否 | 默认值：1；最小值：1 |
| `pageSize` | `integer` | 否 | 默认值：20；最小值：1；最大值：100 |

**返回要点**

- records[]：创作物列表行（含 deckId、deckName、deckStatus、currentVersionSeq、versionCount、adjustCount、activeBranch 等）
- total、pageNum、pageSize

**可能的错误**

- 无列出的业务错误码。

**备注**

默认不包含已归档创作物；archivedScope=1 时只查已归档。

**原始描述（agent 读到的原文）**

> 分页列出创作物（默认不含归档；keyword 名称模糊；deckStatus 精确筛选）。

## deck_get

查询创作物详情，含状态、版本指针、大纲与统计。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/detail
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `withStats` | `boolean` | 否 | 默认值：true |

**返回要点**

- deckId、deckCode、deckName、deckStatus、activeBranch
- currentVersionId、finalVersionId
- draftOutline、stats、operList 等

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在

**备注**

读取版本内容请使用 version_get。

**原始描述（agent 读到的原文）**

> 创作物详情（状态/当前版本指针/定稿版本/大纲 draftOutline/统计）。读 content 用 version_get。

## deck_update

修改创作物名称、主题与需求描述，仅草稿或迭代中可用。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/save
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `deckName` | `string` | 是 | 最小长度：1；最大长度：100 |
| `topic` | `string` | 是 | 最小长度：1；最大长度：200 |
| `requirement` | `string` | 否 | — |

**返回要点**

- deckId
- deckCode

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

已定稿或已归档的创作物不能编辑基本信息。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "deckName": "2026 年第三季度业务复盘",
  "topic": "回顾营收、交付与下季度计划",
  "requirement": "面向管理层，控制在 10 页以内"
}
```

**原始描述（agent 读到的原文）**

> 编辑基本信息（仅 DRAFT/ITERATING 态；名称/主题/需求）。

## outline_save

保存创作物大纲，仅草稿状态可写，首版后只读。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/outline-save
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `nodes` | `object[]` | 是 | 大纲节点树 |
| `nodes[].nodeId` | `string` | 否 | — |
| `nodes[].title` | `string` | 是 | — |
| `nodes[].points` | `string[]` | 否 | — |
| `nodes[].note` | `string` | 否 | — |
| `nodes[].pageHint` | `number` | 否 | — |

**返回要点**

- deckId
- nodeCount：保存的节点数量

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_OUTLINE_INVALID` — 大纲不合法或当前状态不可编辑

**备注**

节点数量 1 到 50；节点标题不超过 50 字；每条要点不超过 200 字；备注不超过 500 字；pageHint 为整数。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "nodes": [
    {
      "title": "背景与目标",
      "points": [
        "本季度业务概况",
        "需要解决的问题"
      ],
      "pageHint": 2
    },
    {
      "title": "关键结果",
      "points": [
        "核心指标完成情况"
      ],
      "pageHint": 3
    }
  ]
}
```

**原始描述（agent 读到的原文）**

> 保存大纲（仅 DRAFT 态；首版后只读）。nodes 1~50，title ≤50 字，points 要点数组，pageHint 建议页数（整数）。落盘为顶层节点数组。

## deck_finalize

定稿当前版本，定稿后可发起导出。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/finalize
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId
- deckStatus：FINALIZED

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_DECK_TASK_RUNNING` — 存在进行中的任务，请稍后再试

**备注**

仅迭代中状态可定稿；当前须有版本；有进行中的任务时拒绝；定稿时锚定当前版本为定稿版本。

**原始描述（agent 读到的原文）**

> 定稿（ITERATING→FINALIZED，锚定当前版本为 finalVersionId）。导出/放映前置。需已有版本。

## deck_unfinalize

解锁定稿，回到迭代中状态继续写入版本。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/unfinalize
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId
- deckStatus：ITERATING

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

仅已定稿状态可解锁；定稿版本记录保留，便于追溯。

**原始描述（agent 读到的原文）**

> 解锁定稿（FINALIZED→ITERATING，继续迭代；finalVersionId 保留作最近定稿记录）。

## deck_archive

归档创作物，归档后不可写入版本或导出。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/archive
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId
- deckStatus：ARCHIVED

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_DECK_TASK_RUNNING` — 存在进行中的任务，请稍后再试

**备注**

任意非归档状态可归档；会记录归档前状态，恢复时回到该状态。

**原始描述（agent 读到的原文）**

> 归档（任意非归档态→ARCHIVED）。

## deck_restore

恢复已归档创作物到归档前状态。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/restore
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

仅已归档状态可恢复。

**原始描述（agent 读到的原文）**

> 恢复归档（ARCHIVED→归档前状态）。

## deck_delete

软删除已归档创作物，删除后不可自行恢复。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/delete
- 出处：`mcp-server/src/tools/deck.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId
- deleted：true

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

仅已归档状态可删除；这是破坏性操作，调用前须获得用户明确授权。

**原始描述（agent 读到的原文）**

> 软删除（仅 ARCHIVED 态可删）。破坏性操作——调用前须获得用户明确授权。
