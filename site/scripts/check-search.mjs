/**
 * 中文本地搜索验收（interaction/site/search.md §4）。
 *
 * 在 pnpm build 之后运行：脚本自行启动 pnpm preview，用 playwright-core +
 * 系统 Edge / Chrome 打开首页，逐词搜索并断言结果页出现在前 5 条中。
 * 找不到可用浏览器时直接失败并打印原因，不下载浏览器、不伪造通过。
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { PATHS, relRepo } from './lib/repo.mjs'

const CASES = [
  { word: '版本树', expected: ['/guide/versions.html'] },
  { word: '回退', expected: ['/guide/versions.html'] },
  { word: '远程', expected: ['/guide/connect.html'] },
  { word: '授权', expected: ['/guide/connect.html'] },
  { word: '导出', expected: ['/guide/export.html'] },
  { word: '素材', expected: ['/guide/assets.html'] },
  { word: '品牌规范', expected: ['/guide/assets.html'] },
  { word: '安装', expected: ['/guide/start.html'] },
  { word: '自部署', expected: ['/self-host/index.html'] },
  { word: '环境变量', expected: ['/self-host/server.html'] },
  { word: '错误码', expected: ['/api/rest/errors.html'] },
  { word: 'deck_create', expected: ['/api/mcp/deck.html', '/api/mcp/index.html'] },
  { word: 'agent-create', expected: ['/api/rest/version.html'] },
  { word: 'token', expected: ['/api/rest/auth.html', '/guide/connect.html'] },
]

const EXTRA_TWO_CHAR_WORDS = ['版本', '导出', '素材', '授权', '回退']

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : null
      srv.close(() => (port ? resolve(port) : reject(new Error('无法分配本地端口'))))
    })
  })
}

async function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now()
  let lastError = ''
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
      lastError = `HTTP ${res.status}`
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`预览服务器在 ${timeoutMs / 1000} 秒内未就绪（${lastError}）`)
}

function killTree(child) {
  if (!child || child.killed) return
  if (process.platform === 'win32' && child.pid) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    try {
      child.kill('SIGTERM')
    } catch {
      // 忽略
    }
  }
}

/** 依次尝试系统 Edge / Chrome（与 mcp-server 的浏览器探测方式一致） */
async function launchBrowser() {
  const attempts = []
  attempts.push({ label: 'system Edge (channel=msedge)', options: { channel: 'msedge', headless: true } })
  attempts.push({ label: 'system Chrome (channel=chrome)', options: { channel: 'chrome', headless: true } })
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          path.join(process.env.LOCALAPPDATA ?? '', 'Google\\Chrome\\Application\\chrome.exe'),
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
          ]
        : ['/usr/bin/google-chrome', '/usr/bin/microsoft-edge', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  for (const exe of candidates) {
    if (exe && existsSync(exe)) {
      attempts.push({ label: `executable ${exe}`, options: { executablePath: exe, headless: true } })
    }
  }
  const failures = []
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch(attempt.options)
      return { browser, label: attempt.label }
    } catch (error) {
      failures.push(`${attempt.label}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`)
    }
  }
  throw new Error(
    `未找到可用的系统 Edge 或 Chrome（playwright-core 不下载浏览器）。尝试过：\n  - ${failures.join('\n  - ')}`,
  )
}

async function openSearch(page) {
  // 等待客户端水合完成（搜索按钮已渲染、快捷键监听已挂载）后再按 /
  await page.locator('.DocSearch-Button').waitFor({ state: 'visible', timeout: 10000 })
  await page.waitForTimeout(150)
  await page.keyboard.press('/')
  try {
    await page.locator('.VPLocalSearchBox').waitFor({ state: 'visible', timeout: 5000 })
  } catch (error) {
    // 偶发首帧未挂载监听：重试一次按键，仍失败则抛出原错误
    await page.keyboard.press('/')
    await page.locator('.VPLocalSearchBox').waitFor({ state: 'visible', timeout: 5000 })
  }
  const input = page.locator('.VPLocalSearchBox input.search-input')
  await input.waitFor({ state: 'visible', timeout: 5000 })
  return input
}

async function readResults(page, { waitForResults = true } = {}) {
  if (waitForResults) {
    await page.waitForFunction(
      () => {
        const results = document.querySelectorAll('.VPLocalSearchBox .results .result')
        const noResults = document.querySelector('.VPLocalSearchBox .no-results')
        return results.length > 0 || noResults !== null
      },
      undefined,
      { timeout: 15000 },
    )
  }
  await page.waitForTimeout(100)
  return page.evaluate(() => {
    const modal = document.querySelector('.VPLocalSearchBox')
    if (!modal) return { results: [], noResults: '', hasModal: false }
    const items = [],
      nodes = modal.querySelectorAll('.results .result')
    for (const a of nodes) {
      items.push({
        href: a.getAttribute('href') ?? '',
        title: (a.querySelector('.title.main .text')?.textContent ?? '').trim(),
        titles: Array.from(a.querySelectorAll('.titles .title .text')).map((el) => (el.textContent ?? '').trim()),
        hasVisibleTitle: !!a.querySelector('.title.main') && a.querySelector('.title.main').getBoundingClientRect().height > 0,
      })
    }
    const noResults = (modal.querySelector('.no-results')?.textContent ?? '').trim()
    return { results: items, noResults, hasModal: true }
  })
}

async function fillAndSearch(page, word) {
  const input = await openSearch(page)
  await input.fill(word)
  return readResults(page)
}

async function closeSearch(page) {
  await page.keyboard.press('Escape')
  await page
    .locator('.VPLocalSearchBox')
    .waitFor({ state: 'detached', timeout: 5000 })
    .catch(async () => {
      await page.locator('.VPLocalSearchBox').waitFor({ state: 'hidden', timeout: 3000 })
    })
}

function pathnameOf(href) {
  try {
    const pathname = new URL(href, 'http://localhost').pathname
    // 目录首页的结果链接为 /self-host/，与期望路径 /self-host/index.html 等价
    return pathname.endsWith('/') ? `${pathname}index.html` : pathname
  } catch {
    return href
  }
}

async function main() {
  const indexHtml = path.join(PATHS.dist, 'index.html')
  if (!existsSync(indexHtml)) {
    throw new Error(`缺少构建产物：${relRepo(indexHtml)}（先执行 pnpm build）`)
  }
  const { browser, label } = await launchBrowser()
  console.log(`[check-search] 使用浏览器：${label}`)
  const port = await getFreePort()
  const baseUrl = `http://127.0.0.1:${port}`
  const preview = spawn(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    ['exec', 'vitepress', 'preview', '--port', String(port), '--host', '127.0.0.1'],
    {
      cwd: PATHS.siteSrc,
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  let previewLog = ''
  preview.stdout?.on('data', (chunk) => {
    previewLog += String(chunk)
  })
  preview.stderr?.on('data', (chunk) => {
    previewLog += String(chunk)
  })

  const failures = []
  const check = (condition, message) => {
    if (!condition) failures.push(message)
  }

  try {
    await waitForServer(`${baseUrl}/`, 30000)
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })

    for (const testCase of CASES) {
      await page.goto(`${baseUrl}/`, { waitUntil: 'load' })
      const { results, noResults } = await fillAndSearch(page, testCase.word)
      const top5 = results.slice(0, 5)
      const paths = top5.map((r) => pathnameOf(r.href))
      const matched = testCase.expected.some((p) => paths.includes(p))
      if (!matched) {
        failures.push(
          `搜索「${testCase.word}」：期望前 5 条含 ${testCase.expected.join(' 或 ')}，实际前 5 条为 ${JSON.stringify(paths)}${noResults ? `，无结果提示：${noResults}` : ''}`,
        )
      }
      if (results.length === 0) {
        failures.push(`搜索「${testCase.word}」：结果为空`)
      }
      for (const item of top5) {
        if (!item.title || !item.hasVisibleTitle) {
          failures.push(`搜索「${testCase.word}」：结果项缺少可见的小节标题（${JSON.stringify(item)}）`)
        }
        if (!item.href.startsWith('/')) {
          failures.push(`搜索「${testCase.word}」：结果项链接不是站内路径（${item.href}）`)
        }
      }
      console.log(
        `[check-search] 「${testCase.word}」→ 前 5 条：${paths.join('、')}${matched ? '（通过）' : '（失败）'}`,
      )
      await closeSearch(page)
    }

    // 额外两字词至少各命中 1 条
    for (const word of EXTRA_TWO_CHAR_WORDS) {
      await page.goto(`${baseUrl}/`, { waitUntil: 'load' })
      const { results } = await fillAndSearch(page, word)
      if (results.length < 1) failures.push(`中文两字词「${word}」没有命中任何结果`)
      else console.log(`[check-search] 两字词「${word}」命中 ${results.length} 条`)
      await closeSearch(page)
    }

    // zzzz 显示「没有结果」
    await page.goto(`${baseUrl}/`, { waitUntil: 'load' })
    {
      const { results, noResults } = await fillAndSearch(page, 'zzzz')
      if (results.length !== 0 || !noResults.includes('没有结果')) {
        failures.push(`搜索 zzzz 应显示「没有结果」，实际为 results=${results.length}、noResults=${JSON.stringify(noResults)}`)
      } else {
        console.log('[check-search] zzzz → 显示「没有结果」（通过）')
      }
      await closeSearch(page)
    }

    // 输入 版本 后按回车：打开第一项对应页面
    await page.goto(`${baseUrl}/`, { waitUntil: 'load' })
    {
      const input = await openSearch(page)
      await input.fill('版本')
      const { results } = await readResults(page)
      if (results.length === 0) {
        failures.push('搜索「版本」结果为空，无法验证回车跳转')
      } else {
        const first = results[0]
        await page.keyboard.press('Enter')
        const firstPath = pathnameOf(first.href)
        await page.waitForFunction(
          (targetPath) => {
            const u = new URL(location.href)
            const normalize = (p) => (p.endsWith('/') ? `${p}index.html` : p.endsWith('.html') ? p : `${p}.html`)
            return normalize(u.pathname) === normalize(targetPath)
          },
          firstPath,
          { timeout: 10000 },
        )
        await page.waitForLoadState('load')
        const h1 = await page.locator('h1').first().textContent()
        const titleText = await page.title()
        const ok = (h1 ?? '').includes('版本树') || (h1 ?? '').includes(first.title) || titleText.includes(first.title)
        if (!ok) {
          failures.push(
            `搜索「版本」回车后页面标题与首项不一致：首项标题 ${JSON.stringify(first.title)}，页面 h1 ${JSON.stringify(h1)}，document.title ${JSON.stringify(titleText)}`,
          )
        } else {
          console.log(`[check-search] 版本 + 回车 → 打开 ${pathnameOf(first.href)}（标题 ${JSON.stringify(h1)}，通过）`)
        }
      }
    }
  } finally {
    await browser.close().catch(() => undefined)
    killTree(preview)
    if (failures.length > 0) {
      // 仅在失败时打印预览日志尾部，便于定位
      const tail = previewLog.trim().split(/\r?\n/).slice(-10).join('\n')
      if (tail) console.error(`[check-search] 预览服务器输出（尾部）：\n${tail}`)
    }
  }

  if (failures.length > 0) {
    console.error(`[check-search] 失败：共 ${failures.length} 项`)
    for (const f of failures) console.error(`  - ${f}`)
    process.exit(1)
  }
  console.log(`[check-search] 通过：${CASES.length} 个验收词 + ${EXTRA_TWO_CHAR_WORDS.length} 个两字词 + 无结果与回车断言`)
}

main().catch((error) => {
  console.error(`[check-search] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
