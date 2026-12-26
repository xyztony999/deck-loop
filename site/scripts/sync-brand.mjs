/**
 * 品牌资产同步（theme.md §8）：把 assets/brand/ 的指定文件复制到 site/public/brand/。
 * public/brand/ 不入库（根 .gitignore 覆盖）；每次 dev / build 前由 pnpm 脚本自动执行。
 */
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { PATHS, relRepo } from './lib/repo.mjs'

/** 目标名 → 来源名（theme.md §8 表格；logo 另外可从 public/brand/logo-full.svg 引用） */
const BRAND_FILES = [
  ['favicon.ico', 'favicon.ico'],
  ['favicon.png', 'icon-64.png'],
  ['apple-touch-icon.png', 'icon-180.png'],
  ['og-image.png', 'og-image.png'],
  ['logo-full.svg', 'logo-full.svg'],
  // 源 SVG 的注释里含 `--dl-primary`（XML 注释不允许 `--`），浏览器按 XML 解析会拒绘；
  // 顶栏改用同源 PNG 锁版，不修改 assets/brand 源文件
  ['logo-full.png', 'logo-full-800w.png'],
]

function main() {
  if (!existsSync(PATHS.brand)) {
    console.error(`[sync-brand] 缺少品牌目录：${relRepo(PATHS.brand)}`)
    process.exit(1)
  }
  mkdirSync(PATHS.publicBrand, { recursive: true })
  for (const [target, source] of BRAND_FILES) {
    const from = path.join(PATHS.brand, source)
    if (!existsSync(from)) {
      console.error(`[sync-brand] 缺少品牌源文件：${relRepo(from)}`)
      process.exit(1)
    }
    const to = path.join(PATHS.publicBrand, target)
    copyFileSync(from, to)
    if (statSync(to).size === 0) {
      console.error(`[sync-brand] 复制结果为空：${relRepo(to)}`)
      process.exit(1)
    }
  }
  console.log(`[sync-brand] 已复制 ${BRAND_FILES.length} 个品牌文件到 site/public/brand/`)
}

main()
