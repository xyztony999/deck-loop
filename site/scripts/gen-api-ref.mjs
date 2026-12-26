/**
 * API 参考生成器（api-official-site-content.md §4.1）。
 *
 * 合并：
 * - MCP 工具：.vitepress/cache/mcp-tools.json（由 dump-mcp-tools.mjs 经 tools/list 导出）
 * - REST 端点：server-node/src/**\/*.controller.ts 与 *.dto.ts 的静态语法树解析
 * - 注释层：site/api-src/*.yaml
 * 输出 15 个 Markdown 页面到 site/api/；`--check` 在临时目录重新生成并与仓库生成物逐字节比较。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { PATHS, readJson, readText, relRepo } from './lib/repo.mjs'
import { loadPagesConfig, loadYamlFile } from './lib/pages.mjs'
import { readCachedTools } from './lib/mcp-tools.mjs'
import { extractRest } from './lib/rest-extract.mjs'

const EXPECTED_FILES = [
  'api/index.md',
  'api/mcp/index.md',
  'api/mcp/deck.md',
  'api/mcp/version.md',
  'api/mcp/asset.md',
  'api/mcp/deliver.md',
  'api/mcp/connection.md',
  'api/rest/index.md',
  'api/rest/auth.md',
  'api/rest/deck.md',
  'api/rest/version.md',
  'api/rest/deliver.md',
  'api/rest/asset.md',
  'api/rest/errors.md',
  'api/content-contract.md',
]

const GENERATED_COMMENT = '<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->'

function fail(message) {
  throw new Error(message)
}

function charLength(text) {
  return [...text].length
}

function escapeCell(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .split(/(`[^`]*`)/g)
    .map((part) => (part.startsWith('`') ? part : part.replace(/</g, '&lt;').replace(/>/g, '&gt;')))
    .join('')
    .trim()
}

function mdTable(headers, rows) {
  const head = `| ${headers.map(escapeCell).join(' | ')} |`
  const sep = `| ${headers.map(() => '------').join(' | ')} |`
  const body = rows.map((cells) => `| ${cells.map(escapeCell).join(' | ')} |`)
  return [head, sep, ...body].join('\n')
}

function code(value) {
  return `\`${String(value).replace(/`/g, '\\`')}\``
}

function slugifyHeading(text) {
  return String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u0000-\u001f]/g, '')
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase()
}

function renderPage({ title, description, body }) {
  return [
    '---',
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(description)}`,
    'generated: true',
    'editLink: false',
    'outline: [2, 3]',
    '---',
    GENERATED_COMMENT,
    '',
    body.trim(),
    '',
  ].join('\n')
}

function quoteBlock(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  return lines.map((line) => (line.length > 0 ? `> ${line}` : '>')).join('\n')
}

function formatDefault(value) {
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function schemaTypeText(schema) {
  if (schema === null || schema === undefined) return 'unknown'
  if (typeof schema !== 'object') return 'unknown'
  if (schema.enum) return schema.enum.map((v) => String(v)).join(' | ')
  if (Object.prototype.hasOwnProperty.call(schema, 'const')) return String(schema.const)
  if (Array.isArray(schema.anyOf)) {
    const parts = []
    for (const branch of schema.anyOf) {
      const text = schemaTypeText(branch)
      if (!parts.includes(text)) parts.push(text)
    }
    return parts.join(' | ')
  }
  if (schema.type === 'array') {
    const item = schema.items ?? {}
    if (item.type === 'object' && item.properties && Object.keys(item.properties).length > 0) {
      return 'object[]'
    }
    return `${schemaTypeText(item)}[]`
  }
  if (schema.type === 'object') return 'object'
  if (schema.type) return String(schema.type)
  if (schema.properties) return 'object'
  if (schema.additionalProperties !== undefined) return 'object'
  return 'unknown'
}

function schemaConstraintList(schema) {
  const items = []
  if (!schema || typeof schema !== 'object') return items
  if (schema.format) items.push(`格式：${schema.format}`)
  if (Object.prototype.hasOwnProperty.call(schema, 'default')) {
    items.push(`默认值：${formatDefault(schema.default)}`)
  }
  if (typeof schema.minimum === 'number') items.push(`最小值：${schema.minimum}`)
  if (typeof schema.maximum === 'number') items.push(`最大值：${schema.maximum}`)
  if (typeof schema.minLength === 'number') items.push(`最小长度：${schema.minLength}`)
  if (typeof schema.maxLength === 'number') items.push(`最大长度：${schema.maxLength}`)
  if (typeof schema.minItems === 'number') items.push(`最少项数：${schema.minItems}`)
  if (typeof schema.maxItems === 'number') items.push(`最多项数：${schema.maxItems}`)
  if (schema.pattern) items.push(`匹配正则：${schema.pattern}`)
  return items
}

function schemaDescription(schema, extra = []) {
  const desc = typeof schema?.description === 'string' && schema.description.trim().length > 0 ? schema.description.trim() : ''
  const constraints = [...schemaConstraintList(schema), ...extra].filter(Boolean)
  if (desc && constraints.length > 0) return `${desc}；${constraints.join('；')}`
  if (desc) return desc
  if (constraints.length > 0) return constraints.join('；')
  return '—'
}

/** JSON Schema → 参数行（参数/类型/必填/说明），嵌套对象展开为带路径的多行 */
function flattenMcpSchema(schema) {
  const rows = []
  if (!schema || typeof schema !== 'object') return rows
  if (schema.type !== 'object' || !schema.properties) return rows
  const walk = (props, requiredSet, prefix, parentRequired) => {
    for (const [name, prop] of Object.entries(props)) {
      if (!prop || typeof prop !== 'object') continue
      const pathName = prefix ? `${prefix}${name}` : name
      const required = parentRequired && requiredSet.has(name)
      const isObjectWithProps =
        prop.type === 'object' && prop.properties && Object.keys(prop.properties).length > 0
      if (isObjectWithProps) {
        rows.push({
          name: pathName,
          type: 'object',
          required,
          description: schemaDescription(prop),
        })
        walk(prop.properties, new Set(prop.required ?? []), `${pathName}.`, required)
        continue
      }
      if (prop.type === 'array') {
        const items = prop.items ?? {}
        const itemIsObject =
          items.type === 'object' && items.properties && Object.keys(items.properties).length > 0
        if (itemIsObject) {
          rows.push({
            name: pathName,
            type: 'object[]',
            required,
            description: schemaDescription(prop),
          })
          walk(items.properties, new Set(items.required ?? []), `${pathName}[].`, required)
          continue
        }
        const extra = schemaConstraintList(items)
        rows.push({
          name: pathName,
          type: `${schemaTypeText(items)}[]`,
          required,
          description: schemaDescription(prop, extra),
        })
        continue
      }
      rows.push({
        name: pathName,
        type: schemaTypeText(prop),
        required,
        description: schemaDescription(prop),
      })
    }
  }
  walk(schema.properties, new Set(schema.required ?? []), '', true)
  return rows
}

function mcpParamsTable(schema) {
  const rows = flattenMcpSchema(schema)
  if (rows.length === 0) return '无参数。'
  return mdTable(
    ['参数', '类型', '必填', '说明'],
    rows.map((r) => [code(r.name), code(r.type), r.required ? '是' : '否', r.description]),
  )
}

function validateSummary(label, summary) {
  if (typeof summary !== 'string' || summary.trim().length === 0) {
    fail(`${label} 缺少 summary`)
  }
  const text = summary.trim()
  if (text.includes('\n')) fail(`${label} 的 summary 必须为单行`)
  if (charLength(text) > 40) fail(`${label} 的 summary 超过 40 字：${text}`)
  return text
}

function validateCodeList(label, errors, registry) {
  if (!Array.isArray(errors)) fail(`${label} 的 errors 必须为数组`)
  const out = []
  for (const item of errors) {
    if (typeof item !== 'string' || !registry.byCode.has(item)) {
      fail(`${label} 的 errors 含未注册错误码：${String(item)}`)
    }
    if (!out.includes(item)) out.push(item)
  }
  return out
}

function validateToolAnnotations(toolsPayload, rawAnnotations, registry, restByKey) {
  const tools = toolsPayload.tools ?? []
  const toolNames = new Set(tools.map((t) => t.name))
  const rawKeys = Object.keys(rawAnnotations)
  const missing = [...toolNames].filter((n) => !(n in rawAnnotations))
  const extra = rawKeys.filter((k) => !toolNames.has(k))
  if (missing.length > 0) fail(`mcp-tools.yaml 缺少工具条目：${missing.join(', ')}`)
  if (extra.length > 0) fail(`mcp-tools.yaml 出现不存在的工具：${extra.join(', ')}`)

  const out = new Map()
  for (const tool of tools) {
    const raw = rawAnnotations[tool.name]
    if (!raw || typeof raw !== 'object') fail(`mcp-tools.yaml 的 ${tool.name} 条目格式错误`)
    const label = `mcp-tools.yaml 的 ${tool.name}`
    const summary = validateSummary(label, raw.summary)
    if (!Array.isArray(raw.returns) || raw.returns.length === 0) {
      fail(`${label} 缺少 returns 返回要点`)
    }
    const returns = raw.returns.map((r) => {
      if (typeof r !== 'string' || r.trim().length === 0) fail(`${label} 的 returns 含空条目`)
      return r.trim()
    })
    if (!Object.prototype.hasOwnProperty.call(raw, 'errors')) fail(`${label} 缺少 errors 字段`)
    const errors = validateCodeList(label, raw.errors, registry)
    let notes = null
    if (raw.notes !== undefined) {
      if (typeof raw.notes !== 'string') fail(`${label} 的 notes 必须为字符串`)
      notes = raw.notes.trim()
    }
    let example = null
    if (raw.example !== undefined) {
      example = raw.example
      validateToolExample(label, example, tool.inputSchema)
    }
    let remoteEndpoints = null
    if (raw.remoteEndpoints !== undefined) {
      if (!Array.isArray(raw.remoteEndpoints)) fail(`${label} 的 remoteEndpoints 必须为数组`)
      remoteEndpoints = raw.remoteEndpoints.map((entry) => {
        if (typeof entry !== 'string') fail(`${label} 的 remoteEndpoints 条目必须为字符串`)
        if (entry.includes('/api/')) {
          fail(`${label} 的 remoteEndpoints 不得带 /api 前缀：${entry}`)
        }
        const m = entry.match(/^(GET|POST) (\/[A-Za-z0-9_:/.-]+)$/)
        if (!m) fail(`${label} 的 remoteEndpoints 格式须为「方法 路径」：${entry}`)
        const key = `${m[1]} ${m[2]}`
        if (!restByKey.has(key)) fail(`${label} 的 remoteEndpoints 指向不存在的端点：${entry}`)
        return { method: m[1], pathNoPrefix: m[2], key }
      })
    }
    out.set(tool.name, { summary, returns, errors, notes, example, remoteEndpoints })
  }
  return out
}

function validateToolExample(label, example, inputSchema) {
  if (typeof example !== 'object' || example === null || Array.isArray(example)) {
    fail(`${label} 的 example 应为调用参数对象（键须为工具入参）`)
  }
  const props = inputSchema?.properties ?? {}
  validateExampleAgainstSchema(`${label} 的 example`, example, { type: 'object', properties: props, required: inputSchema?.required ?? [] })
}

function validateExampleAgainstSchema(label, value, schema) {
  if (!schema || typeof schema !== 'object') return
  if (schema.type === 'array' && Array.isArray(value)) {
    for (const item of value) validateExampleAgainstSchema(`${label}[]`, item, schema.items)
    return
  }
  if (schema.type === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    const props = schema.properties ?? {}
    for (const [k, v] of Object.entries(value)) {
      if (!(k in props)) fail(`${label} 含不存在的参数：${k}`)
      validateExampleAgainstSchema(`${label}.${k}`, v, props[k])
    }
  }
}

function validateRestAnnotations(result, rawAnnotations) {
  const endpoints = result.endpoints
  const byKey = new Map(endpoints.map((e) => [e.key, e]))
  const rawKeys = Object.keys(rawAnnotations)
  const missing = endpoints.filter((e) => !(e.key in rawAnnotations)).map((e) => e.key)
  const extra = rawKeys.filter((k) => !byKey.has(k))
  if (missing.length > 0) fail(`rest-endpoints.yaml 缺少端点条目：${missing.join('; ')}`)
  if (extra.length > 0) fail(`rest-endpoints.yaml 出现不存在的端点：${extra.join('; ')}`)

  const exceptionSet = new Set(result.exceptionClasses)
  const out = new Map()
  for (const endpoint of endpoints) {
    const raw = rawAnnotations[endpoint.key]
    if (!raw || typeof raw !== 'object') fail(`rest-endpoints.yaml 的 ${endpoint.key} 条目格式错误`)
    const label = `rest-endpoints.yaml 的 ${endpoint.key}`
    const summary = validateSummary(label, raw.summary)
    if (!Object.prototype.hasOwnProperty.call(raw, 'errors')) fail(`${label} 缺少 errors 字段`)
    const errors = validateCodeList(label, raw.errors, result.errorRegistry)
    let notes = null
    if (raw.notes !== undefined) {
      if (typeof raw.notes !== 'string') fail(`${label} 的 notes 必须为字符串`)
      notes = raw.notes.trim()
    }
    const exceptionClass = endpoint.bodyClassNames.find((c) => exceptionSet.has(c)) ?? null
    const hasOverride = raw.requiredOverride !== undefined
    if (exceptionClass) {
      if (!hasOverride || typeof raw.requiredOverride !== 'object' || raw.requiredOverride === null || Array.isArray(raw.requiredOverride)) {
        fail(`${label} 的入参类 ${exceptionClass} 全部字段标了 @IsOptional()，注释层必须用 requiredOverride 显式声明真实必填性`)
      }
      const topLevel = new Set(endpoint.bodyFields.filter((f) => !f.name.includes('.') && !f.name.includes('[')).map((f) => f.name))
      const overrideKeys = Object.keys(raw.requiredOverride)
      for (const k of overrideKeys) {
        if (!topLevel.has(k)) fail(`${label} 的 requiredOverride 含不存在的字段：${k}`)
        if (typeof raw.requiredOverride[k] !== 'boolean') fail(`${label} 的 requiredOverride.${k} 必须为布尔值`)
      }
      for (const k of topLevel) {
        if (!overrideKeys.includes(k)) fail(`${label} 的 requiredOverride 缺少字段：${k}`)
      }
    } else if (hasOverride) {
      fail(`${label} 不是例外入参类，不允许使用 requiredOverride`)
    }
    out.set(endpoint.key, { summary, errors, notes, requiredOverride: raw.requiredOverride ?? null })
  }
  return out
}

function applyRequiredOverride(endpoint, annotation) {
  if (!annotation.requiredOverride) return endpoint.bodyFields
  return endpoint.bodyFields.map((field) => {
    if (Object.prototype.hasOwnProperty.call(annotation.requiredOverride, field.name)) {
      return { ...field, required: annotation.requiredOverride[field.name] }
    }
    return field
  })
}

function collectMcpGroups(pages, toolsPayload) {
  const outputPages = []
  const seenGroupIds = new Set()
  const allToolsAssigned = new Set()
  for (const page of pages.mcp.pages) {
    if (!page.output || !page.title) fail('pages.yaml 的 MCP 页面缺少 output 或 title')
    const groups = []
    for (const group of page.groups ?? []) {
      if (!group.id || !group.title) fail(`pages.yaml 的 MCP 分组缺少 id 或 title（${page.output}）`)
      if (seenGroupIds.has(group.id)) fail(`pages.yaml 的 MCP 分组 id 重复：${group.id}`)
      seenGroupIds.add(group.id)
      const groupTools = toolsPayload.tools
        .filter((t) => t.group.id === group.id)
        .sort((a, b) => a.sourceOrder - b.sourceOrder)
      if (groupTools.length === 0) fail(`MCP 分组 ${group.id} 没有工具`)
      for (const t of groupTools) {
        if (allToolsAssigned.has(t.name)) fail(`工具 ${t.name} 被分配到多个分组`)
        allToolsAssigned.add(t.name)
      }
      groups.push({ ...group, tools: groupTools })
    }
    if (groups.length === 0) fail(`MCP 页面 ${page.output} 没有任何分组`)
    outputPages.push({ ...page, groups })
  }
  for (const tool of toolsPayload.tools) {
    if (!allToolsAssigned.has(tool.name)) {
      fail(`工具 ${tool.name} 不属于 pages.yaml 的任何 MCP 分组`)
    }
  }
  return outputPages
}

function assignRestDomains(pages, result) {
  const prefixToPlace = new Map()
  const domains = []
  for (const domain of pages.rest.domains) {
    if (!domain.id || !domain.title || !domain.output) fail('pages.yaml 的 REST 域缺少 id、title 或 output')
    const resources = []
    for (const resource of domain.resources ?? []) {
      if (!resource.prefix || !resource.title) fail(`pages.yaml 的 REST 资源缺少 prefix 或 title（${domain.id}）`)
      if (!(domain.controllerPrefixes ?? []).includes(resource.prefix)) {
        fail(`REST 域 ${domain.id} 的资源前缀 ${resource.prefix} 不在 controllerPrefixes 中`)
      }
      if (prefixToPlace.has(resource.prefix)) fail(`控制器前缀 ${resource.prefix} 被多个域或资源声明`)
      const place = { domain, resource }
      prefixToPlace.set(resource.prefix, place)
      resources.push({ ...resource, endpoints: [] })
    }
    for (const prefix of domain.controllerPrefixes ?? []) {
      if (!resources.some((r) => r.prefix === prefix)) {
        fail(`REST 域 ${domain.id} 的 controllerPrefixes 缺少对应资源：${prefix}`)
      }
    }
    domains.push({ ...domain, resources })
  }
  for (const endpoint of result.endpoints) {
    const place = prefixToPlace.get(endpoint.controllerPath)
    if (!place) fail(`端点 ${endpoint.key} 的控制器前缀 ${endpoint.controllerPath} 未在 pages.yaml 中分组`)
    const domain = domains.find((d) => d.id === place.domain.id)
    const resource = domain.resources.find((r) => r.prefix === place.resource.prefix)
    resource.endpoints.push(endpoint)
  }
  for (const domain of domains) {
    let total = 0
    for (const resource of domain.resources) {
      resource.endpoints.sort((a, b) => a.sourceOrder - b.sourceOrder)
      total += resource.endpoints.length
      if (resource.endpoints.length === 0) fail(`REST 资源 ${resource.prefix} 没有任何端点`)
    }
    const expectedCount = pages.expected.restDomains?.[domain.id]
    if (expectedCount !== total) {
      fail(`REST 域 ${domain.id} 端点数为 ${total}，期望 ${String(expectedCount)}`)
    }
  }
  if (result.endpoints.length !== pages.expected.restEndpoints) {
    fail(`REST 端点总数为 ${result.endpoints.length}，期望 ${pages.expected.restEndpoints}`)
  }
  return domains
}

function collectAllOutputs(pages, mcpPages, domains) {
  const files = [
    pages.pages.overview.output,
    pages.mcp.index.output,
    ...mcpPages.map((p) => p.output),
    pages.rest.index.output,
    ...domains.map((d) => d.output),
    pages.pages.restErrors.output,
    pages.pages.contentContract.output,
  ]
  const dedup = new Set(files)
  if (dedup.size !== files.length) fail('pages.yaml 声明的输出文件有重复')
  const expected = new Set(EXPECTED_FILES)
  for (const f of files) {
    if (!expected.has(f)) fail(`pages.yaml 声明了契约外的输出文件：${f}`)
  }
  for (const f of expected) {
    if (!dedup.has(f)) fail(`pages.yaml 缺少契约要求的输出文件：${f}`)
  }
  return files
}

function renderMcpGroupPage(page, annotations, registry) {
  const intro = `本页包含${page.groups.map((g) => `${g.title}组 ${g.tools.length} 个工具`).join('、')}。`
  const blocks = [intro]
  for (const group of page.groups) {
    for (const tool of group.tools) {
      const ann = annotations.get(tool.name)
      const meta = [`- 适用模式：${tool.availability}`]
      if (ann.remoteEndpoints && ann.remoteEndpoints.length > 0) {
        meta.push(
          `- 远程模式对应端点：${ann.remoteEndpoints.map((e) => `${e.method} /api${e.pathNoPrefix}`).join('、')}`,
        )
      }
      meta.push(`- 出处：${code(tool.sourceFile)}`)
      const errorLines =
        ann.errors.length > 0
          ? ann.errors.map((c) => `- ${code(c)} — ${registry.byCode.get(c).msg}`)
          : ['- 无列出的业务错误码。']
      const sections = [
        `## ${tool.name}`,
        ann.summary,
        meta.join('\n'),
        '**参数**',
        mcpParamsTable(tool.inputSchema),
        '**返回要点**',
        ann.returns.map((r) => `- ${r}`).join('\n'),
        '**可能的错误**',
        errorLines.join('\n'),
      ]
      if (ann.notes) {
        sections.push('**备注**', ann.notes)
      }
      if (ann.example !== null) {
        sections.push('**示例调用参数**', '```json\n' + JSON.stringify(ann.example, null, 2) + '\n```')
      }
      sections.push('**原始描述（agent 读到的原文）**', quoteBlock(tool.description))
      blocks.push(sections.join('\n\n'))
    }
  }
  return renderPage({
    title: page.title,
    description: page.description || page.title,
    body: blocks.join('\n\n'),
  })
}

function renderMcpIndexPage(pages, mcpPages, toolsPayload, annotations) {
  const groupCount = mcpPages.reduce((n, p) => n + p.groups.length, 0)
  const rows = []
  for (const page of mcpPages) {
    for (const group of page.groups) {
      for (const tool of group.tools) {
        const ann = annotations.get(tool.name)
        const anchor = slugifyHeading(tool.name)
        const linkPath = page.output.replace(/^api\//, '/api/').replace(/\.md$/, '.html')
        const link = `[${tool.name}](${linkPath}#${anchor})`
        rows.push([link, group.title, ann.summary, tool.availability])
      }
    }
  }
  const body = [
    `共 ${toolsPayload.toolCount} 个 MCP 工具，分 ${groupCount} 组；工具名链接到所属分组页的条目。`,
    '',
    '远程模式下业务工具调用对应的 REST 端点，鉴权失败返回 `BIZ_AUTH_TOKEN_INVALID`；连接与管理站组的 4 个工具仅在市场包入口注册。',
    '',
    mdTable(['工具', '分组', '中文用途', '适用模式'], rows),
  ].join('\n')
  return renderPage({
    title: pages.mcp.index.title,
    description: pages.mcp.index.description || pages.mcp.index.title,
    body,
  })
}

function renderRestEndpoint(endpoint, annotation, registry) {
  const sections = [
    `### ${endpoint.method} ${endpoint.path}`,
    annotation.summary,
    [`- 鉴权：${endpoint.authLabel}`, `- 出处：${code(endpoint.controllerFile)}`].join('\n'),
  ]
  if (endpoint.pathFields.length > 0) {
    sections.push(
      '**路径参数**',
      mdTable(
        ['参数', '类型', '必填', '说明'],
        endpoint.pathFields.map((f) => [code(f.name), code(f.type), f.required ? '是' : '否', f.description]),
      ),
    )
  }
  if (endpoint.queryFields.length > 0) {
    sections.push(
      '**查询参数**',
      mdTable(
        ['参数', '类型', '必填', '说明'],
        endpoint.queryFields.map((f) => [code(f.name), code(f.type), f.required ? '是' : '否', f.description]),
      ),
    )
  }
  const bodyFields = applyRequiredOverride(endpoint, annotation)
  if (endpoint.inputKind === 'json') {
    sections.push(
      '**请求体（application/json）**',
      bodyFields.length > 0
        ? mdTable(
            ['字段', '类型', '必填', '约束', '说明'],
            bodyFields.map((f) => [
              code(f.name),
              code(f.type),
              f.required ? '是' : '否',
              f.constraints,
              f.description,
            ]),
          )
        : '无。',
    )
  } else if (endpoint.inputKind === 'multipart') {
    sections.push(
      '**请求体（multipart/form-data）**',
      mdTable(
        ['字段', '类型', '必填', '约束', '说明'],
        endpoint.multipartFields.map((f) => [
          code(f.name),
          code(f.type),
          f.required ? '是' : '否',
          f.constraints,
          f.description,
        ]),
      ),
    )
  }
  const out = endpoint.output
  if (out.kind === 'none') {
    sections.push('**响应 data**', '无。')
  } else if (out.kind === 'dict') {
    sections.push('**响应 data**', '字典映射：键为字典 key，值为 `{ value, label }` 选项数组。')
  } else if (out.kind === 'stream') {
    sections.push('**响应 data**', '文件流。')
  } else {
    const lines = []
    if (out.nullable) lines.push('可为 null（未命中时 data 为 null）。', '')
    if (out.kind === 'page') lines.push('分页，行字段：')
    else if (out.kind === 'array') lines.push('数组，元素字段：')
    lines.push(
      mdTable(
        ['字段', '类型', '说明'],
        (out.fields ?? []).map((f) => [code(f.name), code(f.type), f.description]),
      ),
    )
    sections.push('**响应 data**', lines.join('\n'))
  }
  const errorEntries = []
  const addError = (errCode, msg) => {
    if (!errorEntries.some((e) => e.code === errCode)) errorEntries.push({ code: errCode, msg })
  }
  addError('500', '参数校验失败，msg 为首条校验消息')
  if (endpoint.authMode === 'dual') {
    addError('BIZ_AUTH_SESSION_EXPIRED', registry.byCode.get('BIZ_AUTH_SESSION_EXPIRED').msg)
    addError('BIZ_AUTH_TOKEN_INVALID', registry.byCode.get('BIZ_AUTH_TOKEN_INVALID').msg)
  } else if (endpoint.authMode === 'session') {
    addError('BIZ_AUTH_SESSION_EXPIRED', registry.byCode.get('BIZ_AUTH_SESSION_EXPIRED').msg)
  } else if (endpoint.authMode === 'api-token') {
    addError('BIZ_AUTH_TOKEN_INVALID', registry.byCode.get('BIZ_AUTH_TOKEN_INVALID').msg)
  }
  for (const errCode of annotation.errors) {
    addError(errCode, registry.byCode.get(errCode).msg)
  }
  sections.push('**可能的错误**', errorEntries.map((e) => `- ${code(e.code)} — ${e.msg}`).join('\n'))
  if (annotation.notes) sections.push('**备注**', annotation.notes)
  return sections.join('\n\n')
}

function renderRestDomainPage(domain, restAnnotations, registry) {
  const total = domain.resources.reduce((n, r) => n + r.endpoints.length, 0)
  const blocks = [domain.description ? `${domain.description}本域共 ${total} 个端点。` : `本域共 ${total} 个端点。`]
  for (const resource of domain.resources) {
    blocks.push(`## ${resource.title}`)
    for (const ep of resource.endpoints) {
      blocks.push(renderRestEndpoint(ep, restAnnotations.get(ep.key), registry))
    }
  }
  return renderPage({
    title: domain.title,
    description: domain.description || domain.title,
    body: blocks.join('\n\n'),
  })
}

function renderRestIndexPage(pages, domains, restAnnotations) {
  const rows = []
  let total = 0
  for (const domain of domains) {
    for (const resource of domain.resources) {
      for (const ep of resource.endpoints) {
        total += 1
        rows.push([code(`${ep.method} ${ep.path}`), ep.authLabel, restAnnotations.get(ep.key).summary])
      }
    }
  }
  const body = [
    `共 ${total} 个 REST 端点，分 ${domains.length} 个业务域；路径均包含 \`/api\` 前缀。`,
    '',
    '鉴权方式包括公开、仅会话、仅个人 API token 与会话或个人 API token（会话优先）；响应信封与错误码见[错误码](/api/rest/errors.html)。',
    '',
    mdTable(['方法与路径', '鉴权方式', '中文用途'], rows),
  ].join('\n')
  return renderPage({
    title: pages.rest.index.title,
    description: pages.rest.index.description || pages.rest.index.title,
    body,
  })
}

function renderErrorsPage(pages, registry) {
  const rows = registry.entries.map((e) => [code(e.code), e.domain, e.msg])
  rows.push([
    code('500'),
    '通用（非业务码）',
    '参数校验失败（msg 为首条校验消息，无字段信息时为「参数错误」）或未处理异常（msg 为「系统繁忙，请稍后再试」）',
  ])
  const body = [
    '本页说明 REST 接口的统一响应信封与全部业务错误码。',
    '## 响应信封',
    [
      '所有 REST 接口返回如下结构的 JSON。成功时：',
      '',
      '```json',
      JSON.stringify(
        { status: true, code: '0', msg: 'success', data: {}, timestamp: 1766707200000 },
        null,
        2,
      ),
      '```',
      '',
      '失败时：',
      '',
      '```json',
      JSON.stringify(
        { status: false, code: 'BIZ_AUTH_CREDENTIALS', msg: '邮箱或密码错误', data: null, timestamp: 1766707200000 },
        null,
        2,
      ),
      '```',
      '',
      '- `status`：是否成功',
      "- `code`：成功为 `0`；业务失败为 `BIZ_*`；参数校验失败与未处理异常为 `500`",
      '- `msg`：成功为 `success`；失败为错误提示语',
      '- `data`：成功时的数据；失败为 `null`',
      '- `timestamp`：服务端时间戳（毫秒）',
    ].join('\n'),
    '## 为什么出错时 HTTP 状态码仍是 200',
    '全局异常过滤器把业务异常、参数校验失败与未处理异常统一转换为上述响应信封，并以 HTTP 200 返回。因此调用方必须以 `status` 与 `code` 判断结果，HTTP 状态码不能说明调用是否成功。',
    '## 参数校验与系统错误',
    [
      '- `code` 为 `500` 且 `msg` 为首条字段校验消息时，表示参数校验失败；没有字段信息时 `msg` 为 `参数错误`。',
      '- 未处理异常（含非参数校验的 HTTP 异常）统一返回 `code` 为 `500`、`msg` 为 `系统繁忙，请稍后再试`。',
    ].join('\n'),
    '## 错误码表',
    mdTable(['错误码', '所属域', '含义与处理'], rows),
  ].join('\n\n')
  return renderPage({
    title: pages.pages.restErrors.title,
    description: 'REST 接口的统一响应信封、HTTP 状态码说明与全部业务错误码。',
    body,
  })
}

function renderContentContractPage(pages, toolsPayload, contract) {
  const versionCreate = toolsPayload.tools.find((t) => t.name === 'version_create')
  if (!versionCreate) fail('mcp-tools.json 缺少 version_create，无法生成内容契约页')
  const contentSchema = versionCreate.inputSchema?.properties?.content
  if (!contentSchema) fail('version_create 入参缺少 content 定义，无法生成内容契约页')
  const wrapperSchema = {
    type: 'object',
    properties: { content: contentSchema },
    required: ['content'],
  }
  const structureRows = flattenMcpSchema(wrapperSchema).map((r) => [
    code(r.name),
    code(r.type),
    r.required ? '是' : '否',
    r.description,
  ])
  const blockRows = (contract.blockTypes ?? []).map((b) => [code(b.name), b.required, b.note || '—'])
  const styleRows = (contract.styleKeys ?? []).map((k) => [code(k.key), k.range, k.note || '—'])
  const body = [
    contract.intro,
    '## 页面树结构',
    '字段路径以 content 为根，嵌套对象与数组按 `页[].块[]` 展开。',
    mdTable(['字段', '类型', '必填', '说明'], structureRows),
    '## 块类型',
    mdTable(['块类型', '要求', '说明'], blockRows),
    '## 画布尺寸与缺省排版',
    [
      contract.canvas?.text ?? '',
      `画布宽 ${contract.canvas?.width ?? 1280} px、高 ${contract.canvas?.height ?? 720} px。`,
      '',
      String(contract.defaultLayout?.text ?? '').trim(),
    ]
      .filter((s) => s.length > 0)
      .join('\n\n'),
    '## 样式键与取值范围',
    mdTable(['键', '取值范围', '说明'], styleRows),
    '## 页数与体积上限',
    (contract.limits ?? []).map((item) => `- ${item}`).join('\n'),
    '## 使用建议',
    (contract.suggestions ?? []).map((item) => `- ${item}`).join('\n'),
  ].join('\n\n')
  return renderPage({
    title: pages.pages.contentContract.title,
    description: 'version_create 的 content 契约：页面树结构、块类型、样式键、画布与缺省排版、页数与体积上限。',
    body,
  })
}

function renderOverviewPage(pages, mcpPages, domains, toolsPayload, restResult, versions) {
  const mcpGroupLines = []
  let toolCount = 0
  for (const page of mcpPages) {
    for (const group of page.groups) {
      toolCount += group.tools.length
      mcpGroupLines.push(
        `- [${group.title}](${page.output.replace(/^api\//, '/api/').replace(/\.md$/, '.html')})：${group.tools.length} 个`,
      )
    }
  }
  const restDomainLines = []
  let endpointCount = 0
  const domainOutput = new Map(domains.map((d) => [d.id, d.output]))
  for (const domain of domains) {
    const count = domain.resources.reduce((n, r) => n + r.endpoints.length, 0)
    endpointCount += count
    restDomainLines.push(
      `- [${domain.title}](${domainOutput.get(domain.id).replace(/^api\//, '/api/').replace(/\.md$/, '.html')})：${count} 个`,
    )
  }
  const mcpGroupCount = mcpPages.reduce((n, p) => n + p.groups.length, 0)
  const body = [
    [
      `本页介绍 deck-loop 对外提供的两类接口：MCP 工具与 REST 端点。MCP 工具供 coding agent 在本地或远程模式下调用；REST 端点供 Web 管理站、远程模式的 MCP 客户端以及其他集成直接调用。两者操作同一套数据模型，远程模式下 MCP 工具会调用对应的 REST 端点，映射写在每个工具条目的「远程模式对应端点」一行。`,
      '',
      '内容 JSON 的写法见[内容契约](/api/content-contract.html)。本页与后续参考页由脚本生成，内容取自代码；适用于本地与远程两种使用模式。',
    ].join('\n'),
    '## MCP 工具',
    [
      `共 ${toolCount} 个 MCP 工具，分 ${mcpGroupCount} 组：`,
      '',
      ...mcpGroupLines,
      '',
      'MCP 鉴权：本地模式下无需鉴权，MCP 进程直接访问本地库；远程模式下由 MCP 客户端在请求头携带个人 API token（`X-Api-Token`），鉴权失败返回 `BIZ_AUTH_TOKEN_INVALID`。连接与管理站组的 4 个工具仅在市场包入口注册，其余工具在本地与远程模式下一致。远程不可达时返回工具错误 `DECK_LOOP_REMOTE_UNREACHABLE`，它不是业务错误码。',
      '',
      '入口：[MCP 工具总表](/api/mcp/index.html)。',
    ].join('\n'),
    '## REST 端点',
    [
      `共 ${endpointCount} 个 REST 端点，分 ${domains.length} 个业务域：`,
      '',
      ...restDomainLines,
      '',
      'REST 鉴权方式：公开（无需凭证，注册与登录以及两个由签名或下载票据自证的文件端点）、仅会话（请求头 `X-Auth-Token`）、仅个人 API token（请求头 `X-Api-Token`）、会话或个人 API token（会话优先）。个人 API token 在 Web 管理站的设置页签发，也可通过浏览器授权流程签发（有效期 90 天）；同时携带会话与 token 时优先使用会话。',
      '',
      '入口：[REST 端点总表](/api/rest/index.html)；错误码说明见[错误码](/api/rest/errors.html)。',
    ].join('\n'),
    '## 响应信封与错误',
    [
      'REST 接口统一返回 `{ status, code, msg, data, timestamp }`。成功时 `status` 为 true、`code` 为 `0`、`msg` 为 `success`；业务失败时 `status` 为 false、`code` 为 `BIZ_*` 业务码、`msg` 为提示语；参数校验失败与未处理异常的 `code` 为 `500`。',
      '',
      'HTTP 状态码恒为 200，即使发生业务错误或未处理异常也是 200；调用方须按 `status` 与 `code` 判断结果，不能只看 HTTP 状态码。信封示例、原因与全部错误码见[错误码](/api/rest/errors.html)。',
    ].join('\n'),
    [
      `本页生成依据：mcp-server 包版本 ${versions.mcp}、@deck-loop/core 包版本 ${versions.core}；接口以 main 分支代码为准。`,
    ].join('\n'),
  ].join('\n\n')
  return renderPage({
    title: pages.pages.overview.title,
    description: 'deck-loop API 参考概览：MCP 工具与 REST 端点的关系、鉴权、响应信封与分组入口。',
    body,
  })
}

function buildAll() {
  const pages = loadPagesConfig()
  const toolsPayload = readCachedTools()
  if (!toolsPayload) {
    fail(`缺少 ${relRepo(PATHS.mcpToolsCache)}，先运行 pnpm gen:api 或 pnpm check:api（会导出 MCP 工具清单）`)
  }
  if ((toolsPayload.tools?.length ?? 0) !== pages.expected?.mcpTools) {
    fail(`mcp-tools.json 工具数 ${toolsPayload.tools?.length ?? 0} 与 pages.yaml 期望 ${pages.expected?.mcpTools} 不符`)
  }
  const result = extractRest()
  if (result.endpoints.length !== pages.expected?.restEndpoints) {
    fail(`解析到 ${result.endpoints.length} 个 REST 端点，期望 ${pages.expected?.restEndpoints} 个`)
  }
  const mcpAnnotations = validateToolAnnotations(
    toolsPayload,
    loadYamlFile('mcp-tools.yaml'),
    result.errorRegistry,
    new Map(result.endpoints.map((e) => [e.key, e])),
  )
  const restAnnotations = validateRestAnnotations(result, loadYamlFile('rest-endpoints.yaml'))
  const contract = loadYamlFile('content-contract.yaml')
  const mcpPages = collectMcpGroups(pages, toolsPayload)
  const domains = assignRestDomains(pages, result)
  collectAllOutputs(pages, mcpPages, domains)
  const mcpPackage = readJson(path.join(PATHS.mcpServer, 'package.json'))
  const corePackage = readJson(path.join(PATHS.serverNode, 'package.json'))
  const versions = { mcp: mcpPackage.version, core: corePackage.version }
  if (!versions.mcp || !versions.core) fail('读取 mcp-server 或 server-node 的包版本失败')

  const files = new Map()
  files.set(
    pages.pages.overview.output,
    renderOverviewPage(pages, mcpPages, domains, toolsPayload, result, versions),
  )
  files.set(pages.mcp.index.output, renderMcpIndexPage(pages, mcpPages, toolsPayload, mcpAnnotations))
  for (const page of mcpPages) {
    files.set(page.output, renderMcpGroupPage(page, mcpAnnotations, result.errorRegistry))
  }
  files.set(pages.rest.index.output, renderRestIndexPage(pages, domains, restAnnotations))
  for (const domain of domains) {
    files.set(domain.output, renderRestDomainPage(domain, restAnnotations, result.errorRegistry))
  }
  files.set(pages.pages.restErrors.output, renderErrorsPage(pages, result.errorRegistry))
  files.set(pages.pages.contentContract.output, renderContentContractPage(pages, toolsPayload, contract))
  if (files.size !== EXPECTED_FILES.length) {
    fail(`生成文件数为 ${files.size}，应为 ${EXPECTED_FILES.length}`)
  }
  return files
}

function listGeneratedFiles(dir) {
  if (!existsSync(dir)) return []
  const out = []
  const walk = (cur) => {
    for (const entry of readdirSync(cur)) {
      const abs = path.join(cur, entry)
      const st = statSync(abs)
      if (st.isDirectory()) walk(abs)
      else if (entry.endsWith('.md')) out.push(path.relative(PATHS.siteSrc, abs).split(path.sep).join('/'))
    }
  }
  walk(dir)
  return out.sort()
}

function writeGenerated(files) {
  mkdirSync(PATHS.apiOut, { recursive: true })
  for (const [rel, content] of files) {
    const abs = path.join(PATHS.siteSrc, rel)
    mkdirSync(path.dirname(abs), { recursive: true })
    writeFileSync(abs, content, 'utf8')
  }
  console.log(`[gen-api-ref] 已生成 ${files.size} 个页面到 site/api/`)
}

function checkGenerated(files) {
  const existing = listGeneratedFiles(PATHS.apiOut)
  const expected = [...files.keys()].sort()
  const missing = expected.filter((f) => !existing.includes(f))
  const extra = existing.filter((f) => !expected.includes(f))
  if (missing.length > 0 || extra.length > 0) {
    const parts = []
    if (missing.length > 0) parts.push(`缺少生成物：${missing.join(', ')}`)
    if (extra.length > 0) parts.push(`存在多余文件：${extra.join(', ')}`)
    fail(`site/api 与生成器输出不一致（${parts.join('；')}）`)
  }
  const diffs = []
  for (const [rel, content] of files) {
    const abs = path.join(PATHS.siteSrc, rel)
    const actual = existsSync(abs) ? readText(abs) : null
    if (actual === content) continue
    const actualHash = actual === null ? '(缺失)' : createHash('sha256').update(actual, 'utf8').digest('hex').slice(0, 12)
    const expectedHash = createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 12)
    let hint = ''
    if (actual !== null) {
      const aLines = actual.split('\n')
      const eLines = content.split('\n')
      const max = Math.max(aLines.length, eLines.length)
      for (let i = 0; i < max; i += 1) {
        if (aLines[i] !== eLines[i]) {
          hint = `第 ${i + 1} 行：仓库为 ${JSON.stringify(aLines[i] ?? '')}，生成器为 ${JSON.stringify(eLines[i] ?? '')}`
          break
        }
      }
    }
    diffs.push(`${rel}（仓库 ${actualHash} / 生成 ${expectedHash}）${hint ? `；${hint}` : ''}`)
  }
  if (diffs.length > 0) {
    fail(`生成物与生成器输出不一致：\n  - ${diffs.join('\n  - ')}`)
  }
  console.log(`[gen-api-ref] 生成物无漂移（${files.size} 个页面）`)
}

function main() {
  const check = process.argv.includes('--check')
  const files = buildAll()
  if (check) {
    checkGenerated(files)
    return
  }
  writeGenerated(files)
}

try {
  main()
} catch (error) {
  console.error(`[gen-api-ref] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
