# 官网与文档站 — 中文本地搜索方案与验收标准（search）

| 属性 | 值 |
|------|-----|
| 模块 | official-site（S-04） |
| 版本 | v1.0（2026-12-26） |
| 输入 | `official-site-architecture.md` §5.5 / `prd-official-site.md` NFR-4 / `site/index.md` §4.3 |

## 1. 结论

使用 VitePress 1.6.4 内置本地搜索（minisearch，索引在构建期生成），不引入外部服务、不依赖网络。1.6.4 默认分词按空白与标点切分，连续汉字会被当作一个整词，中文关键词基本搜不到；必须提供自定义分词函数，索引与查询使用同一函数。

## 2. 分词规则

配置位置：`site/.vitepress/config.ts` 的 `themeConfig.search`（`provider: 'local'`，`options.miniSearch.options` 与 `searchOptions`）。以 VitePress 1.6.4 实际类型为准。

`tokenize` 函数要求：

1. **自包含**：函数会被序列化后在浏览器里还原执行，不能引用外部变量、正则常量或辅助函数；全部写在一个函数体内。
2. 输入按「连续的 CJK 字符」与「非 CJK 片段」分开处理：
   - CJK 片段（Unicode 范围 `\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff`）：长度为 1 时输出该字本身；长度 ≥ 2 时输出全部相邻两字片段（bigram），例如「版本树」→ `版本`、`本树`。
   - 非 CJK 片段：按空白、标点、连字符、下划线切分；小写化；长度 ≥ 1 的片段保留。
3. `processTerm` 同样自包含：小写化后长度 > 0 才保留。
4. `searchOptions`：`fuzzy` 不大于 0.2，`prefix: true`，`boost: { title: 4, text: 2, titles: 1 }`（让页面标题命中排在正文前）。
5. 生成页（`api/**`）的工具名与端点路径必须可被检索：它们含连字符、下划线、斜杠，按第 2 条切分后能形成词项，例如 `deck_create` → `deck`、`create`、`deck_create` 原样也保留。

参考实现（F 阶段可按实际类型调整签名，规则不变）：

```ts
tokenize: (text: string) => {
  const out: string[] = []
  const cjk = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/
  let buf = ''
  const flush = () => {
    if (!buf) return
    if (cjk.test(buf[0])) {
      if (buf.length === 1) out.push(buf)
      else for (let i = 0; i < buf.length - 1; i++) out.push(buf.slice(i, i + 2))
    } else {
      for (const part of buf.toLowerCase().split(/[\s\-_./]+/)) if (part) out.push(part)
    }
    buf = ''
  }
  for (const ch of text) {
    if (cjk.test(ch) === (buf ? cjk.test(buf[0]) : cjk.test(ch))) buf += ch
    else { flush(); buf = ch }
  }
  flush()
  return out
}
```

> 参考实现是规则的一个示例；如果 VitePress 的类型签名要求不同的写法，以能通过类型检查且满足第 1～5 条为准。F 阶段必须把分词函数作为独立命名函数写在配置内联位置，禁止引用模块外符号。

## 3. 运行时行为（与 `site/index.md` §4.3 一致）

- 索引在首次打开搜索弹层时才下载；不进入首页首屏资源（NFR-8 不计搜索索引）。
- 输入即出结果，不需要回车；无结果文字「没有结果」；加载期间不显示「没有结果」。
- 键盘：`/`（不在输入框内时）与 Ctrl / Cmd + K 打开；上下键选择；回车打开；Esc 关闭并把焦点还给触发按钮。
- 每次打开搜索词为空。不保存历史。

## 4. 验收（`pnpm check:search`）

脚本 `site/scripts/check-search.mjs`，在 `pnpm build` 之后、对着 `pnpm preview` 起的本地预览服务运行，用真实浏览器（仓库内已有 `playwright-core` + 系统 Edge/Chrome，沿用 `mcp-server` 的探测方式；不额外下载浏览器）。

对下表中的词逐个执行：打开首页 → 按 `/` → 输入词 → 不等回车读取结果列表 → 断言期望页面出现在前 5 条结果中（按结果链接的路径匹配）→ Esc 关闭。逐词通过才算通过；任一失败即脚本退出码非 0。

| 验收词 | 必须出现在前 5 条的结果路径（之一） |
|--------|--------------------------------------|
| 版本树 | `/guide/versions.html` |
| 回退 | `/guide/versions.html` |
| 远程 | `/guide/connect.html` |
| 授权 | `/guide/connect.html` |
| 导出 | `/guide/export.html` |
| 素材 | `/guide/assets.html` |
| 品牌规范 | `/guide/assets.html` |
| 安装 | `/guide/start.html` |
| 自部署 | `/self-host/index.html` |
| 环境变量 | `/self-host/server.html` |
| 错误码 | `/api/rest/errors.html` |
| deck_create | `/api/mcp/deck.html` 或 `/api/mcp/index.html` |
| agent-create | `/api/rest/version.html` |
| token | `/api/rest/auth.html` 或 `/guide/connect.html` |

另断言：

- 输入 `zzzz` 显示「没有结果」。
- 输入 `版本` 后按回车，打开的是结果列表第一项对应的页面，且页面加载后标题含「版本树」或与结果一致。
- 中文两字词（版本、导出、素材、授权、回退）至少各命中 1 条。
- 结果列表项的小节标题与所属页面路径都可见。

## 5. 回归触发

- 升级 VitePress 大版本前必须重跑 `pnpm check:search`（D1 §5.1）。
- 改动 `tokenize`、`searchOptions`、页面一级/二级标题、或生成页标题（工具名/端点路径）后必须重跑。

## 6. 版本记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-12-26 | 初版：分词规则（CJK 两字片段）、自包含约束、运行时行为、验收词表与断言、回归触发 |
