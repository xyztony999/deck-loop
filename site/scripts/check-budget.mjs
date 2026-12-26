/**
 * 首页首屏体积预算（prd-official-site.md NFR-8）。
 *
 * 读取构建产物 site/.vitepress/dist/index.html，统计首屏引用的脚本与样式文件
 * （gzip 压缩后），脚本不超过 100KB、脚本与样式合计不超过 150KB；搜索索引不计入。
 * 需先执行 pnpm build。
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { PATHS, relRepo } from './lib/repo.mjs'

const SCRIPT_LIMIT = 100 * 1024
const TOTAL_LIMIT = 150 * 1024

const indexHtml = path.join(PATHS.dist, 'index.html')

function gzipSize(buffer) {
  return gzipSync(buffer, { level: 9 }).length
}

function fmt(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`
}

function parseAttrs(tag) {
  const attrs = {}
  for (const m of tag.matchAll(/([A-Za-z-]+)\s*=\s*"([^"]*)"/g)) {
    attrs[m[1].toLowerCase()] = m[2]
  }
  return attrs
}

function main() {
  if (!existsSync(indexHtml)) {
    throw new Error(`缺少构建产物：${relRepo(indexHtml)}（先执行 pnpm build）`)
  }
  const html = readFileSync(indexHtml, 'utf8')
  const entries = []
  const external = []
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const attrs = parseAttrs(tag)
    const rel = (attrs.rel ?? '').toLowerCase()
    if (!rel.split(/\s+/).includes('stylesheet') && !rel.split(/\s+/).includes('modulepreload')) continue
    const href = attrs.href ?? ''
    if (/^https?:\/\//i.test(href) || href.startsWith('//')) {
      external.push(href)
      continue
    }
    if (href.includes('localSearchIndex')) continue
    entries.push({ kind: rel.includes('stylesheet') ? 'style' : 'script', href })
  }
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = parseAttrs(m[1])
    if (attrs.src) {
      const src = attrs.src
      if (/^https?:\/\//i.test(src) || src.startsWith('//')) {
        external.push(src)
        continue
      }
      if (src.includes('localSearchIndex')) continue
      entries.push({ kind: 'script', href: src })
    } else if (m[2].trim().length > 0) {
      const bytes = gzipSize(Buffer.from(m[2], 'utf8'))
      entries.push({ kind: 'script', href: '(index.html 内联脚本)', bytes })
    }
  }
  if (external.length > 0) {
    throw new Error(`首页引用了外部脚本或样式：${external.join(', ')}`)
  }
  if (entries.length === 0) {
    throw new Error('首页未解析到任何脚本或样式引用，构建产物可能异常')
  }
  let scriptBytes = 0
  let styleBytes = 0
  const lines = []
  for (const entry of entries) {
    let bytes = entry.bytes
    if (bytes === undefined) {
      const clean = entry.href.split(/[?#]/)[0]
      const abs = path.join(PATHS.dist, clean.replace(/^\/+/, ''))
      if (!existsSync(abs)) {
        throw new Error(`首页引用的资源不存在：${entry.href}`)
      }
      bytes = gzipSize(readFileSync(abs))
    }
    if (entry.kind === 'style') styleBytes += bytes
    else scriptBytes += bytes
    lines.push(`  - [${entry.kind}] ${entry.href}：${fmt(bytes)}（gzip）`)
  }
  const total = scriptBytes + styleBytes
  console.log('[check-budget] 首页首屏资源（gzip 后）：')
  for (const line of lines) console.log(line)
  console.log(`  脚本合计：${fmt(scriptBytes)} / 上限 ${fmt(SCRIPT_LIMIT)}`)
  console.log(`  脚本与样式合计：${fmt(total)} / 上限 ${fmt(TOTAL_LIMIT)}`)
  if (scriptBytes > SCRIPT_LIMIT) {
    throw new Error(`首页首屏脚本 ${fmt(scriptBytes)} 超过上限 ${fmt(SCRIPT_LIMIT)}`)
  }
  if (total > TOTAL_LIMIT) {
    throw new Error(`首页首屏脚本与样式 ${fmt(total)} 超过上限 ${fmt(TOTAL_LIMIT)}`)
  }
  console.log('[check-budget] 通过')
}

try {
  main()
} catch (error) {
  console.error(`[check-budget] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
