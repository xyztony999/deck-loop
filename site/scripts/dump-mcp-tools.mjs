/**
 * 导出 MCP 工具清单（tools/list）到 site/.vitepress/cache/mcp-tools.json。
 * 前置：server-node 与 mcp-server 已构建（缺失时给出明确失败提示）。
 */
import { dumpMcpTools } from './lib/mcp-tools.mjs'

dumpMcpTools().catch((error) => {
  console.error(`[dump-mcp-tools] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
