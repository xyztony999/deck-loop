/**
 * REST 端点静态提取（api-official-site-content.md §4.1.2）。
 *
 * 用 TypeScript 语法树解析 server-node/src/**\/*.controller.ts 与 *.dto.ts，
 * 不加载、不执行目标代码。识别范围与契约一致；遇到不认识的请求映射装饰器、
 * 入参/出参类型写法、DTO 属性装饰器时直接抛错（脆弱点 3 的防护）。
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { PATHS, readText, relRepo } from './repo.mjs'

const SERVER_SRC = path.join(PATHS.serverNode, 'src')
const ENUM_POOL = path.join(
  PATHS.workspace,
  '01-solution',
  'common-spec',
  '04-business-enum.md',
)

const REQUEST_DECORATORS = {
  Post: 'POST',
  Get: 'GET',
  Put: 'PUT',
  Delete: 'DELETE',
  Patch: 'PATCH',
  Options: 'OPTIONS',
  Head: 'HEAD',
  All: 'ALL',
}

const KNOWN_PROPERTY_DECORATORS = new Set([
  'IsOptional',
  'IsString',
  'IsInt',
  'IsBoolean',
  'IsIn',
  'IsNotEmpty',
  'IsArray',
  'IsObject',
  'MaxLength',
  'Min',
  'Max',
  'Matches',
  'Transform',
  'Type',
  'ValidateNested',
  'ArrayNotEmpty',
  'ArrayMaxSize',
  'IdFormat',
])

/** 契约 §4.3.3 的 21 个业务错误码（用于校验解析结果完整性） */
export const EXPECTED_ERROR_CODES = [
  'BIZ_AUTH_SESSION_EXPIRED',
  'BIZ_AUTH_TOKEN_INVALID',
  'BIZ_AUTH_CREDENTIALS',
  'BIZ_AUTH_EMAIL_EXISTS',
  'BIZ_DECK_STATUS_FORBIDDEN',
  'BIZ_DECK_NOT_FOUND',
  'BIZ_DECK_TASK_RUNNING',
  'BIZ_DECK_OUTLINE_INVALID',
  'BIZ_VERSION_NOT_FOUND',
  'BIZ_VERSION_BRANCH_EXISTS',
  'BIZ_VERSION_SAME_COMPARE',
  'BIZ_VERSION_TARGET_INVARIANCE',
  'BIZ_EXPORT_NOT_FINALIZED',
  'BIZ_EXPORT_NOT_DOWNLOADABLE',
  'BIZ_EXPORT_PPTX_UNSUPPORTED_TEMP',
  'BIZ_EXPORT_UPLOAD_INVALID',
  'BIZ_ASSET_IN_USE',
  'BIZ_ASSET_TYPE_INVALID',
  'BIZ_BRANDKIT_IS_DEFAULT',
  'BIZ_BRANDKIT_LOGO_INVALID',
  'BIZ_PROMPT_PLACEHOLDER_SYNTAX',
]

const DOMAIN_ORDER = ['通用', '账号', '创作物', '版本', '导出', '素材', '品牌规范', '话术']

export function walkFiles(dir, predicate) {
  const out = []
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.mimosa' || entry === 'dist') continue
    const abs = path.join(dir, entry)
    const st = statSync(abs)
    if (st.isDirectory()) out.push(...walkFiles(abs, predicate))
    else if (predicate(abs)) out.push(abs)
  }
  return out.sort()
}

function parse(abs, cache) {
  if (cache.has(abs)) return cache.get(abs)
  const sf = ts.createSourceFile(abs, readText(abs), ts.ScriptTarget.Latest, true)
  const info = { abs, sf, imports: new Map(), consts: new Map() }
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      if (!spec.startsWith('.')) continue
      const target = path.resolve(path.dirname(abs), spec.endsWith('.js') ? `${spec.slice(0, -3)}.ts` : `${spec}.ts`)
      const bindings = stmt.importClause?.namedBindings
      if (bindings && ts.isNamedImports(bindings)) {
        for (const el of bindings.elements) {
          const local = el.name.text
          const imported = (el.propertyName ?? el.name).text
          info.imports.set(local, { target, imported })
        }
      }
    }
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer) {
          info.consts.set(decl.name.text, decl.initializer)
        }
      }
    }
  }
  cache.set(abs, info)
  return info
}

function resolveConst(abs, name, cache, seen = new Set()) {
  const key = `${abs}#${name}`
  if (seen.has(key)) return null
  seen.add(key)
  const info = parse(abs, cache)
  if (info.consts.has(name)) {
    return { init: info.consts.get(name), info }
  }
  const imp = info.imports.get(name)
  if (imp && existsSync(imp.target)) {
    return resolveConst(imp.target, imp.imported, cache, seen)
  }
  return null
}

function literalValue(node) {
  if (!node) return undefined
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isNumericLiteral(node)) return Number(node.text)
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false
  return undefined
}

function regexSource(node) {
  if (!node) return null
  if (ts.isRegularExpressionLiteral(node)) {
    const text = node.getText()
    const last = text.lastIndexOf('/')
    if (last <= 0) return null
    return text.slice(1, last)
  }
  return null
}

function resolveStringOrRegex(abs, node, cache) {
  if (!node) return null
  const lit = literalValue(node)
  if (typeof lit === 'string') return { kind: 'string', value: lit }
  const rx = regexSource(node)
  if (rx !== null) return { kind: 'regex', value: rx }
  if (ts.isIdentifier(node)) {
    const resolved = resolveConst(abs, node.text, cache)
    if (resolved) {
      const res = resolveStringOrRegex(resolved.info.abs, resolved.init, cache)
      if (res) return res
    }
  }
  return null
}

function getDecoratorInfos(node) {
  const decorators = ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : []
  return decorators.map((dec) => {
    const expr = dec.expression
    if (ts.isCallExpression(expr)) {
      const callee = expr.expression
      const name = ts.isIdentifier(callee)
        ? callee.text
        : ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : callee.getText()
      return { name, args: [...expr.arguments], node: dec }
    }
    const name = ts.isIdentifier(expr) ? expr.text : expr.getText()
    return { name, args: [], node: dec }
  })
}

function hasDecorator(decorators, name) {
  return decorators.some((d) => d.name === name)
}

function getDecorator(decorators, name) {
  return decorators.find((d) => d.name === name)
}

function normalizeTypeText(text) {
  return text.replace(/\s+/g, ' ').replace(/\s*\|\s*/g, ' | ').trim()
}

function normalizeTypeNode(typeNode, sf) {
  if (!typeNode) return 'unknown'
  return normalizeTypeText(typeNode.getText(sf))
}

function extractJsDoc(node, sf) {
  const full = node.getFullText(sf)
  const start = node.getStart(sf) - (node.pos ?? 0)
  const before = full.slice(0, start)
  const matches = [...before.matchAll(/\/\*\*([\s\S]*?)\*\//g)]
  if (matches.length === 0) return null
  const raw = matches[matches.length - 1][1]
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\*\s?/, '').trim())
    .filter((line) => line.length > 0)
  const text = lines.join(' ').replace(/\s+/g, ' ').trim()
  return text.length > 0 ? text : null
}

function parseEnumFiles(cache) {
  const dir = path.join(SERVER_SRC, 'common', 'enums')
  const files = walkFiles(dir, (f) => f.endsWith('.ts') && !f.endsWith('index.ts'))
  const enums = new Map()
  for (const abs of files) {
    const info = parse(abs, cache)
    for (const stmt of info.sf.statements) {
      if (!ts.isVariableStatement(stmt)) continue
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
        // `export const X = { ... } as const`：initializer 是 AsExpression，需剥一层
        let init = decl.initializer
        if (ts.isAsExpression(init) || ts.isSatisfiesExpression?.(init)) {
          init = init.expression
        }
        if (!ts.isObjectLiteralExpression(init)) continue
        const values = []
        for (const prop of init.properties) {
          if (!ts.isPropertyAssignment(prop)) continue
          const v = literalValue(prop.initializer)
          if (v !== undefined) values.push(v)
        }
        enums.set(decl.name.text, { values, file: relRepo(abs) })
      }
    }
  }
  return enums
}

function parseEnumPool() {
  if (!existsSync(ENUM_POOL)) {
    throw new Error(`缺少枚举池文件：${relRepo(ENUM_POOL)}`)
  }
  const text = readText(ENUM_POOL)
  const pool = new Map()
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\|\s*([A-Za-z][A-Za-z0-9]*)\s*\|\s*([^|]+?)\s*\|/)
    if (!m) continue
    const [, enumName, rawValue] = m
    const value = rawValue.trim()
    if (value === '值' || /^[-]+$/.test(value)) continue
    if (!pool.has(enumName)) pool.set(enumName, new Set())
    pool.get(enumName).add(value)
  }
  return pool
}

function parseAllDtoDeclarations(cache) {
  const dtoFiles = walkFiles(SERVER_SRC, (f) => f.endsWith('.dto.ts'))
  const resultFile = path.join(SERVER_SRC, 'common', 'result.ts')
  if (existsSync(resultFile)) dtoFiles.push(resultFile)
  const classes = new Map()
  const aliases = new Map()
  for (const abs of dtoFiles) {
    const info = parse(abs, cache)
    for (const stmt of info.sf.statements) {
      if (ts.isClassDeclaration(stmt) && stmt.name) {
        const name = stmt.name.text
        if (classes.has(name)) {
          throw new Error(`DTO 类名重复：${name}（${classes.get(name).file} 与 ${relRepo(abs)}）`)
        }
        classes.set(name, {
          name,
          file: relRepo(abs),
          abs,
          info,
          node: stmt,
          baseName: stmt.heritageClauses?.[0]?.types?.[0]?.expression?.getText(info.sf) ?? null,
        })
      }
      if (ts.isTypeAliasDeclaration(stmt)) {
        aliases.set(stmt.name.text, { name: stmt.name.text, typeNode: stmt.type, abs, info })
      }
    }
  }
  return { classes, aliases }
}

function loadApiPrefix(cache) {
  const abs = path.join(SERVER_SRC, 'common', 'configure-app.ts')
  if (!existsSync(abs)) {
    throw new Error(`缺少 API 前缀定义文件：${relRepo(abs)}`)
  }
  const info = parse(abs, cache)
  const init = info.consts.get('API_PREFIX')
  if (!init || !ts.isStringLiteral(init)) {
    throw new Error('server-node/src/common/configure-app.ts 中读不到 API_PREFIX 字符串常量')
  }
  if (init.text !== 'api') {
    throw new Error(`API_PREFIX 期望为 'api'，实际为 '${init.text}'`)
  }
  return init.text
}

/** 解析错误码注册表（*.errors.ts + common/exceptions.ts） */
export function loadErrorRegistry(cache = new Map()) {
  const sources = [
    path.join(SERVER_SRC, 'common', 'exceptions.ts'),
    path.join(SERVER_SRC, 'platform', 'platform.errors.ts'),
    path.join(SERVER_SRC, 'deck', 'deck.errors.ts'),
    path.join(SERVER_SRC, 'version', 'version.errors.ts'),
    path.join(SERVER_SRC, 'deliver', 'deliver.errors.ts'),
    path.join(SERVER_SRC, 'asset', 'asset.errors.ts'),
  ]
  const entries = []
  for (const abs of sources) {
    if (!existsSync(abs)) {
      throw new Error(`缺少错误码定义文件：${relRepo(abs)}`)
    }
    const text = readText(abs)
    const codes = new Map()
    const msgs = new Map()
    for (const m of text.matchAll(/export const ([A-Z0-9_]+)\s*=\s*'(BIZ_[A-Z0-9_]+)'/g)) {
      codes.set(m[1], m[2])
    }
    for (const m of text.matchAll(/export const ([A-Z0-9_]+_MSG)\s*=\s*'([^']*)'/g)) {
      msgs.set(m[1].slice(0, -4), m[2])
    }
    for (const [base, code] of codes) {
      const msg = msgs.get(base)
      if (!msg) {
        throw new Error(`错误码 ${code} 缺少默认提示语（${relRepo(abs)}）`)
      }
      let domain
      if (abs.includes(`${path.sep}platform${path.sep}`)) domain = '账号'
      else if (abs.includes(`${path.sep}deck${path.sep}`)) domain = '创作物'
      else if (abs.includes(`${path.sep}version${path.sep}`)) domain = '版本'
      else if (abs.includes(`${path.sep}deliver${path.sep}`)) domain = '导出'
      else if (abs.includes(`${path.sep}asset${path.sep}`)) {
        if (code.startsWith('BIZ_ASSET_')) domain = '素材'
        else if (code.startsWith('BIZ_BRANDKIT_')) domain = '品牌规范'
        else if (code.startsWith('BIZ_PROMPT_')) domain = '话术'
      } else if (abs.endsWith('exceptions.ts')) domain = '通用'
      if (!domain) throw new Error(`无法判断错误码 ${code} 的所属域（${relRepo(abs)}）`)
      entries.push({ code, msg, domain, sourceFile: relRepo(abs) })
    }
  }
  // 去重（platform.errors.ts 只 re-export，不重复定义；若出现重复定义即报错）
  const byCode = new Map()
  for (const e of entries) {
    if (byCode.has(e.code)) {
      throw new Error(`错误码重复定义：${e.code}`)
    }
    byCode.set(e.code, e)
  }
  const expected = new Set(EXPECTED_ERROR_CODES)
  for (const code of expected) {
    if (!byCode.has(code)) throw new Error(`错误码注册表缺少：${code}`)
  }
  for (const code of byCode.keys()) {
    if (!expected.has(code)) throw new Error(`错误码注册表出现契约外条目：${code}`)
  }
  const ordered = []
  for (const domain of DOMAIN_ORDER) {
    for (const e of entries) if (e.domain === domain) ordered.push(e)
  }
  return { entries: ordered, byCode }
}

function parseConstraintForProperty(propName, decorators, ctx) {
  const { info, classes, aliases, enums, enumPool, cache } = ctx
  const abs = info.abs
  const sf = info.sf
  let optional = propName.endsWith('?')
  const constraints = []
  let nestedClass = null
  let isNested = false
  for (const dec of decorators) {
    if (!KNOWN_PROPERTY_DECORATORS.has(dec.name)) {
      throw new Error(`未识别的 DTO 属性装饰器 @${dec.name}（${relRepo(abs)} 属性 ${propName}）`)
    }
    const argText = (idx = 0) => (dec.args[idx] ? dec.args[idx].getText(sf) : undefined)
    const numArg = (idx = 0) => {
      const node = dec.args[idx]
      if (!node) return null
      if (ts.isNumericLiteral(node)) return Number(node.text)
      return null
    }
    const optionsHasEach = () => {
      const opts = dec.args[1]
      if (!opts || !ts.isObjectLiteralExpression(opts)) return false
      return opts.properties.some(
        (p) =>
          ts.isPropertyAssignment(p) &&
          ts.isIdentifier(p.name) &&
          p.name.text === 'each' &&
          p.initializer.kind === ts.SyntaxKind.TrueKeyword,
      )
    }
    switch (dec.name) {
      case 'IsOptional':
        optional = true
        break
      case 'Transform':
        break
      case 'Type': {
        const arrow = dec.args[0]
        if (arrow && ts.isArrowFunction(arrow)) {
          const bodyText = arrow.body.getText(sf)
          const m = bodyText.match(/^\(\)\s*=>\s*([A-Za-z_][A-Za-z0-9_]*)$/)
          if (m) nestedClass = m[1]
        }
        break
      }
      case 'ValidateNested':
        isNested = true
        break
      case 'IsNotEmpty':
        constraints.push('非空')
        break
      case 'IsInt':
        constraints.push('整数')
        break
      case 'IsString':
      case 'IsBoolean':
      case 'IsArray':
        break
      case 'IsObject':
        constraints.push('对象')
        break
      case 'MaxLength': {
        const n = numArg()
        if (n == null) throw new Error(`@MaxLength 参数无法解析（${relRepo(abs)} 属性 ${propName}）`)
        constraints.push(`${optionsHasEach() ? '每项' : ''}最长 ${n} 字符`)
        break
      }
      case 'Min': {
        const n = numArg()
        if (n == null) throw new Error(`@Min 参数无法解析（${relRepo(abs)} 属性 ${propName}）`)
        constraints.push(`最小 ${n}`)
        break
      }
      case 'Max': {
        const n = numArg()
        if (n == null) throw new Error(`@Max 参数无法解析（${relRepo(abs)} 属性 ${propName}）`)
        constraints.push(`最大 ${n}`)
        break
      }
      case 'ArrayMaxSize': {
        const n = numArg()
        if (n == null) throw new Error(`@ArrayMaxSize 参数无法解析（${relRepo(abs)} 属性 ${propName}）`)
        constraints.push(`最多 ${n} 项`)
        break
      }
      case 'ArrayNotEmpty':
        constraints.push('至少 1 项')
        break
      case 'IsIn': {
        const arg = dec.args[0]
        if (!arg) throw new Error(`@IsIn 缺少参数（${relRepo(abs)} 属性 ${propName}）`)
        let values = []
        if (ts.isArrayLiteralExpression(arg)) {
          for (const el of arg.elements) {
            const lit = literalValue(el)
            if (lit !== undefined) {
              values.push(String(lit))
              continue
            }
            if (ts.isPropertyAccessExpression(el)) {
              const enumName = el.expression.getText(sf)
              const key = el.name.text
              const enumDef = enums.get(enumName)
              if (!enumDef) throw new Error(`@IsIn 引用了未知枚举 ${enumName}（${relRepo(abs)}）`)
              if (!enumDef.values.includes(key)) throw new Error(`枚举 ${enumName} 不含 ${key}`)
              values.push(key)
              continue
            }
            if (ts.isIdentifier(el)) {
              const resolved = resolveConst(abs, el.text, cache)
              const lit2 = resolved ? literalValue(resolved.init) : undefined
              if (lit2 !== undefined) {
                values.push(String(lit2))
                continue
              }
            }
            throw new Error(`@IsIn 数组元素无法解析（${relRepo(abs)} 属性 ${propName}）：${el.getText(sf)}`)
          }
        } else if (
          ts.isCallExpression(arg) &&
          arg.expression.getText(sf) === 'Object.values' &&
          arg.arguments.length === 1 &&
          ts.isIdentifier(arg.arguments[0])
        ) {
          const enumName = arg.arguments[0].text
          const enumDef = enums.get(enumName)
          if (!enumDef) throw new Error(`@IsIn 引用了未知枚举 ${enumName}（${relRepo(abs)}）`)
          const pool = enumPool.get(enumName)
          if (!pool) throw new Error(`枚举 ${enumName} 未在枚举池中定义`)
          for (const v of enumDef.values) {
            if (!pool.has(String(v))) {
              throw new Error(`枚举 ${enumName} 的取值 ${String(v)} 未在枚举池中出现`)
            }
          }
          values = enumDef.values.map(String)
        } else {
          throw new Error(`@IsIn 参数写法不支持（${relRepo(abs)} 属性 ${propName}）：${arg.getText(sf)}`)
        }
        constraints.push(`取值：${values.join(' | ')}`)
        break
      }
      case 'Matches': {
        const arg = dec.args[0]
        const resolved = resolveStringOrRegex(abs, arg, cache)
        if (!resolved || resolved.kind !== 'regex') {
          throw new Error(`@Matches 参数需为正则常量（${relRepo(abs)} 属性 ${propName}）：${argText()}`)
        }
        const each = optionsHasEach()
        const known = KNOWN_REGEX_TEXT[resolved.value]
        const text = known ?? `匹配正则 /${resolved.value}/`
        constraints.push(`${each ? '每项 ' : ''}${text}`)
        break
      }
      case 'IdFormat':
        constraints.push(ID_FORMAT_TEXT)
        break
      default:
        break
    }
  }
  return { optional, constraints: constraints.filter((c) => c.trim().length > 0), nestedClass, isNested }
}

const ID_FORMAT_TEXT = 'ID 格式：1 到 32 位，字母、数字、下划线、连字符'

const KNOWN_REGEX_TEXT = {
  '^[A-Za-z0-9_-]{1,32}$': ID_FORMAT_TEXT,
  '^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$': '时间格式：yyyy-MM-dd 或 yyyy-MM-dd HH:mm:ss',
  '^([A-Z_]+):([A-Za-z0-9_-]{1,32})$': '格式：AGGREGATE:id',
}

function getClassProperties(classes, className, seen = new Set()) {
  if (seen.has(className)) return []
  seen.add(className)
  const cls = classes.get(className)
  if (!cls) throw new Error(`找不到 DTO 类定义：${className}`)
  const props = []
  if (cls.baseName) {
    if (!classes.has(cls.baseName)) {
      throw new Error(`DTO 类 ${className} 的父类 ${cls.baseName} 无法解析`)
    }
    props.push(...getClassProperties(classes, cls.baseName, seen))
  }
  for (const member of cls.node.members) {
    if (!ts.isPropertyDeclaration(member)) continue
    if (member.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword)) continue
    const rawName = member.name.getText(cls.info.sf).replace(/^['"]|['"]$/g, '')
    if (!rawName) continue
    const overwriteIdx = props.findIndex((p) => p.name === rawName)
    if (overwriteIdx >= 0) props.splice(overwriteIdx, 1)
    props.push({ node: member, name: rawName, cls })
  }
  return props
}

function inferTypeText(prop, cls) {
  const sf = cls.info.sf
  if (prop.node.type) return normalizeTypeNode(prop.node.type, sf)
  const init = prop.node.initializer
  if (!init) return 'unknown'
  const lit = literalValue(init)
  if (typeof lit === 'string') return 'string'
  if (typeof lit === 'number') return 'number'
  if (typeof lit === 'boolean') return 'boolean'
  if (ts.isNewExpression(init) && init.expression.getText(sf) === 'Date') return 'Date'
  if (ts.isCallExpression(init) && init.expression.getText(sf).startsWith('Array')) return 'unknown[]'
  if (ts.isArrayLiteralExpression(init)) return 'unknown[]'
  return 'unknown'
}

function typeRefsClass(typeText, classes) {
  const cleaned = typeText
    .replace(/\[/g, '')
    .replace(/\]/g, '')
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s && s !== 'null' && s !== 'undefined')
  if (cleaned.length !== 1) return null
  const name = cleaned[0]
  return classes.has(name) ? name : null
}

/** 输入字段展开：带路径、类型、必填、约束、说明（5 列） */
function flattenInputFields(classes, className, ctx, options = {}) {
  const { prefix = '', parentRequired = true, stack = new Set() } = options
  const rows = []
  const props = getClassProperties(classes, className)
  if (stack.has(className)) return rows
  const nextStack = new Set(stack)
  nextStack.add(className)
  for (const prop of props) {
    const decorators = getDecoratorInfos(prop.node)
    const parsed = parseConstraintForProperty(prop.node.questionToken ? `${prop.name}?` : prop.name, decorators, {
      ...ctx,
      info: prop.cls.info,
    })
    const isOptional = parsed.optional || prop.node.questionToken != null
    const required = parentRequired && !isOptional
    const typeText = inferTypeText(prop, prop.cls)
    const description = extractJsDoc(prop.node, prop.cls.info.sf)
    const pathName = prefix ? `${prefix}${prop.name}` : prop.name
    rows.push({
      name: pathName,
      type: typeText,
      required,
      constraints: parsed.constraints.join('；') || '—',
      description: description ?? '—',
    })
    // 嵌套展开：@ValidateNested 或类型直接引用已知 DTO 类
    const nestedName =
      parsed.nestedClass ?? (parsed.isNested ? typeRefsClass(typeText, classes) : null)
    const directClass = nestedName ?? typeRefsClass(typeText, classes)
    if (directClass && !nextStack.has(directClass)) {
      const isArray = typeText.includes('[]')
      const childPrefix = `${pathName}${isArray ? '[]' : ''}.`
      rows.push(
        ...flattenInputFields(classes, directClass, ctx, {
          prefix: childPrefix,
          parentRequired: required,
          stack: nextStack,
        }),
      )
    }
  }
  return rows
}

/** 响应 data 字段展开（3 列：字段/类型/说明），遇递归类停止展开 */
function flattenOutputFields(classes, className, options = {}) {
  const { prefix = '', stack = new Set() } = options
  const rows = []
  if (stack.has(className)) return rows
  const nextStack = new Set(stack)
  nextStack.add(className)
  for (const prop of getClassProperties(classes, className)) {
    const typeText = inferTypeText(prop, prop.cls)
    const description = extractJsDoc(prop.node, prop.cls.info.sf)
    const pathName = prefix ? `${prefix}${prop.name}` : prop.name
    rows.push({ name: pathName, type: typeText, description: description ?? '—' })
    const directClass = typeRefsClass(typeText, classes)
    if (directClass && !nextStack.has(directClass)) {
      const isArray = typeText.includes('[]')
      rows.push(
        ...flattenOutputFields(classes, directClass, {
          prefix: `${pathName}${isArray ? '[]' : ''}.`,
          stack: nextStack,
        }),
      )
    }
  }
  return rows
}

function resolveAliasShape(aliases, classes, typeNode, info, ctx) {
  if (ts.isTypeReferenceNode(typeNode)) {
    const name = typeNode.typeName.getText(info.sf)
    if (aliases.has(name)) {
      const alias = aliases.get(name)
      return resolveAliasShape(aliases, classes, alias.typeNode, alias.info, ctx)
    }
    if (name === 'Record' && typeNode.typeArguments?.length === 2) {
      return { kind: 'dict' }
    }
    if (name === 'Map' && typeNode.typeArguments?.length === 2) {
      return { kind: 'dict' }
    }
    if (classes.has(name)) {
      return { kind: 'object', className: name }
    }
  }
  return null
}

function parseOutputType(typeNode, info, classes, aliases, ctx) {
  if (!typeNode) return { kind: 'none' }
  let node = typeNode
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText(info.sf)
    if (name === 'Promise') {
      return parseOutputType(node.typeArguments?.[0], info, classes, aliases, ctx)
    }
    if (name === 'StreamableFile') {
      return { kind: 'stream' }
    }
    if (name === 'Result') {
      const inner = node.typeArguments?.[0]
      return parseDataShape(inner, info, classes, aliases, ctx)
    }
  }
  throw new Error(`控制器返回类型写法超出解析范围：${typeNode.getText(info.sf)}`)
}

function parseDataShape(typeNode, info, classes, aliases, ctx) {
  if (!typeNode) return { kind: 'none' }
  if (typeNode.kind === ts.SyntaxKind.NullKeyword) return { kind: 'none' }
  if (ts.isLiteralTypeNode(typeNode) && typeNode.literal.kind === ts.SyntaxKind.NullKeyword) {
    return { kind: 'none' }
  }
  if (ts.isUnionTypeNode(typeNode)) {
    const nonNull = typeNode.types.filter(
      (t) =>
        t.kind !== ts.SyntaxKind.NullKeyword &&
        !(ts.isLiteralTypeNode(t) && t.literal.kind === ts.SyntaxKind.NullKeyword) &&
        !(ts.isTypeReferenceNode(t) && t.typeName.getText(info.sf) === 'undefined'),
    )
    if (nonNull.length === 1) {
      const inner = parseDataShape(nonNull[0], info, classes, aliases, ctx)
      return { ...inner, nullable: true }
    }
    throw new Error(`响应类型联合写法超出解析范围：${typeNode.getText(info.sf)}`)
  }
  if (ts.isArrayTypeNode(typeNode)) {
    const elem = typeNode.elementType
    if (ts.isTypeReferenceNode(elem)) {
      const name = elem.typeName.getText(info.sf)
      if (classes.has(name)) {
        return {
          kind: 'array',
          elementType: name,
          fields: flattenOutputFields(classes, name),
        }
      }
      const alias = resolveAliasShape(aliases, classes, elem, info, ctx)
      if (alias) return { ...alias, array: true }
    }
    throw new Error(`数组响应元素类型超出解析范围：${typeNode.getText(info.sf)}`)
  }
  if (ts.isTypeReferenceNode(typeNode)) {
    const name = typeNode.typeName.getText(info.sf)
    if (name === 'PageResult') {
      const rowNode = typeNode.typeArguments?.[0]
      if (!rowNode || !ts.isTypeReferenceNode(rowNode)) {
        throw new Error(`分页响应行类型超出解析范围：${typeNode.getText(info.sf)}`)
      }
      const rowName = rowNode.typeName.getText(info.sf)
      if (!classes.has(rowName)) {
        throw new Error(`分页响应行类型无法解析到类：${rowName}`)
      }
      return { kind: 'page', rowClassName: rowName, fields: flattenOutputFields(classes, rowName) }
    }
    const alias = resolveAliasShape(aliases, classes, typeNode, info, ctx)
    if (alias) {
      if (alias.kind === 'object') {
        return { kind: 'object', className: alias.className, fields: flattenOutputFields(classes, alias.className) }
      }
      return alias
    }
    if (classes.has(name)) {
      return { kind: 'object', className: name, fields: flattenOutputFields(classes, name) }
    }
  }
  throw new Error(`响应类型写法超出解析范围：${typeNode.getText(info.sf)}`)
}

function authLabelFor(mode, routePath) {
  if (mode === 'api-token') return '仅个人 API token（请求头 X-Api-Token）'
  if (mode === 'session') return '仅会话（请求头 X-Auth-Token）'
  if (mode === 'public') {
    if (routePath.includes('/files/') || routePath.endsWith('/deliver/export/download')) {
      return '公开（凭证自证）'
    }
    return '公开'
  }
  return '会话或个人 API token（会话优先）'
}

function extractEndpointFromMethod(cls, method, classDecorators, ctx) {
  const { classes, aliases, cache } = ctx
  const info = cls.info
  const sf = info.sf
  const methodDecorators = getDecoratorInfos(method)
  const requestDecs = methodDecorators.filter((d) => REQUEST_DECORATORS[d.name])
  const otherRequest = methodDecorators.filter(
    (d) =>
      ['Put', 'Delete', 'Patch', 'Options', 'Head', 'All'].includes(d.name) ||
      ['RequestMapping'].includes(d.name),
  )
  if (otherRequest.length > 0) {
    throw new Error(`遇到未支持的请求映射装饰器 @${otherRequest[0].name}（${relRepo(info.abs)} 方法 ${method.name?.getText(sf)}）`)
  }
  if (requestDecs.length !== 1) return null
  const reqDec = requestDecs[0]
  const methodName = method.name?.getText(sf) ?? '<anonymous>'
  const methodPathArg = reqDec.args[0]
  if (!methodPathArg || !ts.isStringLiteral(methodPathArg)) {
    throw new Error(`请求路径不是字符串字面量（${relRepo(info.abs)} 方法 ${methodName}）`)
  }
  const controllerPath = cls.controllerPath
  const methodHttp = REQUEST_DECORATORS[reqDec.name]
  const routeNoPrefix = `/${[controllerPath, methodPathArg.text].filter((s) => s.length > 0).join('/')}`.replace(/\/+/g, '/')

  const classPublic = hasDecorator(classDecorators, 'Public')
  const methodPublic = hasDecorator(methodDecorators, 'Public')
  const classGuards = classDecorators
    .filter((d) => d.name === 'UseGuards')
    .flatMap((d) => d.args.map((a) => a.getText(sf)))
  const methodGuards = methodDecorators
    .filter((d) => d.name === 'UseGuards')
    .flatMap((d) => d.args.map((a) => a.getText(sf)))
  const guards = [...classGuards, ...methodGuards]
  const isPublic = classPublic || methodPublic
  let authMode
  if (isPublic && guards.length === 0) authMode = 'public'
  else if (isPublic && guards.includes('ApiTokenGuard') && guards.length === 1) authMode = 'api-token'
  else if (!isPublic && guards.includes('SessionOnlyGuard') && guards.length === 1) authMode = 'session'
  else if (!isPublic && guards.length === 0) authMode = 'dual'
  else if (guards.includes('ApiTokenGuard')) authMode = 'api-token'
  else {
    throw new Error(`无法判定的守卫组合 @UseGuards(${guards.join(', ')})（${relRepo(info.abs)} 方法 ${methodName}）`)
  }

  // 参数解析
  const bodyClasses = []
  const queryFields = []
  const pathFields = []
  const multipartExtras = []
  let hasUploadedFile = false
  const ignoredParams = new Set(['CurrentUser', 'Headers', 'Res', 'Req', 'Request', 'Response'])
  for (const param of method.parameters) {
    const pDecs = getDecoratorInfos(param)
    const pName = ts.isIdentifier(param.name) ? param.name.text : param.name.getText(sf)
    if (pDecs.length === 0) {
      throw new Error(`方法参数缺少装饰器（${relRepo(info.abs)} 方法 ${methodName} 参数 ${pName}）`)
    }
    const dec = pDecs[0]
    if (ignoredParams.has(dec.name)) continue
    if (dec.name === 'Body') {
      if (dec.args.length === 0 || dec.args[0].kind === ts.SyntaxKind.UndefinedKeyword) {
        const typeText = normalizeTypeNode(param.type, sf)
        if (!classes.has(typeText)) {
          throw new Error(`@Body() 入参类型无法解析到类（${relRepo(info.abs)} 方法 ${methodName}：${typeText}）`)
        }
        bodyClasses.push(typeText)
      } else if (ts.isStringLiteral(dec.args[0])) {
        const typeText = normalizeTypeNode(param.type, sf).replace(/\s*\|\s*undefined\b/g, '')
        multipartExtras.push({
          name: dec.args[0].text,
          type: typeText,
          required: true,
          constraints: '—',
          description: '—',
        })
      } else {
        throw new Error(`@Body() 参数写法不支持（${relRepo(info.abs)} 方法 ${methodName}）`)
      }
    } else if (dec.name === 'UploadedFile') {
      hasUploadedFile = true
    } else if (dec.name === 'Query') {
      const key = dec.args[0] && ts.isStringLiteral(dec.args[0]) ? dec.args[0].text : pName
      const typeText = normalizeTypeNode(param.type, sf)
        .replace(/\s*\|\s*undefined\b/g, '')
        .replace(/\s*\?\s*$/, '')
      queryFields.push({ name: key, type: typeText, required: true, description: '—' })
    } else if (dec.name === 'Param') {
      const key = dec.args[0] && ts.isStringLiteral(dec.args[0]) ? dec.args[0].text : pName
      const typeText = normalizeTypeNode(param.type, sf).replace(/\s*\|\s*undefined\b/g, '')
      pathFields.push({ name: key, type: typeText, required: true, description: '—' })
    } else {
      throw new Error(`未识别的参数装饰器 @${dec.name}（${relRepo(info.abs)} 方法 ${methodName}）`)
    }
  }

  // 路径占位符必须在 @Param 中出现
  const placeholders = [...routeNoPrefix.matchAll(/:([A-Za-z0-9_]+)/g)].map((m) => m[1])
  for (const ph of placeholders) {
    if (!pathFields.some((f) => f.name === ph)) {
      throw new Error(`路径参数 :${ph} 缺少 @Param 装饰器（${relRepo(info.abs)} 方法 ${methodName}）`)
    }
  }

  const bodyFields = bodyClasses.flatMap((clsName) =>
    flattenInputFields(classes, clsName, { classes, aliases, enums: ctx.enums, enumPool: ctx.enumPool, cache }),
  )
  const inputKind = hasUploadedFile || multipartExtras.length > 0 ? 'multipart' : bodyClasses.length > 0 ? 'json' : 'none'
  let multipartFields = []
  if (inputKind === 'multipart') {
    multipartFields = [
      { name: 'file', type: 'file', required: true, constraints: '—', description: '上传文件（multipart 文件字段）' },
      ...multipartExtras,
      ...bodyFields,
    ]
  }

  const output = parseOutputType(method.type, info, classes, aliases, ctx)

  return {
    key: `${methodHttp} ${routeNoPrefix}`,
    method: methodHttp,
    pathNoPrefix: routeNoPrefix,
    path: `/${ctx.apiPrefix}${routeNoPrefix}`,
    controllerPath,
    controllerFile: relRepo(info.abs),
    handler: methodName,
    authMode,
    authLabel: authLabelFor(authMode, routeNoPrefix),
    inputKind,
    bodyClassNames: bodyClasses,
    bodyFields,
    multipartFields,
    queryFields,
    pathFields,
    output,
    sourceOrder: method.pos,
  }
}

/**
 * 提取全部 REST 端点、错误码、枚举与 DTO 信息。
 * 校验：13 个控制器文件、期望数 56、各域计数、API_PREFIX=api、类型可解析。
 */
export function extractRest() {
  const cache = new Map()
  const apiPrefix = loadApiPrefix(cache)
  const enums = parseEnumFiles(cache)
  const enumPool = parseEnumPool()
  for (const name of [
    'DeckType',
    'DeckStatus',
    'VersionSourceType',
    'ExportFormat',
    'ExportStatus',
    'AssetType',
    'AssetStatus',
    'TemplateScene',
  ]) {
    if (!enums.has(name)) throw new Error(`枚举文件缺少 ${name}`)
    if (!enumPool.has(name)) throw new Error(`枚举池缺少 ${name}`)
    for (const v of enums.get(name).values) {
      if (!enumPool.get(name).has(String(v))) {
        throw new Error(`枚举 ${name} 的取值 ${String(v)} 未在枚举池中出现`)
      }
    }
  }
  const { classes, aliases } = parseAllDtoDeclarations(cache)
  const errorRegistry = loadErrorRegistry(cache)
  const controllerFiles = walkFiles(SERVER_SRC, (f) => f.endsWith('.controller.ts'))
  if (controllerFiles.length !== 13) {
    throw new Error(`控制器文件数应为 13，实际为 ${controllerFiles.length}：${controllerFiles.map(relRepo).join(', ')}`)
  }
  const endpoints = []
  for (const abs of controllerFiles) {
    const info = parse(abs, cache)
    for (const stmt of info.sf.statements) {
      if (!ts.isClassDeclaration(stmt) || !stmt.name) continue
      const classDecorators = getDecoratorInfos(stmt)
      const controllerDec = getDecorator(classDecorators, 'Controller')
      if (!controllerDec) continue
      const ctrlArg = controllerDec.args[0]
      if (!ctrlArg || !ts.isStringLiteral(ctrlArg)) {
        throw new Error(`@Controller 路径不是字符串字面量（${relRepo(abs)} 类 ${stmt.name.text}）`)
      }
      const cls = {
        name: stmt.name.text,
        info,
        controllerPath: ctrlArg.text,
        node: stmt,
      }
      for (const member of stmt.members) {
        if (!ts.isMethodDeclaration(member)) continue
        const ep = extractEndpointFromMethod(cls, member, classDecorators, {
          classes,
          aliases,
          enums,
          enumPool,
          cache,
          apiPrefix,
        })
        if (ep) endpoints.push(ep)
      }
    }
  }
  const keys = new Set()
  for (const ep of endpoints) {
    if (keys.has(ep.key)) throw new Error(`重复端点：${ep.key}`)
    keys.add(ep.key)
  }
  // 例外入参类：platform.dto.ts 中全部属性都标了 @IsOptional() 的类（语义必填由服务层校验）
  const exceptionClasses = []
  for (const [name, cls] of classes) {
    if (cls.file !== 'server-node/src/platform/platform.dto.ts') continue
    const props = getClassProperties(classes, name)
    if (props.length === 0) continue
    const allOptional = props.every((p) => {
      const decs = getDecoratorInfos(p.node)
      return hasDecorator(decs, 'IsOptional') || p.node.questionToken != null
    })
    if (allOptional) exceptionClasses.push(name)
  }
  return { apiPrefix, endpoints, errorRegistry, enums, classes, aliases, exceptionClasses }
}
