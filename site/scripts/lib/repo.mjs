/**
 * 仓库路径与文件读写小工具（只读访问相邻目录的事实源）。
 * 所有脚本以仓库根为基准定位，不依赖当前工作目录。
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const libDir = path.dirname(fileURLToPath(import.meta.url))

/** 仓库根（site/scripts/lib → 上三级） */
export const REPO_ROOT = path.resolve(libDir, '..', '..', '..')
export const SITE_ROOT = path.join(REPO_ROOT, 'site')

export const PATHS = {
  serverNode: path.join(REPO_ROOT, 'server-node'),
  mcpServer: path.join(REPO_ROOT, 'mcp-server'),
  brand: path.join(REPO_ROOT, 'assets', 'brand'),
  workspace: path.join(REPO_ROOT, 'profiles', 'deck-loop', 'workspace'),
  marketplace: path.join(REPO_ROOT, 'marketplace.json'),
  siteSrc: SITE_ROOT,
  apiSrc: path.join(SITE_ROOT, 'api-src'),
  apiOut: path.join(SITE_ROOT, 'api'),
  cacheDir: path.join(SITE_ROOT, '.vitepress', 'cache'),
  mcpToolsCache: path.join(SITE_ROOT, '.vitepress', 'cache', 'mcp-tools.json'),
  publicBrand: path.join(SITE_ROOT, 'public', 'brand'),
  dist: path.join(SITE_ROOT, '.vitepress', 'dist'),
}

export function relRepo(absPath) {
  return path.relative(REPO_ROOT, absPath).split(path.sep).join('/')
}

export function readText(absPath) {
  return readFileSync(absPath, 'utf8')
}

export function readJson(absPath) {
  return JSON.parse(readFileSync(absPath, 'utf8'))
}

export function mustExist(absPath, hint) {
  if (!existsSync(absPath)) {
    throw new Error(`缺少文件：${relRepo(absPath)}${hint ? `（${hint}）` : ''}`)
  }
  return absPath
}
