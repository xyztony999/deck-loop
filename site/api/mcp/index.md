---
title: "MCP 工具总表"
description: "全部 MCP 工具的名称、分组、中文用途与适用模式；工具名链接到所属分组页的条目。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

共 32 个 MCP 工具，分 6 组；工具名链接到所属分组页的条目。

远程模式下业务工具调用对应的 REST 端点，鉴权失败返回 `BIZ_AUTH_TOKEN_INVALID`；连接与管理站组的 4 个工具仅在市场包入口注册。

| 工具 | 分组 | 中文用途 | 适用模式 |
| ------ | ------ | ------ | ------ |
| [deck_create](/api/mcp/deck.html#deck-create) | 创作物 | 新建草稿状态的创作物，返回 deckId 与 deckCode。 | 本地与远程模式一致 |
| [deck_list](/api/mcp/deck.html#deck-list) | 创作物 | 分页查询创作物，可按名称、状态与归档范围筛选。 | 本地与远程模式一致 |
| [deck_get](/api/mcp/deck.html#deck-get) | 创作物 | 查询创作物详情，含状态、版本指针、大纲与统计。 | 本地与远程模式一致 |
| [deck_update](/api/mcp/deck.html#deck-update) | 创作物 | 修改创作物名称、主题与需求描述，仅草稿或迭代中可用。 | 本地与远程模式一致 |
| [outline_save](/api/mcp/deck.html#outline-save) | 创作物 | 保存创作物大纲，仅草稿状态可写，首版后只读。 | 本地与远程模式一致 |
| [deck_finalize](/api/mcp/deck.html#deck-finalize) | 创作物 | 定稿当前版本，定稿后可发起导出。 | 本地与远程模式一致 |
| [deck_unfinalize](/api/mcp/deck.html#deck-unfinalize) | 创作物 | 解锁定稿，回到迭代中状态继续写入版本。 | 本地与远程模式一致 |
| [deck_archive](/api/mcp/deck.html#deck-archive) | 创作物 | 归档创作物，归档后不可写入版本或导出。 | 本地与远程模式一致 |
| [deck_restore](/api/mcp/deck.html#deck-restore) | 创作物 | 恢复已归档创作物到归档前状态。 | 本地与远程模式一致 |
| [deck_delete](/api/mcp/deck.html#deck-delete) | 创作物 | 软删除已归档创作物，删除后不可自行恢复。 | 本地与远程模式一致 |
| [version_create](/api/mcp/version.html#version-create) | 版本 | 写入新版本，是内容的唯一写入口，自动判断来源类型。 | 本地与远程模式一致 |
| [version_tree](/api/mcp/version.html#version-tree) | 版本 | 查询版本谱系与分支列表，可限定活动分支或全量。 | 本地与远程模式一致 |
| [version_get](/api/mcp/version.html#version-get) | 版本 | 读取版本详情，返回完整 content 与指令快照。 | 本地与远程模式一致 |
| [version_compare](/api/mcp/version.html#version-compare) | 版本 | 逐页逐块对比两个版本，返回差异类型与变更块。 | 本地与远程模式一致 |
| [version_rollback](/api/mcp/version.html#version-rollback) | 版本 | 把当前版本指针移到历史版本，不改写历史。 | 本地与远程模式一致 |
| [version_fork](/api/mcp/version.html#version-fork) | 版本 | 从指定版本分叉出命名分支，复制快照为首版。 | 本地与远程模式一致 |
| [asset_add](/api/mcp/asset.html#asset-add) | 素材 | 从本地路径添加图片素材，返回 assetId 供内容块引用。 | 本地与远程模式一致 |
| [asset_list](/api/mcp/asset.html#asset-list) | 素材 | 分页查询素材列表，可按名称、类型与状态筛选。 | 本地与远程模式一致 |
| [brandkit_save](/api/mcp/asset.html#brandkit-save) | 品牌规范与话术 | 新建或编辑品牌规范，设置色彩、字体与 Logo 素材。 | 本地与远程模式一致 |
| [brandkit_list](/api/mcp/asset.html#brandkit-list) | 品牌规范与话术 | 分页查询品牌规范列表。 | 本地与远程模式一致 |
| [brandkit_set_default](/api/mcp/asset.html#brandkit-set-default) | 品牌规范与话术 | 把指定品牌规范设为默认规范，用户维度唯一。 | 本地与远程模式一致 |
| [brandkit_delete](/api/mcp/asset.html#brandkit-delete) | 品牌规范与话术 | 删除品牌规范，默认规范或被创作物引用时拒绝。 | 本地与远程模式一致 |
| [prompt_save](/api/mcp/asset.html#prompt-save) | 品牌规范与话术 | 新建或编辑话术模板，校验占位符与适用场景。 | 本地与远程模式一致 |
| [prompt_list](/api/mcp/asset.html#prompt-list) | 品牌规范与话术 | 分页查询话术模板，可按标题内容与场景筛选。 | 本地与远程模式一致 |
| [prompt_delete](/api/mcp/asset.html#prompt-delete) | 品牌规范与话术 | 删除指定话术模板。 | 本地与远程模式一致 |
| [export_deck](/api/mcp/deliver.html#export-deck) | 导出与预览 | 导出定稿创作物为 PDF、图片包或 PPTX，返回本地产物路径。 | 本地与远程模式一致 |
| [export_list](/api/mcp/deliver.html#export-list) | 导出与预览 | 分页查询导出记录，可按创作物、格式与状态筛选。 | 本地与远程模式一致 |
| [preview_deck](/api/mcp/deliver.html#preview-deck) | 导出与预览 | 生成独立 HTML 放映预览，可指定任意版本，不要求定稿。 | 本地与远程模式一致 |
| [remote_connect](/api/mcp/connection.html#remote-connect) | 连接与管理站 | 连接远程 deck-loop 系统，推荐浏览器授权，凭据不进对话。 | 仅市场包入口注册 |
| [remote_disconnect](/api/mcp/connection.html#remote-disconnect) | 连接与管理站 | 断开远程连接并回到本地模式，本地库保留。 | 仅市场包入口注册 |
| [connection_status](/api/mcp/connection.html#connection-status) | 连接与管理站 | 查看当前连接模式、API 基址、token 前缀与本地库路径。 | 仅市场包入口注册 |
| [manage_open](/api/mcp/connection.html#manage-open) | 连接与管理站 | 打开图形管理站，本地模式为内嵌站点，远程模式为你的网站。 | 仅市场包入口注册 |
