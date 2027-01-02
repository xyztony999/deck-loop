# deck-loop 官网与文档站（site/）

deck-loop 的公开官网与文档站：VitePress 1.x 纯静态站（中文文档 + API 参考 + 自部署指南），构建产物 `.vitepress/dist`，线上地址 `https://deckloop.tonyxyz.cn`。

## 本地命令

```bash
pnpm install
pnpm dev            # 本地开发
pnpm build          # 构建（含 sync-brand、API 参考生成）
pnpm check          # API 漂移、构建、事实词表与首屏预算检查
```

## 目录

| 路径 | 说明 |
|------|------|
| `index.md` / `about.md` / `404.md` | 落地页、关于页、404 页 |
| `guide/` / `api/` / `self-host/` | 文档、API 参考、自部署指南（Markdown 源） |
| `api-src/` | API 参考的源契约（由 `scripts/gen-api-ref.mjs` 生成页面） |
| `public/brand/` | 构建期品牌资源（不入库，由 `scripts/sync-brand.mjs` 生成） |
| `scripts/` | 站点专用生成/检查脚本（`check-*`、`gen-api-ref` 等） |
| `.vitepress/config.mts` | VitePress 配置（`README.md` 经 `srcExclude` 不发布到站点） |

站点的 `README.md` 为维护者说明，VitePress 构建通过 `srcExclude` 排除。

## 官网模板骨架（DR-05）

站点按引擎规则 DR-05 对齐 `engine/templates/website/` 骨架，并保留现有 VitePress 定制配置与检查链路：

| 文件 | 作用 |
|------|------|
| `site.config.json` | 站点配置与版本源唯一声明（`product` / `siteUrl` / `versionSources` / `docs` / `assets` / `requiredPages`；版本源为仓库根 `marketplace.json` 的 `plugins.0.version`） |
| `scripts/sync-docs.mjs` | 模板的配置驱动同步脚本（零依赖） |
| `scripts/check-site.mjs` | 站点检查：无残留占位符、版本源可提取、必需页面存在 |
| `.vitepress/config.mts` | VitePress 配置（原 `config.ts` 按模板约定改用 `.mts`） |

模板检查（在 `site/` 下）：

```bash
node scripts/sync-docs.mjs
node scripts/check-site.mjs
```

## 内容与版本同步

- 版本号事实源：仓库根 `marketplace.json`（`plugins[0].version`，构建期注入页面并展示在版本页/页脚）
- 功能、文档、对外架构、下载或品牌资源变更时同步更新站点页面，并按 `pnpm check` 验证（DR-05 同一交付内完成）
- `site.config.json` 的 `siteUrl` 必须与 `profiles/deck-loop/profile.yaml` 的 `website.url` 一致
