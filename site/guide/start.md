---
title: 快速开始
description: 按客户端安装 deck-loop 插件，确认工具可用，用一句开场指令完成第一轮创作并导出第一份文件。
outline: [2, 3]
---

# 快速开始

本页带你在本机完成安装、确认工具可用，并产出第一份导出文件。按你使用的客户端选择安装方式，然后对 agent 说出开场指令。默认使用本地模式，不需要服务器，也不需要账号。

<p class="dl-meta">适用模式：本地 / 远程 · 内容依据：取自仓库文档（<code>plugin/README.md</code>、<code>plugin/.zcode-plugin/plugin.json</code>、<code>plugin/.mcp.json</code>、<code>plugin/commands/new-deck.md</code>、<code>plugin/skills/deck-loop/SKILL.md</code>、<code>mcp-server/src/paths.ts</code>）</p>

## 开始前准备

- 支持 MCP 的 coding agent 客户端；下文给出 ZCode、Claude Code、Cursor、Codex 的安装方式。
- Node 20 或更高版本。
- 导出 PDF 或图片需要本机已安装 Edge 或 Chrome；MCP 进程使用系统浏览器做本机渲染。
- 只有连接远程账号时才需要 deck-loop 账号与服务器地址；本地模式不需要。

## 安装

### ZCode

设置 → 插件管理 → 发现 Tab → 点 `+` → 输入 `xyztony999/deck-loop` → 在 deck-loop 卡片点「获取」。插件默认启用；更新时在发现页重新获取。

::: tip 提示

ZCode 加 GitHub 源克隆失败时，设置 `ZCODE_HTTP_PROXY=http://127.0.0.1:10808`（ZCode 只认这个变量），然后重试获取。

:::

### Claude Code

```bash
/plugin marketplace add xyztony999/deck-loop
/plugin install deck-loop@deck-loop
```

市场清单指向 GitHub Release 的自包含 zip（由 CI 在打 tag 时构建发布，带 sha256 校验）。

### Cursor / Codex / 其他 MCP 客户端

MCP 配置直接使用 npm 包，不需要下载 zip：

```json
{
  "mcpServers": {
    "deck-loop": {
      "command": "npx",
      "args": ["-y", "deck-loop-mcp"]
    }
  }
}
```

Codex CLI 写入 `config.toml`：

```toml
[mcp_servers.deck-loop]
command = "npx"
args = ["-y", "deck-loop-mcp"]
```

::: warning 注意

Windows 的 Cursor / Codex 若启动失败，是因为 `npx` 是 `.cmd` 脚本，部分客户端在 Windows 上无法直接启动。把配置改为 `"command": "cmd", "args": ["/c", "npx", "-y", "deck-loop-mcp"]`；Codex CLI 同样把 `command` 改为 `cmd`，并在 `args` 前加 `/c`。

:::

技能文件（可选）：把包内 `skills/deck-loop` 拷到 `~/.codex/skills/` 或 `.cursor/skills/`，agent 的工作流引导更完整。

## 确认安装

1. 在客户端里让 agent 列出 deck-loop 的可用工具，例如说「列出 deck-loop 的工具」。
2. 确认返回的工具列表中包含 `deck_create`、`outline_save`、`version_create`、`preview_deck`、`export_deck` 等工具名。
3. 也可以对 agent 说「查看 deck-loop 连接状态」，让它调用 `connection_status`，确认返回的 `mode` 为 `local` 或 `remote`。

## 第一次创作

> **给 agent 的指令：**
> 帮我新建一套关于（换成你的主题）的演示文稿，先给我看大纲，确认后再写整稿。

也可以使用 `/new-deck` 命令并带上主题。

1. 新建创作物：agent 调用 `deck_create`，你会得到创作物名称与初始状态「草稿」。
2. 看大纲：agent 调用 `outline_save` 写入大纲节点，并把标题与要点展示给你确认。
3. 写整稿：确认大纲后，agent 调用 `version_create` 写入第一版完整内容，创作物从草稿转为「迭代中」。
4. 预览：agent 调用 `preview_deck` 生成独立 HTML 放映文件并用系统浏览器打开，用左右方向键或空格翻页。
5. 定稿：你满意后，agent 调用 `deck_finalize` 定稿当前版本。
6. 导出：agent 调用 `export_deck`，导出格式取 PDF、IMAGES 或 PPTX；返回产物的本机路径。

结果位置：本地模式的数据在 `~/.deck-loop/`，预览文件在 `previews/`，导出产物在 `artifacts/` 下；导出的文件路径由 `export_deck` 返回。

## 数据存在哪里

本地模式默认使用 `~/.deck-loop/` 目录，可用环境变量 `DECK_LOOP_HOME` 覆盖。目录中的 `deck-loop.db` 是本地库，`assets/` 放素材文件，`artifacts/` 放导出产物；远程连接配置存在 `config.json`（存在时）。

## 下一步

- [连接远程账号](/guide/connect.html)
- [创作流程](/guide/workflow.html)
