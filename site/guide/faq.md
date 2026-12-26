---
title: 常见问题
description: deck-loop 的十个常见问题：内容来源、API key、网站编辑能力、版本不可变、本地与远程、客户端与 Node、PPTX、自部署组件、备份与许可证。
outline: [2, 3]
---

# 常见问题

以下问题按频率排列，每个问题给出简短回答；需要展开的内容链到对应页面。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>plugin/README.md</code>、<code>plugin/skills/deck-loop/SKILL.md</code>、<code>README.md</code>、<code>LICENSE</code>、<code>deploy/README-node.md</code>）</p>

## 内容与接口

### deck-loop 自己会调用大模型吗？内容是谁写的？

不会。内容由你正在使用的 coding agent（如 ZCode、Claude Code、Cursor、Codex）生成，经 deck-loop 的 MCP 工具写入；deck-loop 不调用任何模型，也不提供模型 API。

### 我需要准备 API key 吗？

不需要 deck-loop 的 API key。本地模式不需要任何密钥；远程模式只需个人 API token（在网站设置页签发，以 `dlpat_` 开头）或完成浏览器授权。

### 导出的 PPTX 能继续编辑吗？

可以。PPTX 导出生成可编辑文本层，目前为 beta 能力；PDF 与图片包是定版产物。三种格式的说明见[预览、定稿与导出](/guide/export.html)。

## 创作与版本

### 在网站上能直接改幻灯片上的文字吗？

不能。网站没有内容编辑与指令输入入口，只可编辑草稿状态的大纲，以及执行版本回退、分叉等指针操作；内容修改在 coding agent 中经 MCP 工具 `version_create` 完成。

### 历史版本能删除或修改吗？

不能。版本内容是保存的快照，没有修改或删除版本的接口；回退只移动当前版本指针，分叉会复制快照为新分支首版。说明见[版本树](/guide/versions.html)。

### 在网站上能发起导出吗？

不能。新导出只能由 MCP 工具 `export_deck` 在本机发起与渲染，网站「导出交付」页只提供导出记录与下载。

## 使用方式

### 本地模式和远程模式该选哪个？

本地模式开箱即用，数据在 `~/.deck-loop/`；远程模式与你的 deck-loop 账号和网站同库实时，可在 Web 管理站查看、预览与下载。两者数据独立，切换模式即切换数据源，不自动同步。对比见[连接远程账号](/guide/connect.html)。

### 支持哪些客户端？需要什么版本的 Node？

支持 ZCode、Claude Code、Cursor、Codex 及其他支持 MCP 的客户端；需要 Node 20 或更高版本。导出 PDF 或图片需要本机已安装 Edge 或 Chrome；安装步骤见[快速开始](/guide/start.html)。

### 自己部署需要哪些组件？本地模式需要数据库吗？

远程自部署需要 PostgreSQL、Node 服务与网关；Web 管理站可由 Node 进程设置 `WEB_DIST_DIR` 后直接托管，也可以由 Nginx 托管静态文件后只反代 `/api/`。本地模式使用随包的 sql.js，不需要单独安装数据库。步骤见[自部署概览](/self-host/index.html)。

### 数据存在哪里，怎么备份？

本地模式的数据在 `~/.deck-loop/`（可用 `DECK_LOOP_HOME` 改），备份时退出使用该目录的 MCP 进程后复制整个目录即可。自部署模式备份 PostgreSQL（`pg_dump`）与素材、导出产物目录，说明见[验证与运维](/self-host/operations.html)。

### 用的是什么许可证？

许可证为 `AGPL-3.0-only`。通过网络向他人提供修改后的版本时，需要向使用者提供修改后的源码；原文见仓库 `LICENSE` 文件，说明见[关于 deck-loop](/about.html)。
