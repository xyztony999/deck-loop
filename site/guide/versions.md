---
title: 版本树
description: 版本来源、查看版本谱系、对比两个版本、回退与分叉的规则与前置条件。
outline: [2, 3]
---

# 版本树

每次写入内容都会留下一个版本。本页说明版本从哪里来、怎么查看版本谱系、怎么对比两个版本、回退与分叉做了什么，以及版本不可变的含义。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>mcp-server/src/tools/version.ts</code>、<code>server-node/src/version/version.errors.ts</code>、<code>server-node/src/version/version.controller.ts</code>、<code>profiles/deck-loop/workspace/02-detailed/api/api-version.md</code>）</p>

## 操作与工具

| 操作 | 工具 | 说明 |
|------|------|------|
| 创建版本 | `version_create` | 唯一的内容写入口；自动判断来源类型 |
| 查看版本树 | `version_tree` | 返回谱系树与分支列表，可限定活动分支或查看全部分支 |
| 查看版本详情 | `version_get` | 返回完整 `content`、指令快照、内容哈希与页数 |
| 对比两个版本 | `version_compare` | 返回逐页逐块的差异类型与变更块 |
| 回退 | `version_rollback` | 把当前版本指针移到历史版本 |
| 分叉 | `version_fork` | 从指定版本复制快照为新分支首版 |

## 版本来源

`version_create` 根据入参自动判定来源类型：

| 来源类型 | 触发条件 | 中文标签 |
|----------|---------|---------|
| FULL_GENERATE | 没有基线版本（首版） | 整稿生成 |
| FULL_ADJUST | 有基线版本且未传 `scope` | 整稿调整 |
| TARGETED_ADJUST | 传入 `scope`（页级或块级） | 定向调整 |

首版写入成功后，创作物自动从草稿转为迭代中。定向调整要求非目标内容逐字节不变、页数不增不减、全部 pageId 与 blockId 保留，越界返回 `BIZ_VERSION_TARGET_INVARIANCE` 且不产生版本。

## 怎么看版本谱系

`version_tree` 接收 `deckId` 与 `branchScope`：

- `branchScope` 默认 `ACTIVE`，只返回活动分支的版本谱系；取 `ALL` 返回全部分支。
- 返回的 `branches` 始终是全部已存在分支的列表（活动分支置顶），不受 `branchScope` 影响。
- 树节点包含版本序号、分支名、来源类型、指令摘要、创建时间、是否为当前版本、是否为定稿版本，以及操作列表。

`version_get` 接收 `versionId`，返回版本全字段与完整内容快照；改稿前先读取当前版本，保留所有 `pageId` 与 `blockId`。

## 对比两个版本

`version_compare` 接收 `deckId`、`leftVersionId`、`rightVersionId`，返回：

- `sameHash`：两个版本内容哈希是否相同；相同时所有页的差异类型为 `NONE`。
- `pages[]`：按左版本页序排列的页级差异，每页含 `pageId`、左版本下标、右版本下标、`changeKind` 与 `diffBlocks[]`。
- `diffBlocks[]`：块级差异，含 `blockId` 与 `changeKind`。

差异类型 `changeKind` 取值为 `NONE`、`STRUCTURE`、`TEXT`、`IMAGE`、`NEW`、`REMOVED`。对比结果实时计算，不落库。同一个版本与自己比较会被拒绝，返回 `BIZ_VERSION_SAME_COMPARE`（不支持相同版本比较）。

## 回退

`version_rollback` 接收 `deckId` 与 `versionId`，把当前版本指针移到指定历史版本，返回新的当前版本。

::: warning 注意

回退只移动指针，不删除也不改写已有版本。

:::

- 创作物须处于迭代中状态；已定稿时先调用 `deck_unfinalize` 解锁；已归档或草稿状态不允许移动指针，返回 `BIZ_DECK_STATUS_FORBIDDEN`。
- 回退不切换活动分支。
- MCP 工具内部固定传二次确认；直接调用 REST 端点时 `confirm` 必须为 true，否则返回 `BIZ_VERSION_NOT_FOUND`。

## 分叉

`version_fork` 接收 `deckId`、`versionId` 与 `branchName`：以指定版本为分叉头，复制其内容快照为新分支的首版（父版本为分叉头），并把活动分支切换到新分支。

分支名在同一个创作物内唯一，且不超过 50 字；分支名已存在时返回 `BIZ_VERSION_BRANCH_EXISTS`。创作物须处于迭代中状态，已定稿时先解锁，否则返回 `BIZ_DECK_STATUS_FORBIDDEN`。

## 版本不可变

版本内容以快照保存，没有修改或删除版本的接口；回退只移动当前指针，分叉会复制快照为新分支首版。`version_create` 未填 `parentVersionId` 时默认取当前版本指针（首版为空）；未填 `branchName` 时默认取活动分支；填写的 `branchName` 与活动分支不同时按分叉留档处理，分支名须唯一。

## 下一步

- [预览、定稿与导出](/guide/export.html)
- [Web 管理站 · 创作物](/guide/web/deck.html)
