---
title: 创作流程
description: 从新建到导出的七步创作流程、创作物状态变化、大纲规则、定向调整规则与错误处理。
outline: [2, 3]
---

# 创作流程

本页把从新建创作物到导出文件的流程拆成七步，写明每一步使用的工具与结果，并说明状态变化、大纲编辑规则、定向调整规则与错误处理。内容由 coding agent 产出，经 MCP 工具写入；deck-loop 负责状态、校验与版本。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>plugin/skills/deck-loop/SKILL.md</code>、<code>mcp-server/src/tools/deck.ts</code>、<code>mcp-server/src/tools/version.ts</code>、<code>server-node/src/deck/deck.errors.ts</code>、<code>server-node/src/version/version.errors.ts</code>）</p>

## 七步流程

> **给 agent 的指令：**
> 帮我新建一套关于（换成你的主题）的演示文稿，先给我看大纲，确认后再写整稿。

| 步骤 | 做什么 | 使用的工具 | 结果 |
|------|--------|-----------|------|
| 1 新建创作物 | 输入名称、主题与可选需求描述 | `deck_create` | 返回 deckId 与 deckCode；状态为草稿，活动分支为 main |
| 2 保存大纲 | 写入 1 到 50 个大纲节点，可带要点、备注与建议页数 | `outline_save` | 大纲落盘；仅草稿状态可写 |
| 3 写入整稿 | 提交完整页面树与生成指令 | `version_create` | 首版来源类型为整稿生成；状态由草稿转为迭代中 |
| 4 迭代调整 | 读当前版本内容，修改后再次写入 | `version_get`、`version_create` | 有基线时来源类型为整稿调整；带 scope 时为定向调整 |
| 5 预览 | 生成独立 HTML 放映文件并打开 | `preview_deck` | 本机 HTML 文件；不要求定稿 |
| 6 定稿 | 锁定当前版本 | `deck_finalize` | 状态变为已定稿；定稿版本锚定当前版本 |
| 7 导出 | 选择 PDF、IMAGES 或 PPTX | `export_deck` | 本机渲染产物，返回本地产物路径与文件大小 |

预览或导出后需要继续修改时，先调用 `deck_unfinalize` 解锁回到迭代中状态。查看版本树、对比与回退分别使用 `version_tree`、`version_compare`、`version_rollback`、`version_fork`，说明见[版本树](/guide/versions.html)。

## 状态与变化

| 状态值 | 中文 | 何时进入 |
|--------|------|---------|
| DRAFT | 草稿 | `deck_create` 新建后 |
| ITERATING | 迭代中 | 第一个版本写入成功后自动从草稿流转 |
| FINALIZED | 已定稿 | 迭代中状态调用 `deck_finalize` 且当前有版本 |
| ARCHIVED | 已归档 | 任意非归档状态调用 `deck_archive` |

- 解锁：`deck_unfinalize` 把已定稿转为迭代中，保留定稿版本记录。
- 归档：`deck_archive` 把任意非归档状态转为已归档，并记录归档前状态。
- 恢复：`deck_restore` 把已归档恢复到归档前状态。
- 删除：`deck_delete` 只能删除已归档创作物，为软删除，删除后不能自行恢复。

## 大纲规则

大纲只能通过 `outline_save` 在草稿状态写入，也可以在 Web 管理站的详情工作台编辑草稿大纲。首个版本产生后大纲只读，再写入会返回 `BIZ_DECK_OUTLINE_INVALID`。

大纲节点数量为 1 到 50；节点标题不超过 50 字；每条要点不超过 200 字；备注不超过 500 字；页数提示为整数。

## 定向调整

定向调整在调用 `version_create` 时传入 `scope`：`pageId` 必填，`blockId` 可选。需要同时满足四条规则：

1. 只改指定页或块：`scope.pageId` 对应页存在；传 `blockId` 时该块也须存在于基线内容。
2. 其余内容逐字节不变：页级作用域下非目标页必须与基线完全一致；块级作用域下非目标块必须与基线完全一致。
3. 页数不增不减：结果页数等于基线页数；块级作用域下目标页的块数也不增不减。
4. 保留全部 `pageId` 与 `blockId`，不能缺失或新增。

不满足任一条时返回 `BIZ_VERSION_TARGET_INVARIANCE`，且不会产生版本。处理方式是先调用 `version_get` 读取基线，深拷贝后只修改目标页或目标块；如果要增删页面或块，改用不带 `scope` 的整稿调整。

> **给 agent 的指令：**
> 把当前版本第 2 页的正文改得更简洁，其他页面和块保持不变。

## 内容结构

`version_create` 的 `content` 是页面树：顶层为 `pages` 数组，每页有 `pageId`、可选标题与备注、`blocks` 数组；块类型有 `TEXT`、`IMAGE`、`PLACEHOLDER` 三种。画布为 1280×720 px，不写样式时使用缺省自动排版；页数为 1 到 200，指令不超过 2000 字，`content` 默认不超过 2MB。完整字段与样式键取值范围见[内容契约](/api/content-contract.html)。

## 错误处理

| 改做法 | 产品规则不允许 |
|--------|----------------|
| `BIZ_VERSION_TARGET_INVARIANCE`：定向调整越界或载荷超限，先读基线再只改目标，或改用整稿调整 | `BIZ_DECK_STATUS_FORBIDDEN`：当前状态不允许该操作，如已定稿写入版本需先解锁 |
| `BIZ_DECK_OUTLINE_INVALID`：大纲非草稿状态或节点不合法，先确认状态与节点数量 | `BIZ_VERSION_SAME_COMPARE`：不支持相同版本比较 |
| `BIZ_AUTH_TOKEN_INVALID`：token 无效或过期，到网站设置页重新签发 | `BIZ_ASSET_IN_USE`：素材被引用中，只能停用，不能删除 |

工具失败时返回错误码与说明，`isError` 为 true。不要绕过状态守卫或不变性校验；错误码对照与处理步骤见[故障排查](/guide/troubleshooting.html)。

## 下一步

- [素材、品牌规范与话术](/guide/assets.html)
- [版本树](/guide/versions.html)
