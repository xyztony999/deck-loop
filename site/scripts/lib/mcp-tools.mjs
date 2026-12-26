/**
 * MCP 工具清单导出（api-official-site-content.md §4.1.1）。
 *
 * 通过市场包同一装配方式（SwitchableBackend + createMcpServerWithBackend +
 * registerAccountTools）创建 MCP server，经内存传输调用 tools/list，得到与任何
 * MCP 客户端一致的名称、描述与入参 JSON Schema；分组与出处由同一批源码的语法扫描得到。
 *
 * 注意：DECK_LOOP_HOME 指向临时目录，不读写真实的 ~/.deck-loop/；本模块不发起任何
 * 网络请求（环境里的 DECK_LOOP_API_URL / DECK_LOOP_API_TOKEN 会被临时清空）。
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import ts from 'typescript'
import YAML from 'yaml'
import { PATHS, readText, relRepo } from './repo.mjs'
import { loadPagesConfig } from './pages.mjs'

const TOOLS_SRC_DIR = path.join(PATHS.mcpServer, 'src', 'tools')

/** 注册函数 → 分组的对照由 api-src/pages.yaml 声明；这里只做工具名到注册函数的扫描 */
function scanToolRegistrations() {
  if (!existsSync(TOOLS_SRC_DIR)) {
    throw new Error(`缺少 MCP 工具源码目录：${relRepo(TOOLS_SRC_DIR)}`)
  }
  const entries = []
  const files = [
    'deck.ts',
    'version.ts',
    'asset.ts',
    'brandkit.ts',
    'export.ts',
    'account.ts',
  ]
  for (const file of files) {
    const abs = path.join(TOOLS_SRC_DIR, file)
    if (!existsSync(abs)) {
      throw new Error(`缺少 MCP 工具源码文件：${relRepo(abs)}`)
    }
    const sourceText = readText(abs)
    const sf = ts.createSourceFile(abs, sourceText, ts.ScriptTarget.Latest, true)
    const visit = (node, fnName, orderRef) => {
      let nextFn = fnName
      if (ts.isFunctionDeclaration(node) && node.name) {
        nextFn = node.name.text
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'registerTool' &&
        node.arguments.length >= 2 &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        const name = node.arguments[0].text
        if (!nextFn || nextFn === 'registerTool') {
          throw new Error(`无法确定工具 ${name} 所属的注册函数（${relRepo(abs)}）`)
        }
        entries.push({
          name,
          fnName: nextFn,
          sourceFile: relRepo(abs),
          sourceOrder: orderRef.value++,
        })
      }
      node.forEachChild((child) => visit(child, nextFn, orderRef))
    }
    visit(sf, null, { value: 0 })
  }
  return entries
}

function checkDist() {
  const required = [
    { file: path.join(PATHS.serverNode, 'dist', 'common', 'enums', 'index.js'), hint: 'cd server-node && pnpm install && pnpm build' },
    { file: path.join(PATHS.mcpServer, 'dist', 'server.js'), hint: 'cd mcp-server && pnpm install && pnpm build' },
    { file: path.join(PATHS.mcpServer, 'dist', 'tools', 'switchable-backend.js'), hint: 'cd mcp-server && pnpm install && pnpm build' },
    { file: path.join(PATHS.mcpServer, 'dist', 'tools', 'account.js'), hint: 'cd mcp-server && pnpm install && pnpm build' },
  ]
  const missing = required.filter((item) => !existsSync(item.file))
  if (missing.length > 0) {
    const lines = missing.map((m) => `  - ${relRepo(m.file)}（先执行：${m.hint}）`).join('\n')
    throw new Error(`MCP 工具导出前置条件不满足：相邻包尚未构建。\n${lines}`)
  }
  if (!existsSync(path.join(PATHS.mcpServer, 'node_modules', '@modelcontextprotocol', 'sdk'))) {
    throw new Error('MCP 工具导出前置条件不满足：mcp-server 未安装依赖（先执行：cd mcp-server && pnpm install）')
  }
}

/** 经内存传输调用 tools/list，并把源码扫描结果合并进每个工具 */
export async function dumpMcpTools(options = {}) {
  checkDist()
  const pages = loadPagesConfig()
  const expectedCount = pages.expected?.mcpTools
  if (expectedCount !== 32) {
    throw new Error(`api-src/pages.yaml 的 expected.mcpTools 应为 32，实际为 ${String(expectedCount)}`)
  }

  const scan = scanToolRegistrations()
  const scanByName = new Map()
  for (const item of scan) {
    if (scanByName.has(item.name)) {
      throw new Error(`源码扫描发现重复工具名：${item.name}`)
    }
    scanByName.set(item.name, item)
  }

  const tempHome = mkdtempSync(path.join(tmpdir(), 'deck-loop-site-mcp-'))
  const savedEnv = {
    DECK_LOOP_HOME: process.env.DECK_LOOP_HOME,
    DECK_LOOP_API_URL: process.env.DECK_LOOP_API_URL,
    DECK_LOOP_API_TOKEN: process.env.DECK_LOOP_API_TOKEN,
    DECK_LOOP_LOCAL_ENGINE: process.env.DECK_LOOP_LOCAL_ENGINE,
  }
  let backend
  let server
  let client
  try {
    process.env.DECK_LOOP_HOME = tempHome
    delete process.env.DECK_LOOP_API_URL
    delete process.env.DECK_LOOP_API_TOKEN
    process.env.DECK_LOOP_LOCAL_ENGINE ??= 'sqljs'

    const requireFromMcp = createRequire(path.join(PATHS.mcpServer, 'package.json'))
    const { InMemoryTransport } = requireFromMcp('@modelcontextprotocol/sdk/inMemory.js')
    const { Client } = requireFromMcp('@modelcontextprotocol/sdk/client/index.js')
    const { resolvePaths, prepareStorage } = requireFromMcp('./dist/paths.js')
    const { SwitchableBackend } = requireFromMcp('./dist/tools/switchable-backend.js')
    const { createMcpServerWithBackend, SERVER_NAME, SERVER_VERSION } = requireFromMcp('./dist/server.js')
    const { registerAccountTools } = requireFromMcp('./dist/tools/account.js')

    const paths = resolvePaths()
    prepareStorage(paths)
    backend = new SwitchableBackend(paths, 'local')
    server = createMcpServerWithBackend(backend, paths, 'local')
    registerAccountTools(server, backend)

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    client = new Client({ name: 'deck-loop-site-dump', version: '1.0.0' })
    await server.connect(serverTransport)
    await client.connect(clientTransport)

    const rawTools = []
    let cursor
    do {
      const result = await client.listTools(cursor ? { cursor } : undefined)
      rawTools.push(...(result.tools ?? []))
      cursor = result.nextCursor
    } while (cursor)

    const exportedNames = rawTools.map((t) => t.name)
    if (new Set(exportedNames).size !== exportedNames.length) {
      throw new Error('tools/list 返回了重复的工具名')
    }
    if (rawTools.length !== expectedCount) {
      throw new Error(`tools/list 工具数为 ${rawTools.length}，与 api-src/pages.yaml 期望值 ${expectedCount} 不符`)
    }
    const exportedSet = new Set(exportedNames)
    const scanSet = new Set(scanByName.keys())
    const missingInExport = [...scanSet].filter((n) => !exportedSet.has(n))
    const missingInScan = [...exportedSet].filter((n) => !scanSet.has(n))
    if (missingInExport.length > 0 || missingInScan.length > 0) {
      throw new Error(
        `源码扫描与 tools/list 结果不一致：导出缺少 [${missingInExport.join(', ')}]；扫描缺少 [${missingInScan.join(', ')}]`,
      )
    }

    // 注册函数 → 分组（pages.yaml 声明），并校验每个分组非空
    const fnToGroup = new Map()
    const groups = []
    for (const page of pages.mcp?.pages ?? []) {
      for (const group of page.groups ?? []) {
        groups.push({ ...group, output: page.output })
        for (const fnName of group.registerFunctions ?? []) {
          if (fnToGroup.has(fnName)) {
            throw new Error(`注册函数 ${fnName} 被多个 MCP 分组声明`)
          }
          fnToGroup.set(fnName, { ...group, output: page.output })
        }
      }
    }
    for (const fnName of new Set(scan.map((s) => s.fnName))) {
      if (!fnToGroup.has(fnName)) {
        throw new Error(`源码扫描发现未在 api-src/pages.yaml 声明的注册函数：${fnName}`)
      }
    }
    const toolCountByGroup = new Map()
    const tools = rawTools.map((raw) => {
      const scanned = scanByName.get(raw.name)
      if (!scanned) {
        throw new Error(`工具 ${raw.name} 缺少源码扫描信息`)
      }
      const group = fnToGroup.get(scanned.fnName)
      toolCountByGroup.set(group.id, (toolCountByGroup.get(group.id) ?? 0) + 1)
      return {
        name: raw.name,
        description: raw.description ?? '',
        inputSchema: raw.inputSchema ?? { type: 'object', properties: {} },
        group: {
          id: group.id,
          title: group.title,
          output: group.output,
          registerFunction: scanned.fnName,
        },
        sourceFile: scanned.sourceFile,
        sourceOrder: scanned.sourceOrder,
        availability: group.id === 'connection' ? '仅市场包入口注册' : '本地与远程模式一致',
      }
    })
    for (const group of groups) {
      if ((toolCountByGroup.get(group.id) ?? 0) === 0) {
        throw new Error(`MCP 分组 ${group.id}（${group.title}）没有任何工具`)
      }
    }

    // 按注册顺序（源文件行序）重排，输出稳定
    tools.sort((a, b) => a.sourceOrder - b.sourceOrder)

    const payload = {
      generator: 'site/scripts/dump-mcp-tools.mjs',
      server: { name: SERVER_NAME, version: SERVER_VERSION },
      toolCount: tools.length,
      tools,
    }
    mkdirSync(PATHS.cacheDir, { recursive: true })
    writeFileSync(PATHS.mcpToolsCache, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
    if (!options.quiet) {
      console.log(`[dump-mcp-tools] 导出 ${tools.length} 个 MCP 工具 → ${relRepo(PATHS.mcpToolsCache)}`)
    }
    return payload
  } finally {
    try {
      await client?.close()
    } catch {
      // 忽略关闭异常
    }
    try {
      await server?.close()
    } catch {
      // 忽略关闭异常
    }
    try {
      await backend?.close()
    } catch {
      // 忽略关闭异常
    }
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    try {
      rmSync(tempHome, { recursive: true, force: true })
    } catch {
      // 临时目录清理失败不影响导出结果
    }
  }
}

export function readCachedTools() {
  if (!existsSync(PATHS.mcpToolsCache)) {
    return null
  }
  return JSON.parse(readText(PATHS.mcpToolsCache))
}

// 允许直接运行供调试：node scripts/lib/mcp-tools.mjs
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  dumpMcpTools().catch((error) => {
    console.error(`[dump-mcp-tools] 失败：${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  })
}
