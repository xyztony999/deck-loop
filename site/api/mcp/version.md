---
title: "MCP 工具 · 版本"
description: "版本组的 MCP 工具，涵盖写入新版本、查看谱系、对比、回退与分叉。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页包含版本组 6 个工具。

## version_create

写入新版本，是内容的唯一写入口，自动判断来源类型。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/ver/version/agent-create
- 出处：`mcp-server/src/tools/version.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `content` | `object` | 是 | 页面树快照（整稿） |
| `content.pages` | `object[]` | 是 | 最少项数：1；最多项数：200 |
| `content.pages[].pageId` | `string` | 是 | 最小长度：1 |
| `content.pages[].layout` | `string` | 否 | — |
| `content.pages[].title` | `string` | 否 | — |
| `content.pages[].note` | `string` | 否 | 演讲者备注 |
| `content.pages[].blocks` | `object[]` | 是 | — |
| `content.pages[].blocks[].blockId` | `string` | 是 | 最小长度：1 |
| `content.pages[].blocks[].blockType` | `TEXT \| IMAGE \| PLACEHOLDER` | 是 | — |
| `content.pages[].blocks[].text` | `string` | 否 | — |
| `content.pages[].blocks[].assetId` | `string` | 否 | — |
| `content.pages[].blocks[].style` | `object` | 否 | — |
| `content.pages[].style` | `object` | 否 | — |
| `instruction` | `string` | 是 | 本次生成/调整指令（落 instruction_snapshot，树摘要展示）；最小长度：1；最大长度：2000 |
| `parentVersionId` | `string` | 否 | — |
| `branchName` | `string` | 否 | 最大长度：50 |
| `scope` | `object` | 否 | 定向调整作用域（页级/块级）；提供即 TARGETED_ADJUST |
| `scope.pageId` | `string` | 否 | 最小长度：1 |
| `scope.blockId` | `string` | 否 | — |

**返回要点**

- versionId、versionSeq
- sourceType：FULL_GENERATE / FULL_ADJUST / TARGETED_ADJUST
- taskId：合成为 agent-流水号
- branchName

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_VERSION_TARGET_INVARIANCE` — 定向调整产物越界，非目标内容须保持不变
- `BIZ_VERSION_BRANCH_EXISTS` — 分支名已存在

**备注**

来源类型自动判断：带 scope 为 TARGETED_ADJUST，有基线为 FULL_ADJUST，否则为 FULL_GENERATE。
定向调整要求页数不增不减、非目标页与块逐字节不变、pageId 与 blockId 全部保留，越界即拒绝且不产版本。
首版写入后创作物从草稿转为迭代中；首次写入受 pages 1 到 200、instruction 不超过 2000 字、content 不超过 2MB 的红线约束。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "instruction": "生成一套季度复盘演示文稿",
  "content": {
    "pages": [
      {
        "pageId": "p1",
        "title": "季度复盘",
        "blocks": [
          {
            "blockId": "p1-b1",
            "blockType": "TEXT",
            "text": "营收与交付回顾"
          }
        ]
      }
    ]
  }
}
```

**原始描述（agent 读到的原文）**

> 写入新版本（agent 直写，唯一内容写入口）。content 契约：{pages:[{pageId,layout?,title?,note?,blocks:[{blockId,blockType:TEXT|IMAGE|PLACEHOLDER,text?,assetId?,style?}],style?}]}。style 可选坐标/字号（x,y,width,height,fontSize,fontFamily,color,textAlign；缺省自动排版）。sourceType 自动：首版 FULL_GENERATE / 有基线 FULL_ADJUST / 带 scope TARGETED_ADJUST。定向调整（scope={pageId,blockId?}）强制非目标不变性校验，越界拒绝。parentVersionId 缺省=当前指针；branchName 缺省=活动分支（≠活动分支=分叉留档）。载荷红线：pages 1~200、instruction ≤2000 字、content ≤2MB。

## version_tree

查询版本谱系与分支列表，可限定活动分支或全量。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/ver/version/tree
- 出处：`mcp-server/src/tools/version.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `branchScope` | `ALL \| ACTIVE` | 否 | 默认值：ACTIVE |

**返回要点**

- deckId、deckStatus、activeBranch
- currentVersionId、finalVersionId
- tree[]：版本节点树（含 isCurrent、isFinal、operList 与 children）
- branches[]：分支列表

**可能的错误**

- `BIZ_VERSION_NOT_FOUND` — 版本不存在

**备注**

branchScope 默认 ACTIVE，只返回活动分支谱系；branches 始终返回全部分支。

**原始描述（agent 读到的原文）**

> 版本谱系树 + 分支列表（branchScope ALL=全量 / ACTIVE=仅活动分支，默认 ACTIVE）。

## version_get

读取版本详情，返回完整 content 与指令快照。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/ver/version/detail
- 出处：`mcp-server/src/tools/version.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `versionId` | `string` | 是 | 最小长度：1 |

**返回要点**

- versionId、deckId、versionSeq、branchName、parentVersionId
- sourceType、sourceTypeName、taskId
- instructionSnapshot、content、contentHash、pageCount

**可能的错误**

- `BIZ_VERSION_NOT_FOUND` — 版本不存在

**备注**

content 为完整页面树快照，修改内容前先读取基线并保留全部 pageId 与 blockId。

**示例调用参数**

```json
{
  "versionId": "1234567890123456789"
}
```

**原始描述（agent 读到的原文）**

> 版本详情（content 完整 JSON + instruction_snapshot + hash/页数）。

## version_compare

逐页逐块对比两个版本，返回差异类型与变更块。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/ver/version/compare
- 出处：`mcp-server/src/tools/version.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `leftVersionId` | `string` | 是 | 最小长度：1 |
| `rightVersionId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId、leftVersionId、rightVersionId
- sameHash：两版本内容哈希是否相同
- pages[]：页级差异（pageId、leftIndex、rightIndex、changeKind、diffBlocks[]）

**可能的错误**

- `BIZ_VERSION_NOT_FOUND` — 版本不存在
- `BIZ_VERSION_SAME_COMPARE` — 不支持相同版本比较

**备注**

changeKind 取值为 NONE、STRUCTURE、TEXT、IMAGE、NEW、REMOVED；对比结果实时计算，不落库。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "leftVersionId": "1234567890123456789",
  "rightVersionId": "1234567890123456790"
}
```

**原始描述（agent 读到的原文）**

> 双版本逐页逐块对比（changeKind NONE/STRUCTURE/TEXT/IMAGE/NEW/REMOVED）。

## version_rollback

把当前版本指针移到历史版本，不改写历史。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/ver/version/rollback
- 出处：`mcp-server/src/tools/version.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `versionId` | `string` | 是 | 最小长度：1 |

**返回要点**

- deckId
- currentVersionId：回退后的当前版本

**可能的错误**

- `BIZ_VERSION_NOT_FOUND` — 版本不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

回退只移动指针，不删除也不改写已有版本；创作物须处于迭代中，已定稿时先解锁；不切换活动分支。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "versionId": "1234567890123456789"
}
```

**原始描述（agent 读到的原文）**

> 回退=移当前指针到历史版本（历史不动；Deck 须 ITERATING，FINALIZED 先解锁）。

## version_fork

从指定版本分叉出命名分支，复制快照为首版。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/ver/version/fork
- 出处：`mcp-server/src/tools/version.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `versionId` | `string` | 是 | 最小长度：1 |
| `branchName` | `string` | 是 | 最小长度：1；最大长度：50 |

**返回要点**

- deckId
- branchName

**可能的错误**

- `BIZ_VERSION_NOT_FOUND` — 版本不存在
- `BIZ_VERSION_BRANCH_EXISTS` — 分支名已存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

分支名在同一个创作物内唯一，最长 50 字；分叉成功后活动分支切换到新分支。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "versionId": "1234567890123456789",
  "branchName": "精简版"
}
```

**原始描述（agent 读到的原文）**

> 从版本分叉新命名分支（复制快照为首版 + 切换活动分支；branchName 同 deck 唯一）。
