---
title: "MCP 工具 · 导出与预览"
description: "导出与预览组的 MCP 工具，涵盖三格式导出、导出记录与 HTML 放映预览。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页包含导出与预览组 3 个工具。

## export_deck

导出定稿创作物为 PDF、图片包或 PPTX，返回本地产物路径。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deliver/export/submit、POST /api/deliver/export/upload、POST /api/deliver/export/fail、POST /api/asset/asset/file-url
- 出处：`mcp-server/src/tools/export.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `exportFormat` | `PDF \| IMAGES \| PPTX` | 是 | — |
| `confirm` | `boolean` | 否 | PPTX beta 确认（默认 true）；默认值：true |

**返回要点**

- exportId、exportFormat
- filePath：本地产物文件路径
- fileSize：产物字节数

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_DECK_STATUS_FORBIDDEN` — 当前创作物状态不允许该操作
- `BIZ_EXPORT_NOT_FINALIZED` — 仅定稿版本可导出
- `BIZ_EXPORT_UPLOAD_INVALID` — 导出产物回传不合法

**备注**

须先定稿；PPTX 为 beta 能力，confirm 默认 true；渲染在本机使用系统 Edge 或 Chrome 执行，失败时自动把导出记录置为已失败；远程模式会把产物回传服务端。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "exportFormat": "PDF"
}
```

**原始描述（agent 读到的原文）**

> 导出定稿创作物（须 FINALIZED）。PDF=打印级分页文件；IMAGES=逐页 PNG  zip 包；PPTX=可编辑文本层（beta，字号 fit:shrink）。返回本地产物文件路径。渲染在本地 headless 浏览器（系统 Edge）执行，失败自动落 FAILED 账。

## export_list

分页查询导出记录，可按创作物、格式与状态筛选。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deliver/export/list
- 出处：`mcp-server/src/tools/export.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 否 | — |
| `exportFormat` | `PDF \| IMAGES \| PPTX` | 否 | — |
| `exportStatus` | `QUEUED \| SUCCEEDED \| FAILED \| CANCELLED` | 否 | — |
| `pageNum` | `integer` | 否 | 默认值：1；最小值：1 |
| `pageSize` | `integer` | 否 | 默认值：20；最小值：1；最大值：100 |

**返回要点**

- records[]：导出记录行（含 exportId、exportCode、deckName、exportFormat、exportStatus、fileSize、errorMsg 等）
- total、pageNum、pageSize

**可能的错误**

- 无列出的业务错误码。

**备注**

exportStatus 可选 QUEUED、SUCCEEDED、FAILED、CANCELLED。

**原始描述（agent 读到的原文）**

> 导出记录分页（SUCCEEDED 终态即导出记录；可按 deck/格式/状态筛）。

## preview_deck

生成独立 HTML 放映预览，可指定任意版本，不要求定稿。

- 适用模式：本地与远程模式一致
- 远程模式对应端点：POST /api/deck/deck/detail、POST /api/ver/version/detail、POST /api/asset/asset/file-url
- 出处：`mcp-server/src/tools/export.ts`

**参数**

| 参数 | 类型 | 必填 | 说明 |
| ------ | ------ | ------ | ------ |
| `deckId` | `string` | 是 | 最小长度：1 |
| `versionId` | `string` | 否 | — |
| `open` | `boolean` | 否 | 生成后自动用系统浏览器打开；默认值：true |

**返回要点**

- deckId、versionId
- filePath：预览 HTML 路径
- pageCount：页数

**可能的错误**

- `BIZ_DECK_NOT_FOUND` — 创作物不存在
- `BIZ_VERSION_NOT_FOUND` — 版本不存在

**备注**

默认预览当前指针版本，可用 versionId 指定任意版本；打开后用左右方向键或空格翻页，按 F 全屏。

**示例调用参数**

```json
{
  "deckId": "1234567890123456789",
  "open": true
}
```

**原始描述（agent 读到的原文）**

> 生成独立 HTML 放映预览（键盘 ←→/空格翻页，F 全屏；本地浏览器打开）。缺省=当前指针版本；versionId 可指定任意版本。不要求定稿（本地便利工具）。
