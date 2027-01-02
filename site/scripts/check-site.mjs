#!/usr/bin/env node
// check-site.mjs — 官网站点检查（零外部依赖，Node >= 18）。
// 按 DR-05 官网模板约定校验 site.config.json、占位符、版本源可提取与必需页面存在。
// 站点当前沿用各自既有构建链路；本脚本与 sync-docs.mjs 一样从站点根运行。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSiteConfig, extractVersion } from './sync-docs.mjs';

// 模板约定的占位符（见 engine/templates/website/README.md）；不匹配文档里合法的 {n} 这类非模板写法
const PLACEHOLDER_RE = /\{(?:Product|product|siteUrl|brandColor)\}/g;

function collectPlaceholders(value, loc, out) {
  if (typeof value === 'string') {
    for (const m of value.matchAll(PLACEHOLDER_RE)) out.push(`${loc}: ${m[0]}`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => collectPlaceholders(v, `${loc}[${i}]`, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collectPlaceholders(v, `${loc}.${k}`, out);
  }
}

export function checkSite(siteDir) {
  const site = path.resolve(siteDir);
  const repoDir = path.resolve(site, '..');
  const errors = [];
  let cfg;
  try {
    cfg = readSiteConfig(site);
  } catch (e) {
    return { errors: [e && e.message ? e.message : String(e)] };
  }

  // 1) 占位符：配置与 VitePress 配置
  const placeholders = [];
  collectPlaceholders(cfg, 'site.config.json', placeholders);
  const vpConfig = path.join(site, '.vitepress', 'config.mts');
  if (fs.existsSync(vpConfig)) {
    collectPlaceholders(fs.readFileSync(vpConfig, 'utf8'), '.vitepress/config.mts', placeholders);
  }
  for (const p of [...new Set(placeholders)]) errors.push(`仍有未替换占位符：${p}`);

  // 2) 版本源可提取（source 相对仓库根，与 sync-docs 一致）
  for (const [i, vs] of (cfg.versionSources || []).entries()) {
    try {
      extractVersion(repoDir, vs, i);
    } catch (e) {
      errors.push(e && e.message ? e.message : String(e));
    }
  }

  // 3) 必需页面存在（相对站点目录）
  const required = Array.isArray(cfg.requiredPages) && cfg.requiredPages.length
    ? cfg.requiredPages
    : ['index.html'];
  for (const page of required) {
    const rel = String(page || '').trim();
    if (!rel) {
      errors.push('requiredPages 含空项');
      continue;
    }
    const abs = path.resolve(site, rel);
    const back = path.relative(site, abs);
    if (path.isAbsolute(rel) || back.startsWith('..') || path.isAbsolute(back)) {
      errors.push(`requiredPages 逃出站点目录：${rel}`);
    } else if (!fs.existsSync(abs)) {
      errors.push(`必需页面缺失：${rel}`);
    }
  }

  return { errors: [...new Set(errors)], cfg };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { errors, cfg } = checkSite(siteDir);
  if (errors.length) {
    console.error(`[check-site] 发现 ${errors.length} 个问题：`);
    for (const e of errors) console.error(`- ${e}`);
    process.exit(1);
  }
  console.log(`[check-site] 通过：${cfg.product}（${cfg.siteUrl}）版本源 ${cfg.versionSources.length} 个、必需页 ${(cfg.requiredPages || []).length} 个`);
}
