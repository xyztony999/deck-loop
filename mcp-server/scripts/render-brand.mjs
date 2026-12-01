/**
 * 品牌资产渲染（一次性/改标后重跑）：从 assets/brand 下 master SVG 出全尺寸 PNG。
 * 依赖 playwright-core + 系统 Edge（与导出渲染同一栈，无额外依赖）。
 *
 * 产物：
 * - assets/brand/icon-{16,32,48,64,128,180,192,256,512,1024}.png（暗色瓦片）
 * - assets/brand/logo-full-{light,dark}.svg + -{800,400}w.png（标 + 字标）
 * - assets/brand/og-image.png / twitter-header.png / github-social-preview.png
 * - web/public/favicon.png（64px 瓦片）
 */
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const brand = join(repo, 'assets', 'brand');
const webPublic = join(repo, 'web', 'public');

const tileSvg = readFileSync(join(brand, 'icon-tile.svg'), 'utf8');
const markSvg = readFileSync(join(brand, 'logo-mark.svg'), 'utf8');
const markInner = markSvg.slice(markSvg.indexOf('>') + 1, markSvg.lastIndexOf('</svg>'));

const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function shot(html, w, h, outPath, transparent = true) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: outPath, omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
  console.log('rendered', outPath);
}

/** 瓦片图标（尺寸化 SVG） */
function tileAt(size) {
  return tileSvg.replace('<svg ', `<svg width="${size}" height="${size}" `);
}

// 1. 图标全集
for (const size of [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024]) {
  await shot(`<!doctype html><body style="margin:0;background:transparent">${tileAt(size)}</body>`,
    size, size, join(brand, `icon-${size}.png`));
}

// 2. web favicon（64px 瓦片；tab/书签）
await shot(`<!doctype html><body style="margin:0;background:transparent">${tileAt(64)}</body>`,
  64, 64, join(webPublic, 'favicon.png'));

// 3. 完整标（标 + 字标）SVG
function fullLogoSvg(textColor) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 200" role="img" aria-label="Deck-Loop">
  <g transform="translate(20 20) scale(0.3125)">${markInner}</g>
  <text x="206" y="128" fill="${textColor}" font-family="'Segoe UI',system-ui,-apple-system,sans-serif" font-size="76" font-weight="600" letter-spacing="-2">deck-loop</text>
</svg>`;
}
writeFileSync(join(brand, 'logo-full-light.svg'), fullLogoSvg('#1f2937'));
writeFileSync(join(brand, 'logo-full-dark.svg'), fullLogoSvg('#e8e8e8'));
// 主题无关锁版（README 用：亮暗背景均可读，文字用主色）
writeFileSync(join(brand, 'logo-full.svg'), fullLogoSvg('#6b8ab5'));

function fullLogoAt(w, color, bg) {
  const h = Math.round((w * 200) / 680);
  const inner = fullLogoSvg(color).replace('<svg ', `<svg width="${w}" height="${h}" `);
  return `<!doctype html><body style="margin:0;background:${bg};display:flex;align-items:center;justify-content:center;width:${w}px;height:${h}px">${inner}</body>`;
}
const fullDark800 = fullLogoAt(800, '#e8e8e8', 'transparent');
const fullDarkH = Math.round((800 * 200) / 680);
await shot(fullDark800, 800, fullDarkH, join(brand, 'logo-full-800w.png'));

// 4. OG / social 横幅（暗色底，瓦片 + 字标）
function banner(w, h, tileSize, fontSize) {
  return `<!doctype html><body style="margin:0;background:#141414;display:flex;align-items:center;justify-content:center;width:${w}px;height:${h}px">
  <div style="display:flex;align-items:center;gap:${Math.round(fontSize * 0.42)}px">
    ${tileAt(tileSize)}
    <span style="font-family:'Segoe UI',system-ui,sans-serif;font-size:${fontSize}px;font-weight:600;color:#e8e8e8;letter-spacing:-${Math.round(fontSize * 0.035)}px">deck-loop</span>
  </div></body>`;
}
await shot(banner(1200, 630, 168, 88), 1200, 630, join(brand, 'og-image.png'), false);
await shot(banner(1500, 500, 168, 88), 1500, 500, join(brand, 'twitter-header.png'), false);
await shot(banner(1280, 640, 168, 88), 1280, 640, join(brand, 'github-social-preview.png'), false);

await browser.close();
console.log('done');