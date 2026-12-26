---
title: 预览、定稿与导出
description: 预览任意版本、定稿与解锁、PDF / 图片包 / PPTX 三种导出格式、产物位置与失败判断。
outline: [2, 3]
---

# 预览、定稿与导出

本页说明怎么先看效果、定稿做了什么、能导出哪些格式、导出在哪里渲染、产物在哪里，以及导出失败时如何判断原因。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>mcp-server/src/tools/export.ts</code>、<code>mcp-server/src/tools/deck.ts</code>、<code>mcp-server/src/render/</code>、<code>server-node/src/deliver/deliver.errors.ts</code>、<code>deploy/README-node.md</code>）</p>

## 先看效果：预览

`preview_deck` 接收 `deckId`、可选 `versionId` 与 `open`（默认 true），生成独立的 HTML 放映文件并用系统浏览器打开。默认预览当前指针版本，可用 `versionId` 指定任意版本；不要求创作物已定稿。

在独立 HTML 中，按左右方向键或空格翻页，按 `F` 全屏，按 `Home` / `End` 跳到首页或末页。预览文件保存在数据目录的 `previews/` 下，返回 `filePath` 与 `pageCount`。Web 管理站的详情工作台也提供浏览器侧预览画布与全屏放映，任意版本可用。

## 定稿与解锁

`deck_finalize` 把处于迭代中状态且有版本的创作物转为已定稿，并把当前版本锚定为定稿版本。调用前会检查状态、确认参数、是否存在进行中任务与当前版本；不满足时返回 `BIZ_DECK_STATUS_FORBIDDEN` 或 `BIZ_DECK_TASK_RUNNING`。

定稿后写入版本会被拒绝，需要继续修改时先调用 `deck_unfinalize` 解锁，回到迭代中状态；定稿版本记录会保留。

## 导出格式

| 格式值 | 产物 | 备注 |
|--------|------|------|
| PDF | 打印级分页 PDF 文件 | 需要本机安装 Edge 或 Chrome |
| IMAGES | 逐页 PNG 的 zip 包（`slide-001.png` 等） | 需要本机安装 Edge 或 Chrome |
| PPTX | 可编辑文本层的 PPTX | beta 能力；由 pptxgenjs 在本机生成，字号使用 `fit:shrink` 适配 |

三种格式共用同一套排版模板，与预览、Web 管理站预览的版式一致。

## 导出与产物位置

`export_deck` 接收 `deckId`、`exportFormat` 与可选的 `confirm`（默认 true）：

1. 检查创作物已定稿并锚定定稿版本，创建排队中的导出任务。
2. 在本机渲染：PDF 与图片包用系统浏览器渲染，PPTX 由 pptxgenjs 生成。
3. 回传产物：本地模式写入本地产物存储；远程模式把产物上传到服务端，失败时上报失败摘要。
4. 返回 `exportId`、`exportFormat`、本地产物路径 `filePath` 与文件大小 `fileSize`。

本地产物副本保存在数据目录的 `artifacts/` 下。远程模式下产物回传后，可在 Web 管理站的「导出交付」页下载；下载凭证有效期 30 分钟（1800 秒），过期后重新点击下载换取新凭证。`export_list` 可查询导出记录，列出导出编码、格式、状态、文件大小、失败摘要等字段。

::: tip 提示

导出在用户本机的 MCP 进程渲染，服务器不参与渲染，因此服务器上不需要安装浏览器或中文字体；PDF 与图片包需要本机已安装 Edge 或 Chrome。新导出只能经 MCP 工具 `export_deck` 发起，网站只提供导出记录与产物下载，不发起导出。PPTX 为 beta 能力，生成可编辑文本层。

:::

## 导出失败怎么判断

- 未定稿：导出被拒并返回 `BIZ_DECK_STATUS_FORBIDDEN`（提示创作物未定稿），或定稿版本快照缺失时返回 `BIZ_EXPORT_NOT_FINALIZED`；先调用 `deck_finalize` 定稿。
- 本机无可用浏览器：PDF 或图片包渲染启动浏览器失败，导出记录会被记为 `FAILED`，`errorMsg` 记录失败摘要；安装 Edge 或 Chrome 后重新导出。
- 回传不合法：远程模式回传产物时，状态不符、格式魔数不符或超过大小上限返回 `BIZ_EXPORT_UPLOAD_INVALID`；默认产物大小上限为 50MB，可用 `EXPORT_ARTIFACT_MAX_MB` 调整。
- 下载不可用：产物未成功、凭证无效或过期、产物文件缺失返回 `BIZ_EXPORT_NOT_DOWNLOADABLE`；在 Web 管理站重新下载以换取新凭证。

更多现象与处理见[故障排查](/guide/troubleshooting.html)。

## 下一步

- [Web 管理站 · 导出交付](/guide/web/deliver.html)
- [REST 端点 · 导出、放映与字典](/api/rest/deliver.html)
