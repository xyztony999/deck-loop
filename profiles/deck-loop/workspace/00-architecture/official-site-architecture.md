# official-site 架构详版 · 官网 + 文档站（纯静态）

- 状态：Accepted（2026-12-26，D0 四项用户裁决；D1 设计裁决见 §5）
- 模块：official-site（模块编码 **S-04**，支撑业务域）；增量 id：official-site-20261226
- 关联：ADR-014（UI 设计铁律）、ADR-017 / ADR-018 / ADR-019（产品形态：MCP 双模式 + Web 管理站 + 市场包）、ADR-020（Node 自托管 Web + `/api` 全局前缀，自部署指南的终态依据）、BA v1.2 / AA v1.5 / FL v1.4 增量注记
- 输入：05-reports/D0-official-site-2026-12-26.md

## 1. 背景

产品形态经 ADR-017/018/019 演进为三部分：coding agent 经 MCP 工具产出内容并直写版本
（`mcp-server/` + `plugin/`）；Web 管理站管理素材与产出（`web/` + `server-node/` +
PostgreSQL）；插件默认本地模式开箱即用。仓库内已有 `README.md`、`plugin/README.md`、
`deploy/README-node.md` 三份说明，但缺少面向访客的介绍页、与代码同步的 API 参考，以及
按任务组织的帮助文档。本模块新增一个纯静态站点补齐这三类内容。

## 2. 模块定位与边界

| 做 | 不做 |
|----|------|
| 介绍产品定位、安装接入方式、使用流程 | 账号、评论、统计上报、表单等任何动态内容 |
| 从代码生成 MCP 工具与 REST 端点两份 API 参考 | 手工维护接口清单（生成物入仓，CI 校验漂移） |
| 自部署指南（按 ADR-020 终态） | 替代 `deploy/README-node.md`；部署脚本与网关配置的修改 |
| 中文本地搜索（构建期索引，浏览器内查询） | 外部搜索服务 |
| CI 构建并发布到服务器静态目录 | 服务端渲染；在服务器上构建 |

**硬边界**：官网只读引用现有能力，不新增、不修改任何 REST / MCP 接口；文档描述与代码
不一致时以代码为准，由文档修正。本模块没有后端服务、数据库与运行时接口。

## 3. 站点信息架构

域名 `deckloop.tonyxyz.cn`，仅中文。四个内容区加首页，顶栏导航与下表一一对应。

| 区 | 路径 | 回答的问题 | 主要读者 |
|----|------|-----------|---------|
| 首页 | `/` | deck-loop 是什么、怎么工作、怎么开始 | 访客 |
| 指南 | `/guide/` | 怎么安装、怎么连接、每一步怎么做、出问题怎么办 | 访客、创作者 |
| API 参考 | `/api/` | 有哪些工具与端点、参数、鉴权、返回与错误 | 创作者、coding agent |
| 自部署 | `/self-host/` | 怎么在自己的服务器上运行起来并维护 | 自部署者 |
| 关于 | `/about` | 许可证、仓库、如何反馈问题 | 访客 |

页面清单与各页的内容要求见 `02-detailed/prd/prd-official-site.md` §5；页面级交互见
`02-detailed/interaction/site/`。其中 `/api/**` 由脚本生成，其余为手写页面。

## 4. 仓内目录结构（`site/` 独立 pnpm 包）

```
site/
├── package.json / pnpm-lock.yaml / pnpm-workspace.yaml   # 私有包 deck-loop-site，独立锁文件
├── .vitepress/
│   ├── config.ts            # 站点配置：导航、侧栏、搜索、主题变量入口
│   └── theme/               # 自定义主题：index.ts · tokens.css（设计令牌唯一出处）· components/
├── scripts/
│   ├── dump-mcp-tools.mjs   # 运行时导出 tools/list（名称/描述/入参 JSON Schema）
│   ├── gen-api-ref.mjs      # 合并机器数据与人工注释层，生成 api/**/*.md
│   ├── check-facts.mjs      # 手写页面的事实词表校验
│   ├── check-budget.mjs     # 首页首屏体积预算（NFR-8）
│   ├── check-search.mjs     # 中文本地搜索验收（真实浏览器）
│   └── sync-brand.mjs       # 构建前把 assets/brand 的指定文件复制到 public/brand
├── api-src/                 # 人工注释层（YAML）：用途、返回要点、可能错误、分组与期望计数
├── api/                     # 生成物（.md，入仓，禁止手改）
├── guide/  self-host/       # 手写页面
├── index.md  about.md  404.md
└── public/                  # 仅构建期产物 public/brand/（已 gitignore，不入仓）
```

`site/` 不进 `server-node/`、`web/`、`mcp-server/` 的构建链，各包的 `build` 互不依赖；
只有生成 API 参考这一步要读取相邻目录（见 §5.2）。

## 5. D1 设计裁决

### 5.1 技术形态：VitePress 1.x 稳定线

- 采用 VitePress 1.x。2026-12-26 核实：npm `vitepress` 的 `latest` 为 **1.6.4**
  （2025-08-05 发布），`next` 为 `2.0.0-alpha.21`；VitePress 官网自身页面的 generator
  元数据为 `v2.0.0-alpha.20`。2.0 仍在 alpha，且改动了本地搜索的默认分词行为，故不采用。
- 精确版本由 F 阶段在 `site/package.json` 钉死并提交锁文件。升级大版本前须重跑搜索验收。
- VitePress 1.6.4 依赖 Vite 5.4.x、Vue 3.5.x、minisearch 7.x、shiki 2.x，与 `web/` 的
  Vite 5 同一大版本，但两者不共享依赖树。
- URL 保留 `.html` 后缀（不启用 `cleanUrls`），产物是可直接被任意静态服务器读取的文件，
  不依赖服务器重写规则。

### 5.2 内容生成管线：生成 Markdown 页面

API 参考的生成物是 `.md` 页面，不是「JSON 数据 + 运行时 Vue 组件渲染」。理由有三：
本地搜索索引在构建期取自 Markdown 的渲染结果，运行时组件里的文字进不了索引；无
JavaScript 时页面仍可读；生成物可直接审阅差异。自定义 Vue 组件只承担不承载正文的
展示职责（标签、复制按钮）。

两份参考的抽取方式不同：

| 参考 | 数据来源 | 抽取方式 |
|------|---------|---------|
| MCP 工具（32 个） | `mcp-server/src/tools/*.ts` 的注册代码 | 运行时反射：构建后经 MCP SDK 的内存传输调用 `tools/list`，得到与任何 MCP 客户端所见一致的名称、描述与入参 JSON Schema；分组由同一批源码的轻量语法扫描得到（工具名所在的注册函数） |
| REST 端点（56 个） | `server-node/src/**/*.controller.ts` 与 `*.dto.ts`、`*.errors.ts` | 静态语法树解析：控制器与方法的路径装饰器、守卫装饰器、入参/出参类型、字段的校验装饰器与注释；`/api` 前缀取自 `server-node/src/common/configure-app.ts` 的 `API_PREFIX` |

运行时反射拿不到的内容——返回要点、可能出现的错误码、面向人的中文用途说明——放在
人工注释层 `api-src/`。生成器合并两者输出页面，并校验注释层对每个工具与端点都有条目，
缺失即构建失败，避免新增接口后文档静默缺项。详细契约见
`02-detailed/api/api-official-site-content.md`。

### 5.3 人工注释层与生成物的分工

- 生成器只输出代码里能确定的事实，工具与端点的原始描述逐字保留（那是 agent 实际读到的
  契约文本），不改写、不润色。
- 中文用途、返回要点、可能错误、示例调用由人工维护，写在 `api-src/`，不写进生成物。
- 手写页面中出现的工具名、端点路径、环境变量名、版本号由 `check-facts.mjs` 对照代码
  校验，写错即构建失败。版本号与 Release 下载地址构建期读 `marketplace.json`（该文件由
  CI 回写，`RELEASING.md` 明示不可手改），不在正文里写死。

### 5.4 品牌资产引用

`assets/brand/` 是 logo、图标与分享图的唯一来源（规范 `assets/brand/BRAND.md`）。`site/`
不保存第二份入库拷贝：Vue 组件与样式经路径别名直接引用 `assets/brand/`，由构建工具
带哈希打入产物；favicon 与分享图这类要按固定 URL 引用的文件，由 `sync-brand.mjs` 在每次
开发与构建前复制到 `public/brand/`，该目录不入库。

### 5.5 本地搜索

使用 VitePress 内置的本地搜索（minisearch），不引入外部服务。1.6.4 的默认分词按空格与
标点切分，连续汉字会被当成一个词，中文关键词基本搜不到，因此提供自定义分词函数：把每段
连续的 CJK 文字切成两字重叠片段，查询与建索引使用同一函数。该函数会被序列化后在浏览器
里还原执行，必须自包含。方案、代码约束与验收标准见
`02-detailed/interaction/site/search.md`。

### 5.6 用户类型

在既有「创作者」之外新增三类：**访客**（阅读介绍与文档的匿名读者）、**自部署者**（在自己
服务器上运行服务端的人）、**维护者**（运行生成、构建与发布的项目的维护者）。三类都不需要
登录；访客与自部署者只读，维护者的操作全部发生在仓库与 CI 中，不在站点上。

## 6. 与仓库其他部分的关系

| 对象 | 关系 | 约束 |
|------|------|------|
| `web/`（Web 管理站） | 官网的「Web 管理站」指南描述其页面；两者不共享代码与依赖 | 设计令牌取值相同（同一色板），但各自声明，不跨包引用样式文件 |
| `server-node/` | REST 参考的只读数据源 | 官网运行时不调用其任何接口 |
| `mcp-server/` | MCP 参考的只读数据源；生成步骤读取其构建产物 | 生成在构建期进行，不随站点发布运行 |
| `plugin/` | 安装、连接与工作流说明的事实源 | 官网给 agent 的示例指令须与 `plugin/skills/deck-loop/SKILL.md` 的工具流程一致 |
| `assets/brand/` | 品牌资产唯一源 | 见 §5.4 |
| `deploy/` | 自部署指南的事实源 | 指南按 ADR-020 终态撰写；`deploy/README-node.md` 与 `deploy/nginx-deck-loop.conf` 的同步修改属 ADR-020 工作流，不在本模块 |
| `marketplace.json` | 插件版本与下载地址的事实源 | 构建期读取 |
| `profiles/deck-loop/workspace/` | 本模块设计文档的落点 | 见文末关联 |

## 7. 构建与发布拓扑

### 7.1 官网站点自身

```
push / PR（路径命中）
  └─ GitHub Actions：.github/workflows/site.yml
       1. pnpm install（site/）
       2. 生成依赖产物：server-node → mcp-server（供 MCP 工具导出）
       3. pnpm check        生成物漂移 · 事实词表 · 构建期内部死链
       4. pnpm build        → site/.vitepress/dist/
       5. （仅 main）打包上传 → 服务器暂存目录 → rsync 进 /www/wwwroot/deckloop.tonyxyz.cn
       6. 发布后校验         对响应正文做断言，不只看状态码
```

- **部署目标**：`deckloop.tonyxyz.cn` 是宝塔纯静态站点，根目录
  `/www/wwwroot/deckloop.tonyxyz.cn`。DNS、建站与证书由用户在面板操作；本流水线准备目录
  与发布流程。站点不需要反向代理，也不需要任何手写配置段。
- **CI 触发路径**：必须覆盖会改变生成内容的源码目录——`site/**`、`assets/brand/**`、
  `mcp-server/src/tools/**`、`mcp-server/src/plugin-main.ts`、`server-node/src/**`、
  `marketplace.json`；以及手写页面的事实源 `plugin/**`、`deploy/**`、`LICENSE`；外加
  `.github/workflows/site.yml` 自身。多触发无害，漏触发才是事故。
- **发布安全**：服务器上的宝塔站点目录含面板生成的点文件（如 `.user.ini`），发布脚本只
  同步非点文件，不删除、不覆盖点文件。连续推送只保留最新一次（并发组取消进行中的旧任务）。
- **不在服务器上构建**：与 `deploy-baota.yml` 同一约束，服务器内存不足以完成依赖安装与
  构建。

### 7.2 应用部署拓扑（自部署指南的依据，ADR-020 终态）

```
浏览器 ──HTTPS 443──> 网关（宝塔「反向代理」项目默认生成物：整站原样反代，不剥前缀）
                        │  proxy_pass http://127.0.0.1:<PORT>;
                        ▼
             deck-loop-core（Node 进程，HOST=127.0.0.1）
               ├─ /api/**       NestJS 控制器（全局前缀 api，含 /api/files 文件流）
               └─ 其余 GET/HEAD  自托管 Web 管理站（WEB_DIST_DIR：静态文件 + SPA 兜底）
                        ▼
                 PostgreSQL（deck_loop 库）

coding agent ──MCP 远程（X-Api-Token）──> https://<域名>/api/...
```

自部署指南按此拓扑撰写：`/api` 全局前缀常开、网关不剥前缀、设置 `WEB_DIST_DIR` 后由
Node 进程托管 Web 管理站、签发 URL 指向 `/api/files` 与 `/api`、两条健康判定缺一不可。
与 ADR-018 §3/§4.6 及现行 `deploy/` 文档中「Nginx 静态根 + `/api` 剥前缀反代」的描述
不一致处，一律以 ADR-020 为准。

## 8. 变更管理

- **源码变更 → 再生成**：`server-node/src/**` 或 `mcp-server/src/tools/**` 中与接口相关的
  文件变更后，提交前运行 `pnpm gen:api` 并把生成物一并提交；CI 的漂移校验会拦住遗漏。
- **新增接口 → 补注释**：新增工具或端点后须在 `api-src/` 增加条目（用途、返回要点、可能
  错误），否则生成步骤失败。期望计数（32 个工具、56 个端点）同样在 `api-src/` 声明，
  实际数量不符即失败，防止新增的接口因解析规则不认识而被静默跳过。
- **手写页面**：事实源（`plugin/`、`deploy/`、`LICENSE` 等）变更后同步修订；CI 只能校验
  词表层面的不一致，语义一致性靠评审清单（见 PRD §8）。
- **三文档联动**：BA v1.2、AA v1.5、FL v1.4 已做增量注记，新增节点以「（新增 vX）」标记；
  后续调整沿用同一写法，不重写历史正文。

## 9. 影响

- 新增支撑业务域模块 S-04「官网与文档」；核心域聚合根与全部既有模块零变更。
- 新增工作流 `.github/workflows/site.yml` 与服务器上的一个静态站点目录；不新增 Node 进程，
  不占应用服务器的运行内存。
- 根 `.gitignore` 需追加 `site/.vitepress/cache/` 与 `site/public/brand/`（F 阶段落地）。
- 本模块产出的文档不替代 `README.md`、`plugin/README.md`、`deploy/README-node.md`，后者
  仍是各自范围内的事实源。

## 10. 更新记录

| 版本 | 日期 | 说明 |
|------|------|------|
| v1.0 | 2026-12-26 | D1 初版：模块定位与边界、信息架构、仓内目录、六项设计裁决（VitePress 1.x 稳定线 / 生成 Markdown 页面 / 人工注释层 / 品牌资产引用 / 本地搜索 / 用户类型）、与仓库各部分的关系、官网站点与应用两套拓扑、变更管理 |
