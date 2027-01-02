#!/usr/bin/env node
// sync-docs.mjs — 配置驱动的官网文档同步（零外部依赖，Node >= 18）。
// 读站点目录下的 site.config.json：把 docs 源同步进 content/、assets 拷进 content/public/，
// 并从 versionSources 提取版本生成 content/versions.md 与 content/public/site-data.json。
// 生成物不入库；`pnpm dev` / `pnpm build` / `pnpm check` 前自动运行。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function fail(message) {
  const err = new Error(`[sync-docs] ${message}`);
  err.isSyncDocError = true;
  throw err;
}

export function readSiteConfig(siteDir) {
  const file = path.join(siteDir, 'site.config.json');
  if (!fs.existsSync(file)) fail(`缺少 site.config.json：${file}`);
  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`site.config.json 不是合法 JSON：${e.message}`);
  }
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) fail('site.config.json 必须是 JSON 对象');
  if (typeof cfg.product !== 'string' || !cfg.product.trim()) fail('site.config.json 缺少 product');
  if (typeof cfg.siteUrl !== 'string' || !/^https:\/\/[^\s]+$/.test(cfg.siteUrl)) {
    fail('site.config.json 的 siteUrl 必须是 https:// 地址（若仍为 {siteUrl} 占位符，请先替换为真实官网地址）');
  }
  if (!Array.isArray(cfg.versionSources)) fail('site.config.json 的 versionSources 必须是数组');
  if (cfg.docs !== undefined && !Array.isArray(cfg.docs)) fail('site.config.json 的 docs 必须是数组');
  if (cfg.assets !== undefined && !Array.isArray(cfg.assets)) fail('site.config.json 的 assets 必须是数组');
  if (cfg.requiredPages !== undefined && !Array.isArray(cfg.requiredPages)) fail('site.config.json 的 requiredPages 必须是数组');
  return cfg;
}

// 提取一条版本源：JSON 用 jsonPath 点路径；文本用 regex（取第 1 个捕获组）
export function extractVersion(repoDir, vs, index) {
  if (!vs || typeof vs !== 'object' || Array.isArray(vs)) fail(`versionSources[${index}] 必须是对象`);
  const name = String(vs.name || '').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) fail(`versionSources[${index}].name 非法（要求小写字母/数字/连字符）：${vs.name}`);
  const label = String(vs.label || '').trim();
  if (!label) fail(`versionSources[${index}].label 缺失`);
  const source = String(vs.source || '').trim();
  if (!source) fail(`versionSources[${index}].source 缺失`);
  const abs = path.resolve(repoDir, source);
  const rel = path.relative(repoDir, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) fail(`versionSources[${index}].source 逃出仓库根：${source}`);
  if (!fs.existsSync(abs)) fail(`版本源文件不存在：${source}`);
  const text = fs.readFileSync(abs, 'utf8');
  let value;
  if (vs.jsonPath !== undefined) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      fail(`版本源 ${source} 不是合法 JSON：${e.message}`);
    }
    let cur = data;
    for (const key of String(vs.jsonPath).split('.')) {
      if (cur === null || typeof cur !== 'object' || !(key in cur)) fail(`版本源 ${source} 里找不到字段 ${vs.jsonPath}`);
      cur = cur[key];
    }
    value = cur;
  } else if (vs.regex !== undefined) {
    let re;
    try {
      re = new RegExp(String(vs.regex));
    } catch (e) {
      fail(`versionSources[${index}].regex 非法：${e.message}`);
    }
    const m = re.exec(text);
    if (!m) fail(`版本源 ${source} 未匹配正则 ${vs.regex}`);
    value = m[1] !== undefined ? m[1] : m[0];
  } else {
    fail(`versionSources[${index}] 需要 jsonPath 或 regex 之一`);
  }
  const out = value === undefined || value === null ? '' : String(value).trim();
  if (!out) fail(`版本源 ${name} 提取为空（${source}）`);
  return { name, label, value: out, source };
}

function writeFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function rewriteLinks(text, linkRewrites, rename) {
  return text.replace(/\]\(([^)\s]+)\)/g, (whole, target) => {
    if (/^[a-z]+:/i.test(target) || target.startsWith('#') || target.startsWith('/')) return whole;
    const hashAt = target.indexOf('#');
    const file = hashAt === -1 ? target : target.slice(0, hashAt);
    const anchor = hashAt === -1 ? '' : target.slice(hashAt);
    if (linkRewrites && Object.prototype.hasOwnProperty.call(linkRewrites, file)) {
      return `](${linkRewrites[file]}${anchor})`;
    }
    if (rename) {
      const base = path.posix.basename(file);
      const dir = path.posix.dirname(file);
      if (Object.prototype.hasOwnProperty.call(rename, base)) {
        const newFile = dir === '.' ? rename[base] : `${dir}/${rename[base]}`;
        return `](${newFile}${anchor})`;
      }
    }
    return whole;
  });
}

/** 把正文里（代码块与行内代码之外）的裸 < > 转义成实体，避免 Vue 模板把 <name> 之类当 HTML 标签 */
export function escapeRawHtml(markdown) {
  let fence = null;
  return markdown
    .split(/\r?\n/)
    .map((line) => {
      const m = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
      if (m) {
        const marker = m[1];
        if (!fence) {
          fence = { ch: marker[0], len: marker.length };
          return line;
        }
        if (marker[0] === fence.ch && marker.length >= fence.len && !m[2].trim()) {
          fence = null;
          return line;
        }
      }
      if (fence) return line;
      return line
        .split(/(`+[^`]*`+)/g)
        .map((part, i) => {
          if (i % 2 === 1) return part;
          return part
            .replace(/<(https?:\/\/[^>\s]+)>/g, '\u0000$1\u0000')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\u0000([^\u0000]+)\u0000/g, '<$1>');
        })
        .join('');
    })
    .join('\n');
}

function copyDocsEntry(repoDir, contentDir, entry, idx) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail(`docs[${idx}] 必须是对象`);
  const fromRel = String(entry.from || '').trim();
  const toRel = String(entry.to || '').trim();
  if (!fromRel || !toRel) fail(`docs[${idx}] 需要 from 与 to`);
  const fromAbs = path.resolve(repoDir, fromRel);
  const relFrom = path.relative(repoDir, fromAbs);
  if (relFrom.startsWith('..') || path.isAbsolute(relFrom)) fail(`docs[${idx}].from 逃出仓库根：${fromRel}`);
  if (!fs.existsSync(fromAbs)) fail(`docs[${idx}] 源不存在：${fromRel}`);
  const toAbs = path.resolve(contentDir, toRel);
  const relTo = path.relative(contentDir, toAbs);
  if (relTo.startsWith('..') || path.isAbsolute(relTo)) fail(`docs[${idx}].to 逃出 content 目录：${toRel}`);
  fs.rmSync(toAbs, { recursive: true, force: true });
  const rename = entry.rename && typeof entry.rename === 'object' ? entry.rename : null;
  const exclude = new Set(Array.isArray(entry.exclude) ? entry.exclude.map(String) : []);
  const linkRewrites = entry.linkRewrites && typeof entry.linkRewrites === 'object' ? entry.linkRewrites : null;
  const doEscape = entry.escapeRawHtml === true;
  let files = 0;

  const processFile = (src, relFromBase, dest) => {
    if (exclude.has(relFromBase) || exclude.has(path.posix.basename(relFromBase))) return;
    let text = fs.readFileSync(src, 'utf8');
    if (/\.(md|markdown)$/i.test(src)) {
      text = rewriteLinks(text, linkRewrites, rename);
      if (doEscape) text = escapeRawHtml(text);
    }
    writeFile(dest, text);
    files += 1;
  };

  if (fs.statSync(fromAbs).isFile()) {
    const dest = /\.[A-Za-z0-9]+$/.test(toRel) ? toAbs : path.join(toAbs, path.basename(fromAbs));
    processFile(fromAbs, path.basename(fromAbs), dest);
  } else {
    const walk = (dir, rel) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === 'node_modules' || ent.name === '.git') continue;
        const childRel = rel ? `${rel}/${ent.name}` : ent.name;
        const src = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          walk(src, childRel);
          continue;
        }
        let name = ent.name;
        if (rename) {
          if (Object.prototype.hasOwnProperty.call(rename, childRel)) name = rename[childRel];
          else if (Object.prototype.hasOwnProperty.call(rename, ent.name)) name = rename[ent.name];
        }
        const dirPart = path.dirname(childRel);
        const dest = path.join(toAbs, dirPart === '.' ? name : path.join(dirPart, name));
        processFile(src, childRel, dest);
      }
    };
    walk(fromAbs, '');
  }
  return files;
}

function copyEntry(repoDir, publicDir, entry, idx) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail(`assets[${idx}] 必须是对象`);
  const fromRel = String(entry.from || '').trim();
  const toRel = String(entry.to || '').trim();
  if (!fromRel || !toRel) fail(`assets[${idx}] 需要 from 与 to`);
  const fromAbs = path.resolve(repoDir, fromRel);
  const relFrom = path.relative(repoDir, fromAbs);
  if (relFrom.startsWith('..') || path.isAbsolute(relFrom)) fail(`assets[${idx}].from 逃出仓库根：${fromRel}`);
  if (!fs.existsSync(fromAbs)) fail(`assets[${idx}] 源不存在：${fromRel}`);
  const toAbs = path.resolve(publicDir, toRel);
  const relTo = path.relative(publicDir, toAbs);
  if (relTo.startsWith('..') || path.isAbsolute(relTo)) fail(`assets[${idx}].to 逃出 content/public 目录：${toRel}`);
  fs.rmSync(toAbs, { recursive: true, force: true });
  let files = 0;
  const copyFile = (src, dest) => {
    writeFile(dest, fs.readFileSync(src));
    files += 1;
  };
  if (fs.statSync(fromAbs).isFile()) {
    copyFile(fromAbs, /\.[A-Za-z0-9]+$/.test(toRel) ? toAbs : path.join(toAbs, path.basename(fromAbs)));
  } else {
    const walk = (dir, rel) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === 'node_modules' || ent.name === '.git') continue;
        const childRel = rel ? `${rel}/${ent.name}` : ent.name;
        const src = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(src, childRel);
        else copyFile(src, path.join(toAbs, childRel));
      }
    };
    walk(fromAbs, '');
  }
  return files;
}

export function renderVersionsPage(versions) {
  const rows = versions.map((v) => `| ${v.label}（\`${v.name}\`） | \`${v.value}\` | \`${v.source}\` |`);
  return [
    '# 版本',
    '',
    '> 本页由 `scripts/sync-docs.mjs` 根据 `site.config.json` 的 `versionSources` 自动生成，请勿手改；版本号变更后重新构建即同步。',
    '',
    '| 版本项 | 当前值 | 来源 |',
    '|--------|--------|------|',
    ...rows,
    '',
  ].join('\n');
}

export function runSync(siteDir, opts = {}) {
  const site = path.resolve(siteDir);
  const repoDir = path.resolve(site, '..');
  const contentDir = path.join(site, 'content');
  const publicDir = path.join(contentDir, 'public');
  const cfg = readSiteConfig(site);
  const stats = { docs: 0, assets: 0, versions: 0 };

  for (const [i, entry] of (cfg.docs || []).entries()) {
    stats.docs += copyDocsEntry(repoDir, contentDir, entry, i);
  }
  for (const [i, entry] of (cfg.assets || []).entries()) {
    stats.assets += copyEntry(repoDir, publicDir, entry, i);
  }

  const versions = [];
  const seen = new Set();
  for (const [i, vs] of cfg.versionSources.entries()) {
    const v = extractVersion(repoDir, vs, i);
    if (seen.has(v.name)) fail(`versionSources 的 name 重复：${v.name}`);
    seen.add(v.name);
    versions.push(v);
  }
  stats.versions = versions.length;
  writeFile(path.join(contentDir, 'versions.md'), renderVersionsPage(versions));
  const data = {
    product: cfg.product,
    siteUrl: cfg.siteUrl,
    versions: Object.fromEntries(versions.map((v) => [v.name, { label: v.label, value: v.value, source: v.source }])),
  };
  writeFile(path.join(publicDir, 'site-data.json'), `${JSON.stringify(data, null, 2)}\n`);

  if (!opts.quiet) {
    console.log(`[sync-docs] 完成：${stats.docs} 篇文档、${stats.versions} 个版本源、${stats.assets} 个资源`);
  }
  return { cfg, versions, stats, contentDir, publicDir, repoDir };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    runSync(siteDir);
  } catch (e) {
    console.error(e && e.message ? e.message : String(e));
    process.exit(1);
  }
}
