/**
 * 手写页面与注释层的事实词表校验（api-official-site-content.md §4.2.2.1）。
 *
 * 检查项：
 * - 行内代码中的工具名必须是现存工具；
 * - REST 路径必须是现存端点，且带 /api 前缀书写（方法出现时一并核对）；
 * - 环境变量名必须是 server-node / mcp-server 代码读取的变量（外部客户端变量 ZCODE_HTTP_PROXY 例外）；
 * - 错误码必须存在于错误码注册表；
 * - 正文中不得出现写死的插件版本号（版本只从 marketplace.json 构建期读取）；
 * - 禁用词、emoji、感叹号与波浪号扫描（copywriting.md §2）。
 */
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'
import { PATHS, readJson, readText, relRepo } from './lib/repo.mjs'
import { readCachedTools } from './lib/mcp-tools.mjs'
import { extractRest, walkFiles } from './lib/rest-extract.mjs'

const BANNED_WORDS = [
  '强大',
  '轻松',
  '一键',
  '赋能',
  '极致',
  '完美',
  '极速',
  '神器',
  '利器',
  '颠覆',
  '革命性',
  '前所未有',
  '令人惊叹',
  '无缝',
  '全方位',
  '一站式',
  '事半功倍',
  '爱不释手',
  '轻松搞定',
  '最佳',
  '顶级',
  '最先进',
  '遥遥领先',
  '高效便捷',
  '省心',
]

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u

/** 外部客户端文档化的环境变量：仓库代码不读取，出处 plugin/README.md */
const EXTERNAL_ENV_ALLOWLIST = new Set(['ZCODE_HTTP_PROXY'])

/** 非工具名但形状与工具名相同的标识符（自部署文档里的数据库名与用户名） */
const NON_TOOL_IDENTIFIERS = new Set(['deck_loop'])

/** 非环境变量但全大写带下划线的示例值（content-contract 的 layout 示例） */
const NON_ENV_UPPER_TOKENS = new Set(['TITLE_BODY'])

const HANDWRITTEN_FILES_EXPECTED = [
  'index.md',
  'about.md',
  '404.md',
  'guide/index.md',
  'guide/start.md',
  'guide/connect.md',
  'guide/workflow.md',
  'guide/assets.md',
  'guide/versions.md',
  'guide/export.md',
  'guide/web/index.md',
  'guide/web/deck.md',
  'guide/web/assets.md',
  'guide/web/deliver.md',
  'guide/web/settings.md',
  'guide/local.md',
  'guide/faq.md',
  'guide/troubleshooting.md',
  'self-host/index.md',
  'self-host/server.md',
  'self-host/gateway.md',
  'self-host/operations.md',
]

function lineOf(text, index) {
  return text.slice(0, index).split(/\r?\n/).length
}

/** 去掉围栏代码块（保留行数，便于报行号） */
function stripFencedCode(text) {
  const lines = text.split(/\r?\n/)
  const out = []
  let fence = null
  for (const line of lines) {
    const trimmed = line.trimStart()
    if (fence === null) {
      const m = trimmed.match(/^(`{3,}|~{3,})/)
      if (m) {
        fence = m[1][0]
        out.push('')
        continue
      }
      out.push(line)
    } else {
      if (trimmed.startsWith(fence.repeat(3))) fence = null
      out.push('')
    }
  }
  return out.join('\n')
}

function extractInlineCode(text) {
  const spans = []
  const re = /`([^`\n]+)`/g
  let m
  while ((m = re.exec(text)) !== null) {
    spans.push({ value: m[1].trim(), index: m.index })
  }
  return spans
}

function collectCodeEnvVocabulary() {
  const vocab = new Set()
  const sources = []
  for (const dir of [path.join(PATHS.serverNode, 'src'), path.join(PATHS.mcpServer, 'src')]) {
    for (const abs of walkFiles(dir, (f) => f.endsWith('.ts'))) {
      sources.push(readText(abs))
    }
  }
  // 直接读取与字面量下标
  for (const text of sources) {
    for (const m of text.matchAll(/process\.env\.([A-Z0-9_]+)/g)) vocab.add(m[1])
    for (const m of text.matchAll(/process\.env\[\s*['"]([A-Z0-9_]+)['"]\s*\]/g)) vocab.add(m[1])
  }
  // const ENV_X = 'NAME'：代码通过常量或 helper（process.env[name]）读取的变量名统一收入词表
  for (const text of sources) {
    for (const m of text.matchAll(/(?:export\s+)?const\s+ENV_[A-Z0-9_]+\s*=\s*['"]([A-Z0-9_]+)['"]/g)) {
      vocab.add(m[1])
    }
  }
  return vocab
}

function collectAllEnumValues(rest) {
  const values = new Set()
  for (const def of rest.enums.values()) {
    for (const v of def.values) values.add(String(v))
  }
  return values
}

function normalizeEndpointPath(p) {
  return p.replace(/\{([A-Za-z0-9_]+)\}/g, ':$1')
}

function main() {
  const errors = []
  const report = (file, message, line) => {
    errors.push(`${file}${line ? `:${line}` : ''} ${message}`)
  }

  if (!existsSync(PATHS.marketplace)) {
    throw new Error(`缺少 marketplace.json：${relRepo(PATHS.marketplace)}`)
  }
  const marketplace = readJson(PATHS.marketplace)
  const pluginVersion = marketplace?.plugins?.[0]?.version
  if (typeof pluginVersion !== 'string' || pluginVersion.length === 0) {
    throw new Error('marketplace.json 中读不到插件版本')
  }

  let toolsPayload = readCachedTools()
  if (!toolsPayload) {
    console.log('[check-facts] 未找到 mcp-tools.json，先导出 MCP 工具清单…')
    toolsPayload = null
  }
  if (!toolsPayload) {
    throw new Error('缓存缺失：请先运行 pnpm check:api（或 pnpm gen:api）导出 MCP 工具清单')
  }
  const tools = toolsPayload.tools ?? []
  const toolNames = new Set(tools.map((t) => t.name))
  const toolPrefixes = new Set()
  for (const t of tools) {
    if (t.name.includes('_')) toolPrefixes.add(t.name.split('_')[0])
  }
  const rest = extractRest()
  const registry = rest.errorRegistry
  const endpointPaths = new Set(rest.endpoints.map((e) => e.pathNoPrefix))
  const endpointKeys = new Set(rest.endpoints.map((e) => e.key))
  const enumValues = collectAllEnumValues(rest)
  const envVocab = collectCodeEnvVocabulary()
  const allowedEnv = new Set([...envVocab, ...EXTERNAL_ENV_ALLOWLIST])
  const nonEnvUpperTokens = new Set([
    ...registry.byCode.keys(),
    'DECK_LOOP_REMOTE_UNREACHABLE',
    ...enumValues,
    ...NON_ENV_UPPER_TOKENS,
  ])
  for (const code of Object.keys(registry.byCode)) nonEnvUpperTokens.add(code)

  const toolLikeRe = /(?:^|[^A-Za-z0-9_])([a-z][a-z0-9]*_[a-z0-9_]+)(?![A-Za-z0-9_])/g
  const envTokenRe = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g
  const bizCodeRe = /\bBIZ_[A-Z0-9_]+\b/g
  // REST 路径：常规端点固定为「域 / 资源 / 动作」三段；文件流为 /files/{userId}/{name}；可选 /api 前缀
  const restPathRe =
    /(?:\/api)?\/(?:files\/[A-Za-z0-9_:{}-]+\/[A-Za-z0-9_:{}-]+|(?:auth|deck|ver|deliver|asset)\/[A-Za-z0-9_:{}-]+\/[A-Za-z0-9_:{}-]+)(?![A-Za-z0-9_/-])/g
  // Web 管理站的 SPA 路由与 REST 路径形状冲突时按 Web 路由豁免
  const WEB_SPA_ROUTE_RE = /^\/deck\/:deckId(?:\/(?:compare|present))?$/

  const checkText = (file, raw, { proseOnly = false, skipRestPath = false } = {}) => {
    const prose = proseOnly ? stripFencedCode(raw) : raw
    // 禁用词、emoji、感叹号（正文，不含围栏代码块）
    for (const word of BANNED_WORDS) {
      let idx = prose.indexOf(word)
      while (idx >= 0) {
        report(file, `出现禁用词「${word}」`, lineOf(prose, idx))
        idx = prose.indexOf(word, idx + word.length)
      }
    }
    if (EMOJI_RE.test(raw)) {
      const m = raw.match(EMOJI_RE)
      report(file, `出现 emoji 或装饰符：${m ? m[0] : ''}`, lineOf(raw, m ? raw.indexOf(m[0]) : 0))
    }
    for (const ch of ['！', '～']) {
      let idx = prose.indexOf(ch)
      while (idx >= 0) {
        report(file, `出现禁用标点「${ch}」`, lineOf(prose, idx))
        idx = prose.indexOf(ch, idx + 1)
      }
    }
    // 写死的插件版本号
    for (const needle of [pluginVersion, `v${pluginVersion}`]) {
      let idx = raw.indexOf(needle)
      while (idx >= 0) {
        report(file, `出现写死的插件版本号：${needle}`, lineOf(raw, idx))
        idx = raw.indexOf(needle, idx + needle.length)
      }
    }
    // 工具名（行内代码）
    for (const span of extractInlineCode(prose)) {
      const token = span.value
      if (/^[a-z][a-z0-9_]*$/.test(token) && token.includes('_') && !NON_TOOL_IDENTIFIERS.has(token)) {
        const prefix = token.split('_')[0]
        if (toolPrefixes.has(prefix) && !toolNames.has(token)) {
          report(file, `疑似不存在的工具名（行内代码）：${token}`, lineOf(prose, span.index))
        }
      }
    }
    // 错误码
    for (const m of raw.matchAll(bizCodeRe)) {
      if (!registry.byCode.has(m[0])) {
        report(file, `未注册的错误码：${m[0]}`, lineOf(raw, m.index ?? 0))
      }
    }
    // 环境变量名
    for (const m of raw.matchAll(envTokenRe)) {
      const token = m[0]
      if (nonEnvUpperTokens.has(token)) continue
      if (token.startsWith('BIZ_')) continue
      if (!allowedEnv.has(token)) {
        report(file, `不是代码读取的环境变量名：${token}`, lineOf(raw, m.index ?? 0))
      }
    }
    // REST 路径
    if (!skipRestPath) {
      for (const m of raw.matchAll(restPathRe)) {
        const rawPath = m[0]
        const idx = m.index ?? 0
        const hasPrefix = rawPath.startsWith('/api/')
        const pathNoPrefix = normalizeEndpointPath(hasPrefix ? rawPath.slice(4) : rawPath)
        if (!hasPrefix && WEB_SPA_ROUTE_RE.test(pathNoPrefix)) continue
        const before = raw.slice(Math.max(0, idx - 8), idx)
        const methodMatch = before.match(/(GET|POST)\s+$/)
        if (!endpointPaths.has(pathNoPrefix)) {
          report(file, `不存在的 REST 路径：${rawPath}`, lineOf(raw, idx))
          continue
        }
        if (!hasPrefix) {
          report(file, `REST 路径缺少 /api 前缀：${rawPath}`, lineOf(raw, idx))
          continue
        }
        if (methodMatch) {
          const key = `${methodMatch[1]} ${pathNoPrefix}`
          if (!endpointKeys.has(key)) {
            report(file, `REST 路径与请求方法不匹配：${methodMatch[1]} ${rawPath}`, lineOf(raw, idx))
          }
        }
      }
    }
  }

  // 1) 手写页面
  const srcRoot = PATHS.siteSrc
  for (const rel of HANDWRITTEN_FILES_EXPECTED) {
    const abs = path.join(srcRoot, rel)
    if (!existsSync(abs)) {
      report(rel, '手写页面缺失')
      continue
    }
    checkText(rel, readText(abs), { proseOnly: true })
  }

  // 2) 注释层（api-src/*.yaml）：逐个字符串值扫描；remoteEndpoints 单独校验
  const yamlFiles = readdirSync(PATHS.apiSrc)
    .filter((f) => f.endsWith('.yaml'))
    .sort()
  const mcpAnnotations = YAML.parse(readText(path.join(PATHS.apiSrc, 'mcp-tools.yaml')))
  const toolSchemaByName = new Map(tools.map((t) => [t.name, t.inputSchema]))
  const walkStrings = (value, file, pathParts, fn) => {
    if (typeof value === 'string') {
      fn(value, pathParts.join('.'))
      return
    }
    if (Array.isArray(value)) {
      value.forEach((item, i) => walkStrings(item, file, [...pathParts, String(i)], fn))
      return
    }
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) {
        walkStrings(v, file, [...pathParts, k], fn)
      }
    }
  }
  for (const name of yamlFiles) {
    const abs = path.join(PATHS.apiSrc, name)
    const raw = readText(abs)
    const parsed = YAML.parse(raw)
    const fileLabel = `api-src/${name}`
    walkStrings(parsed, fileLabel, [], (value, fieldPath) => {
      const parts = fieldPath.split('.')
      const isRemoteEndpoint = name === 'mcp-tools.yaml' && parts[1] === 'remoteEndpoints'
      const context = `${fileLabel} ${fieldPath}`
      // 用伪文件名带入字段路径，便于定位
      const before = errors.length
      checkText(context, value, { proseOnly: false, skipRestPath: isRemoteEndpoint })
      if (errors.length > before) {
        // 行号对 YAML 值意义有限，改为去掉冒号行号后的文本
        for (let i = before; i < errors.length; i += 1) {
          errors[i] = errors[i].replace(/:\d+ /, ' ')
        }
      }
      // YAML 里的工具名（无行内代码标记）也做检查
      for (const m of value.matchAll(toolLikeRe)) {
        const token = m[1]
        if (NON_TOOL_IDENTIFIERS.has(token)) continue
        const prefix = token.split('_')[0]
        if (toolPrefixes.has(prefix) && !toolNames.has(token)) {
          report(context, `疑似不存在的工具名：${token}`)
        }
      }
    })
  }

  // mcp-tools.yaml 的示例参数与 remoteEndpoints
  for (const [toolName, ann] of Object.entries(mcpAnnotations ?? {})) {
    if (!ann || typeof ann !== 'object') continue
    const schema = toolSchemaByName.get(toolName)
    if (!schema) {
      report('api-src/mcp-tools.yaml', `注释条目对应的工具不存在：${toolName}`)
      continue
    }
    if (ann.example !== undefined) {
      const validate = (value, s, label) => {
        if (!s || typeof s !== 'object') return
        if (s.type === 'array' && Array.isArray(value)) {
          value.forEach((item, i) => validate(item, s.items, `${label}[${i}]`))
          return
        }
        if (s.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
          const props = s.properties ?? {}
          for (const [k, v] of Object.entries(value)) {
            if (!(k in props)) report('api-src/mcp-tools.yaml', `${toolName}.example 含不存在的参数：${k}`)
            else validate(v, props[k], `${label}.${k}`)
          }
        }
      }
      validate(ann.example, { type: 'object', properties: schema.properties ?? {} }, `${toolName}.example`)
      if (typeof ann.example !== 'object' || ann.example === null || Array.isArray(ann.example)) {
        report('api-src/mcp-tools.yaml', `${toolName}.example 应为调用参数对象`)
      }
    }
    if (Array.isArray(ann.remoteEndpoints)) {
      for (const entry of ann.remoteEndpoints) {
        if (typeof entry !== 'string') {
          report('api-src/mcp-tools.yaml', `${toolName}.remoteEndpoints 条目必须为字符串`)
          continue
        }
        if (entry.includes('/api/')) {
          report('api-src/mcp-tools.yaml', `${toolName}.remoteEndpoints 不得带 /api 前缀：${entry}`)
          continue
        }
        const m = entry.match(/^(GET|POST) (\/[A-Za-z0-9_:/.-]+)$/)
        if (!m) {
          report('api-src/mcp-tools.yaml', `${toolName}.remoteEndpoints 格式错误：${entry}`)
          continue
        }
        if (!endpointKeys.has(`${m[1]} ${normalizeEndpointPath(m[2])}`)) {
          report('api-src/mcp-tools.yaml', `${toolName}.remoteEndpoints 指向不存在的端点：${entry}`)
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[check-facts] 失败：共 ${errors.length} 处问题`)
    for (const e of errors) console.error(`  - ${e}`)
    process.exit(1)
  }
  console.log(
    `[check-facts] 通过：${HANDWRITTEN_FILES_EXPECTED.length} 个手写页面 + ${yamlFiles.length} 个注释层文件；工具 ${toolNames.size} 个、端点 ${rest.endpoints.length} 个、错误码 ${registry.entries.length} 个、环境变量词表 ${allowedEnv.size} 个`,
  )
}

try {
  main()
} catch (error) {
  console.error(`[check-facts] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
