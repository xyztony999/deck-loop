---
layout: home-custom
title: deck-loop
titleTemplate: ':title'
description: 用自然语言驱动 coding agent 生成演示文稿，deck-loop 负责版本、校验与导出。
outline: false
sidebar: false
aside: false
prev: false
next: false
---

# deck-loop

把主题告诉 coding agent，它通过 MCP 工具写入内容；deck-loop 负责版本、校验与导出。内容由你正在使用的 coding agent 生成，deck-loop 不调用模型，也不需要配置模型的 API key。

<div class="dl-home-actions">
  <a class="dl-btn dl-btn-primary" href="/guide/start.html">快速开始</a>
  <a class="dl-btn" href="/api/index.html">API 参考</a>
</div>

<p class="dl-home-source"><a href="https://github.com/xyztony999/deck-loop" target="_blank" rel="noopener">在 GitHub 查看源码</a></p>

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>plugin/README.md</code>、<code>plugin/skills/deck-loop/SKILL.md</code>、<code>README.md</code>、<code>marketplace.json</code>、<code>LICENSE</code>）</p>

## 怎么工作

coding agent 写内容。你与 ZCode、Claude Code、Cursor、Codex 等 coding agent 对话，由它按主题与要求产出页面树与内容块。

MCP 工具把内容写入 deck-loop。agent 调用 deck-loop 的 MCP 工具，把整稿、调整与大纲写入本地库，或写入你连接的 deck-loop 系统。

deck-loop 负责版本、校验与导出。每次写入留下一个不可变版本，定向调整经过非目标不变性校验，导出在本机用系统浏览器渲染。

<div class="dl-flow" role="img" aria-label="coding agent 写内容，经 MCP 工具写入 deck-loop，由 deck-loop 负责版本、校验与导出">
  <span class="dl-flow-node">coding agent 写内容</span>
  <span class="dl-flow-arrow" aria-hidden="true">→</span>
  <span class="dl-flow-node">MCP 工具写入 deck-loop</span>
  <span class="dl-flow-arrow" aria-hidden="true">→</span>
  <span class="dl-flow-node">版本、校验与导出</span>
</div>

两种使用方式：

- 本地开箱即用：不需要服务器，数据保存在本机 `~/.deck-loop/`，随包的 sql.js 提供本地库。
- 登录自己的 deck-loop 账号与网站同库：在插件中完成浏览器授权或配置个人 API token，MCP 工具改为读写你的 deck-loop 系统。

## 能力清单

- **版本树**：每次写入都会留下一个版本；在 Web 管理站可以查看谱系、对比两个版本、回退到旧版本，或从旧版本分叉出新版本。[查看版本树](/guide/versions.html)
- **定向调整**：指定某一页或某个块做调整，其余内容逐字节不变，页数不增不减，全部 pageId 与 blockId 保留。[查看创作流程](/guide/workflow.html)
- **素材、品牌规范与话术**：上传图片素材，保存色彩与字体规范，沉淀可复用的调整话术。[查看素材指南](/guide/assets.html)
- **预览、定稿与导出**：在浏览器里预览任意版本；定稿后导出 PDF、图片包或可编辑文本层的 PPTX。[查看预览与导出](/guide/export.html)
- **Web 管理站**：管理创作物、版本树、素材库、导出交付与个人 API token；网站提供管理、预览、下载与草稿大纲编辑，不提供内容写入入口。[查看 Web 管理站](/guide/web/index.html)

## 我能用吗

- 支持 MCP 的 coding agent 客户端，例如 ZCode、Claude Code、Cursor、Codex。
- Node 20 或更高版本。
- 导出 PDF 或图片时，本机已安装 Edge 或 Chrome，导出在本机用系统浏览器渲染。
- 连接远程账号时，另需你的 deck-loop 账号与服务器地址；只使用本地模式时不需要。

## 开始

<div class="dl-entry-grid">
  <div class="dl-entry">
    <h3>快速开始</h3>
    <p>装好插件，用一句开场指令产出第一份演示文稿。</p>
    <p><a href="/guide/start.html">打开快速开始</a></p>
  </div>
  <div class="dl-entry">
    <h3>API 参考</h3>
    <p>查看 32 个 MCP 工具与 56 个 REST 端点的参数、返回要点与可能错误。</p>
    <p><a href="/api/index.html">打开 API 参考</a></p>
  </div>
  <div class="dl-entry">
    <h3>自部署</h3>
    <p>在自己的服务器上运行服务端与 Web 管理站，并通过两条健康判定验证部署。</p>
    <p><a href="/self-host/index.html">查看自部署指南</a></p>
  </div>
</div>
