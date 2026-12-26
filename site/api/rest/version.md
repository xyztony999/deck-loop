---
title: "版本、agent 直写与字典"
description: "agent 直写版本、版本谱系、详情、对比、回退、分叉，以及版本域字典查询。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

agent 直写版本、版本谱系、详情、对比、回退、分叉，以及版本域字典查询。本域共 7 个端点。

## 版本

### POST /api/ver/version/agent-create

agent 直写版本，是内容的唯一写入口，仅个人 API token。

- 鉴权：仅个人 API token（请求头 X-Api-Token）
- 出处：`server-node/src/version/version.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `content` | `Record<string, unknown>` | 是 | 对象 | 页面树快照（整稿；pages 1~200，JSON ≤2MB env AGENT_CONTENT_MAX_MB） |
| `instruction` | `string` | 是 | 非空；最长 2000 字符 | 本次生成/调整指令（≤2000 字；落 instruction_snapshot.instruction） |
| `parentVersionId` | `string` | 否 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | 父版本（可空；缺省=deck.current_version_id；非空须同 deck 存在 INV-13） |
| `branchName` | `string` | 否 | 最长 50 字符 | 分支名（≤50；缺省=活动分支；≠活动分支=分叉留档，同 deck 唯一 INV-12） |
| `scope` | `AgentCreateScopeAO` | 否 | — | 定向作用域（提供即 TARGETED_ADJUST） |
| `scope.pageId` | `string` | 否 | 非空 | — |
| `scope.blockId` | `string` | 否 | — | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `versionId` | `string` | — |
| `versionSeq` | `number` | — |
| `sourceType` | `string` | — |
| `taskId` | `string` | 合成任务 id（agent-&lt;snowflake&gt;，不建 dl_generation_task 行） |
| `branchName` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_VERSION_TARGET_INVARIANCE` — 定向调整产物越界，非目标内容须保持不变
- `BIZ_VERSION_BRANCH_EXISTS` — 分支名已存在
- `BIZ_VERSION_NOT_FOUND` — 版本不存在

**备注**

仅接受 X-Api-Token 请求头，网站会话不可调用。
sourceType 自动判定：带 scope 为 TARGETED_ADJUST，有基线为 FULL_ADJUST，否则为 FULL_GENERATE。
定向调整要求页数不增不减、非目标页与块逐字节不变、pageId 与 blockId 全部保留，越界返回 BIZ_VERSION_TARGET_INVARIANCE 且不产版本。
载荷红线：pages 1 到 200、instruction 不超过 2000 字、content 不超过 2MB（可用 AGENT_CONTENT_MAX_MB 调整）。

### POST /api/ver/version/tree

查询版本谱系树与分支列表。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/version/version.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `branchScope` | `string` | 否 | 取值：ALL \| ACTIVE | 分支范围：ALL/ACTIVE，默认 ACTIVE（branches[] 分支列表不受该开关影响） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `deckId` | `string` | — |
| `deckStatus` | `string` | Deck 状态（operList 计算输入，随树返回供前端禁用判断） |
| `activeBranch` | `string` | 活动分支 |
| `currentVersionId` | `string \| null` | 当前版本指针 |
| `finalVersionId` | `string \| null` | 定稿版本（INV-2，FINALIZED 必有值） |
| `tree` | `VersionTreeNode[]` | 谱系树根节点列表（根=parent 为空或父节点被 branchScope 过滤的版本） |
| `tree[].versionId` | `string` | — |
| `tree[].versionSeq` | `number` | — |
| `tree[].branchName` | `string` | — |
| `tree[].sourceType` | `string` | — |
| `tree[].sourceTypeName` | `string` | sourceType 中文标签（setting 填充） |
| `tree[].instructionBrief` | `string \| null` | 来源指令摘要（instruction_snapshot 提取，≤60 字） |
| `tree[].taskStatusOfSource` | `string \| null` | 来源任务状态（TaskStatus code，树浏览展示） |
| `tree[].createdTime` | `Date \| null` | — |
| `tree[].createdTimeStr` | `string \| null` | — |
| `tree[].isCurrent` | `boolean` | 是否当前指针版本（deck.currentVersionId） |
| `tree[].isFinal` | `boolean` | 是否定稿版本（deck.finalVersionId） |
| `tree[].createdBy` | `string \| null` | 属主判断必需（v1 06-oper-column 链路） |
| `tree[].operList` | `OperItem[]` | 操作列（Service 注入：set-current/fork-from/export-from，由 Deck 状态驱动） |
| `tree[].operList[].code` | `string` | — |
| `tree[].operList[].label` | `string` | — |
| `tree[].operList[].style` | `string` | — |
| `tree[].children` | `VersionTreeNode[]` | 子版本（按 versionSeq 升序） |
| `branches` | `VersionTreeBranch[]` | 分支列表（全量，不受 branchScope 影响） |
| `branches[].branchName` | `string` | — |
| `branches[].headVersionId` | `string \| null` | 分支头版本（分支内 versionSeq 最大者；空分支为空） |
| `branches[].versionCount` | `number` | — |
| `branches[].isActive` | `boolean` | 是否活动分支（deck.activeBranch） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_VERSION_NOT_FOUND` — 版本不存在

**备注**

branchScope 默认 ACTIVE；branches 始终全量返回，活动分支置顶。

### POST /api/ver/version/detail

查询版本详情，返回完整 content 与指令快照。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/version/version.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `versionId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `versionId` | `string` | — |
| `deckId` | `string` | — |
| `versionSeq` | `number` | — |
| `branchName` | `string` | — |
| `parentVersionId` | `string \| null` | 父版本（首版为空） |
| `sourceType` | `string` | — |
| `sourceTypeName` | `string` | — |
| `taskId` | `string` | 来源任务 |
| `instructionSnapshot` | `Record<string, unknown>` | 来源指令/入参快照（整体嵌入 object 原样返回） |
| `content` | `Record<string, unknown>` | 页面树快照完整 JSON（pages[]→blocks[]，object 形态） |
| `contentHash` | `string` | — |
| `pageCount` | `number` | — |
| `userId` | `string` | — |
| `createdBy` | `string \| null` | — |
| `createdName` | `string \| null` | — |
| `createdTime` | `Date \| null` | — |
| `createdTimeStr` | `string \| null` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_VERSION_NOT_FOUND` — 版本不存在

**备注**

按 deck 到 version 级联校验属主；content 为完整页面树。

### POST /api/ver/version/compare

对比两个版本，返回逐页逐块差异。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/version/version.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `leftVersionId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `rightVersionId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `deckId` | `string` | — |
| `leftVersionId` | `string` | — |
| `rightVersionId` | `string` | — |
| `sameHash` | `boolean` | content_hash 相同（true 时 pages 全部为 NONE，可前端短路） |
| `pages` | `VersionComparePageDiff[]` | 逐页差异（按左版本页序，右版本新增页追加于后） |
| `pages[].pageId` | `string` | — |
| `pages[].leftIndex` | `number \| null` | 左版本页下标（0 起；右版本新增页为 null） |
| `pages[].rightIndex` | `number \| null` | 右版本页下标（0 起；左版本被移除页为 null） |
| `pages[].changeKind` | `string` | 页级差异类型（NONE/STRUCTURE/TEXT/IMAGE/NEW/REMOVED） |
| `pages[].diffBlocks` | `VersionCompareBlockDiff[]` | 块级差异（仅变更块；NONE 页为空列表） |
| `pages[].diffBlocks[].blockId` | `string` | — |
| `pages[].diffBlocks[].changeKind` | `string` | 块级差异类型（NEW/REMOVED/STRUCTURE/TEXT/IMAGE） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_VERSION_NOT_FOUND` — 版本不存在
- `BIZ_VERSION_SAME_COMPARE` — 不支持相同版本比较

**备注**

同版本比较返回 BIZ_VERSION_SAME_COMPARE；内容哈希相同时所有页为 NONE；结果实时计算不落库。

### POST /api/ver/version/rollback

回退版本指针到指定历史版本。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/version/version.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `versionId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `confirm` | `boolean` | 否 | — | 二次确认，必须 true（false/缺省在 Service 层守卫拒绝） |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_VERSION_NOT_FOUND` — 版本不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

只移动当前版本指针，不改写历史版本；confirm 必须为 true（否则返回 BIZ_VERSION_NOT_FOUND）；创作物须处于迭代中；不切换活动分支。

### POST /api/ver/version/fork

从指定版本分叉出新的命名分支。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/version/version.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `versionId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |
| `branchName` | `string` | 是 | 非空；最长 50 字符 | 新分支名（同 deck 唯一；≤50） |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_VERSION_NOT_FOUND` — 版本不存在
- `BIZ_VERSION_BRANCH_EXISTS` — 分支名已存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作

**备注**

分支名在同一个创作物内唯一且不超过 50 字；复制源版本快照为新分支首版，并把活动分支切换到新分支。

## 字典

### POST /api/ver/dict/batch

批量查询版本域枚举字典。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/version/version.dict.controller.ts`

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

keys 取 versionSourceType。
