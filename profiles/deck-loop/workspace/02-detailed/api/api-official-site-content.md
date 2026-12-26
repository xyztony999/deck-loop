# API 设计 — 官网与文档站内容契约（official-site）

| 属性 | 值 |
|------|-----|
| 模块编码 | S-04（official-site，支撑业务域） |
| 接口域 | 无。本模块不新增、不修改任何 REST / MCP 接口 |
| 功能类型 | 工具类（构建期内容生成契约 + 构建与发布契约 + 只读引用清单） |
| 服务形态 | 纯静态站 `site/`（VitePress 1.x）；无后端、无数据库、无运行时接口 |
| 版本 | v1.0 |
| 日期 | 2026-12-26 |
| 输入 | prd-official-site.md v1.0 / domain-model.md v1.4 / official-site-architecture v1.0 / ADR-020 |
| 增量 id | official-site-20261226 |

> **契约地位**：本模块没有运行时 API，D3 的交付物是三份契约——①API 参考页的内容生成契约
> （§4.1：从哪些源文件抽取哪些字段、生成什么文件、VitePress 怎么消费、怎样校验漂移）；
> ②构建与发布契约（§4.2）；③只读引用清单（§4.3）。§4.3 列出的全部接口都是既有模块的
> 既有能力，本文档对它们只做引用，不做定义；其契约以各自的设计文档与代码为准。

## 1. 模块设计概述

### 1.1 业务背景及目标

官网需要向读者准确提供 32 个 MCP 工具与 56 个 REST 端点的用法。手工维护会与代码脱节，
因此接口参考由脚本从代码生成，生成物入仓；返回要点、可能错误与人读的中文用途由人工
注释层补充。站点本身由 CI 构建并发布到服务器静态目录。本契约定义这两条链路的输入、
输出、校验与失败条件，使 F 阶段可以据此实现并测试。

### 1.2 边界说明

| 做 | 不做 |
|----|------|
| 定义生成器的数据源、抽取字段、输出文件与结构 | 定义或修改任何接口的路径、入参、出参、错误码 |
| 定义人工注释层的格式与校验规则 | 把注释层写进生成物，或让生成器改写代码里的描述 |
| 定义包管理、脚本、产物、CI 触发路径、部署目标与发布后校验 | 修改 `deploy-baota.yml`、`deploy.sh`、`deploy/` 下任何文件 |
| 登记被引用的既有能力及出处 | 为文档需要而给后端或 MCP 增加能力 |

### 1.3 设计决策

| # | 决策 | 理由 |
|---|------|------|
| D1 | 生成物是 Markdown 页面，不是「JSON + 运行时组件」 | 本地搜索索引在构建期取自 Markdown 渲染结果，运行时组件里的文字进不了索引；无 JavaScript 也可读；生成物可直接审阅差异 |
| D2 | MCP 工具用运行时反射（`tools/list`），REST 用静态语法解析 | MCP 工具的入参是 zod 链式调用，静态解析脆弱，而运行时导出得到的就是任何 MCP 客户端所见的 JSON Schema；REST 没有运行时元数据，只能解析控制器 |
| D3 | 代码里的原始描述逐字保留，中文说明放注释层 | 原始描述是 agent 实际读到的契约文本，改写即失真；人读的说明需要另行维护 |
| D4 | 注释层缺条目、数量不符、出现不认识的写法，一律生成失败 | 新增接口后文档静默缺项比构建失败代价更高 |
| D5 | 版本号与下载地址构建期读 `marketplace.json` | 该文件由 CI 回写，是唯一事实源 |
| D6 | 依赖与锁文件独立，不进其他包的构建链 | 官网发布不应触发或等待应用、插件的构建；只有生成 API 参考时读取相邻目录 |
| D7 | URL 保留 `.html`，不启用 `cleanUrls` | 产物是可直接读取的文件，不依赖服务器重写规则 |
| D8 | 发布只同步非点文件 | 宝塔站点目录含面板生成的点文件，不得删除或覆盖 |

### 1.4 领域对象总览

无。本模块没有聚合根、域内对象、子流程与关联领域对象（`domain-model.md` v1.4 注记）。
生成物是既有模块对外契约的只读投影。

### 1.5 上下文映射

| 对方 | 关系 | 模式 |
|------|------|------|
| `mcp-server/`（MCP 工具） | 构建期读取 | 遵奉者：原样引用其 `tools/list` 输出，不翻译、不补全 |
| `server-node/`（REST 端点） | 构建期读取 | 遵奉者：原样引用控制器与入参/出参定义 |
| `assets/brand/`、`marketplace.json`、`LICENSE` | 构建期读取 | 原样引用 |
| 线上服务 | 无关系 | 官网运行时不调用任何接口 |

## 2. 跨聚合根设计

不适用：无聚合根，无跨聚合编排。

## 3. 应用/基础设施层设计

### 3.1 接口规范

本模块无运行时接口。对外可见面只有静态页面；其 URL 规范见
`02-detailed/interaction/site/index.md`。构建期的输入面见 §4.1.1、§4.1.2，全部只读。

### 3.2 依赖与约束

- 构建期依赖相邻目录的既有文件，路径以仓库根为基准：`mcp-server/src/tools/*.ts`、
  `mcp-server/dist/`（构建产物）、`server-node/src/**`、`assets/brand/`、`marketplace.json`。
  目录结构调整时同步修改生成器的路径常量。
- 生成器不执行任何会改动仓库外部的操作：导出 MCP 工具清单时把 `DECK_LOOP_HOME` 指向
  临时目录，不读写真实的 `~/.deck-loop/`。
- 生成器不发起网络请求。

### 3.3 权限模型

站点内容对所有人可见，无角色与权限。发布权限即仓库权限：只有 `main` 分支的推送且路径
命中时触发发布；服务器连接信息保存在 GitHub Actions secrets。

### 3.4 公共规范

- **枚举**：接口参考页呈现的枚举值取自 `server-node/src/common/enums/*.ts`，生成器同时
  核对每个枚举在枚举池 `01-solution/common-spec/04-business-enum.md` 中有定义。涉及
  `DeckType`、`DeckStatus`、`VersionSourceType`、`ExportFormat`、`ExportStatus`、
  `AssetType`、`AssetStatus`、`TemplateScene`。本模块不新增枚举、不改动值域。
- **错误码**：取自各域 `*.errors.ts` 与 `server-node/src/common/exceptions.ts`，清单见 §4.3.3。
  不新增错误码。
- **响应信封**（在参考页概览中说明，取自 `server-node/src/common/result.ts` 与
  `common/filters/biz-exception.filter.ts`）：`{ status, code, msg, data, timestamp }`；成功时
  `code` 为 `'0'`；业务失败为 `BIZ_*`；参数校验失败为 `'500'` 加首条校验消息；未处理异常为
  `'500'` 加「系统繁忙，请稍后再试」。HTTP 状态码恒为 200。
- **版本标注**：参考概览页标注生成所依据的 `mcp-server` 包版本与 `@deck-loop/core` 包版本
  （读两个 `package.json`），提示读者以 `main` 分支为准。

## 4. 详细设计

### 4.1 API 参考页的内容生成契约

#### 4.1.1 数据源与抽取字段 — MCP 工具

**数据源**：`mcp-server/src/tools/*.ts` 的注册代码（`register.ts` 汇总 28 个业务工具；
`account.ts` 注册 4 个连接与管理工具，仅市场包入口 `plugin-main.ts` 注册）。

**导出步骤** `site/scripts/dump-mcp-tools.mjs`：

1. 前置：`server-node` 与 `mcp-server` 已构建（MCP 依赖 core 的构建产物）。
2. 以市场包入口的同一装配方式（`SwitchableBackend` + `createMcpServerWithBackend` +
   `registerAccountTools`）创建 MCP server，经内存传输调用 `tools/list`。
3. 结果写入 `site/.vitepress/cache/mcp-tools.json`（不入库）。

**抽取字段**：

| 字段 | 来源 | 说明 |
|------|------|------|
| `name` | `tools/list` 的 `name` | 工具名，同时作为页面内该条目的标题与锚点 |
| `description` | `description` | 逐字保留，作为「原始描述」展示 |
| `inputSchema` | `inputSchema`（JSON Schema） | 参数名、类型、是否必填、默认值、取值范围、嵌套结构、字段说明 |
| `group` | 对同一批源码做语法扫描：工具名所在的 `registerTool` 调用所属的注册函数 | 注册函数到分组的对应关系固定：`registerDeckTools` → 创作物；`registerVersionTools` → 版本；`registerAssetTools` → 素材；`registerBrandKitTools` → 品牌规范与话术；`registerExportTools` → 导出与预览；`registerAccountTools` → 连接与管理站 |
| `sourceFile` | 同上语法扫描 | 工具定义所在文件，用于「出处」链接 |
| `availability` | 由 `group` 推导 | 连接与管理站组 → 仅市场包入口注册；其余 → 本地与远程模式一致 |
| 中文用途、返回要点、可能错误、备注、示例 | 人工注释层（§4.1.3） | 运行时导出拿不到；工具未声明输出结构 |

**JSON Schema 到页面类型的映射**：`string` → string；`integer` → integer；`number` →
number；`boolean` → boolean；`array` → `元素类型[]`；`enum` / `const` / `anyOf` → 以竖线
分隔的取值列表；嵌套 `object` 展开为带路径的多行（如
`content.pages[].blocks[].blockType`）；`default`、`minimum`、`maximum`、`minLength`、
`maxLength`、`minItems`、`maxItems` 并入「说明」列；字段说明取各层的 `description`。

**校验**（任一不满足即导出或生成失败）：

- 导出的工具数等于注释层声明的期望值（32）。
- 语法扫描得到的工具集合与导出结果完全一致（不多不少）。
- 每个工具在注释层有中文用途、返回要点与可能错误；可能错误里出现的错误码都存在于
  §4.3.3 的注册表。

#### 4.1.2 数据源与抽取字段 — REST 端点

**数据源**：`server-node/src/**/*.controller.ts`（13 个控制器文件）与同目录的 `*.dto.ts`、
`*.errors.ts`；`/api` 前缀取自 `server-node/src/common/configure-app.ts` 导出的常量
`API_PREFIX`；鉴权规则取自 `server-node/src/common/guards/auth.guard.ts`、
`server-node/src/platform/api-token.guard.ts`、`server-node/src/platform/session-only.guard.ts`。

**抽取方式**：TypeScript 语法树解析，不加载、不执行目标代码。

**抽取字段**：

| 字段 | 来源 | 规则 |
|------|------|------|
| 方法 | `@Post` / `@Get` 装饰器 | 遇到其他请求映射装饰器即失败 |
| 路径 | 类的 `@Controller(x)` + 方法的 `@Post(y)` | 拼为 `x/y`，前置 `API_PREFIX`；路径参数保留占位符（如 `:userId/:name`） |
| 鉴权方式 | 方法与类上的守卫相关装饰器 | 判定表见下 |
| 入参 | 参数装饰器与类型注解 | `@Body() ao: X` → 请求体为 X 类；`@UploadedFile()` → multipart 的 `file` 字段；`@Body('k')` → 表单字段 `k`；`@Query('k')` → 查询参数 `k`；`@Param('k')` → 路径参数 `k` |
| 出参 | 返回类型注解 | `Promise<Result<T>>` → `data` 为 T；`Result<PageResult<T>>` → 分页，行为 T；`Result<null>` 或无返回 → 无；`StreamableFile` → 文件流 |
| 字段 | DTO 类的属性 | 名称、类型注解、是否必填、约束、注释（属性的文档注释作为说明） |
| 错误码族 | 端点所属域的 `*.errors.ts` + 注释层 | §4.3.3 |
| 出处 | 控制器文件相对路径 | 用于「出处」链接 |

**鉴权判定表**：

| 装饰器组合 | 鉴权方式 |
|-----------|---------|
| `@Public()`，且方法与类上没有 `@UseGuards` | 公开。注册与登录无需凭证；两个文件流端点由签名或下载票据自证 |
| `@Public()` + `@UseGuards(ApiTokenGuard)` | 仅个人 API token（请求头 `X-Api-Token`） |
| 类上 `@UseGuards(SessionOnlyGuard)` | 仅会话（请求头 `X-Auth-Token`） |
| 以上都不是（走全局 `AuthGuard`） | 会话或个人 API token，会话优先 |

**字段必填判定**：属性没有 `@IsOptional()` 即必填。**例外**：`server-node/src/platform/
platform.dto.ts` 的账号入参统一标了 `@IsOptional()`，只是为了通过白名单管道，语义上的必填
在服务层校验（注册的邮箱、密码、昵称都必填；密码 8～64 位）。生成器对「全部字段都标了
`@IsOptional()` 的入参类」输出警示，并要求注释层显式声明这些字段的真实必填性，否则失败。

**约束抽取**：`@MaxLength(n)`、`@Min(n)`、`@Max(n)`、`@ArrayMaxSize(n)`、`@ArrayNotEmpty()`
→ 文字约束；`@IsIn([字面量])` → 取值列表；`@IsIn(Object.values(Enum))` → 解析枚举文件得到
取值并与枚举池核对；`@Matches(常量)` → 解析同文件的常量得到正则，命中生成器内置的已知
模式表时输出中文说明（如 id 格式：1～32 位，字母、数字、下划线、连字符），否则输出正则
原文；`@ValidateNested()` + `@Type(() => X)` → 嵌套展开；`extends`（如 `PageQuery`、
`DeckActionAO`）→ 合并父类属性。

**校验**（任一不满足即生成失败）：

- 端点总数等于注释层声明的期望值（56），各域数量分别为 auth 8、deck 11、version 7、
  deliver 9、asset 21。
- 每个端点的入参类型、出参类型都能解析到类定义；类型写法超出本节列出的范围即失败。
- `API_PREFIX` 常量能读到，且值为 `api`；读不到或值不同即失败。
- 每个端点在注释层有中文用途；注释的必填性覆盖只允许出现在上述例外类上。
- 注释层里出现的错误码都存在于 §4.3.3 的注册表。

#### 4.1.3 人工注释层

位置 `site/api-src/`，格式为 YAML，入仓。

| 文件 | 内容 | 校验 |
|------|------|------|
| `pages.yaml` | 分页与顺序：MCP 的分组（标识、标题、输出文件、对应注册函数）；REST 的业务域（标识、标题、输出文件、控制器路径前缀）；期望计数 `mcpTools: 32`、`restEndpoints: 56` | 每个分组非空；每个工具与端点恰好属于一个分组 |
| `mcp-tools.yaml` | 每个工具：`summary`（中文用途，不超过 40 字）、`returns`（返回要点列表）、`errors`（错误码列表）、`notes`（可选，Markdown 备注）、`example`（可选，给 agent 的示例指令或调用参数）、`remoteEndpoints`（可选，远程模式下对应的端点列表，如 `POST /deck/deck/save`） | 工具集合与导出结果一致；`summary`、`returns`、`errors` 必填；`remoteEndpoints` 中的路径必须是现存端点 |
| `rest-endpoints.yaml` | 每个端点（键为「方法 路径」，路径不含前缀，如 `POST /deck/deck/list`）：`summary`、`errors`、`notes`（可选）、`requiredOverride`（仅限 §4.1.2 的例外类） | 端点集合与解析结果一致；`summary` 必填 |
| `content-contract.yaml` | 内容契约页的人工段落：样式键与取值范围、画布尺寸、缺省排版规则、使用建议 | 页面生成时插入指定位置 |

规则：

- 注释层只写代码里确定不了、或需要用中文解释的内容；工具与端点的原始描述、参数名、
  类型、约束一律以生成器输出为准，注释层不重复。
- 注释层遵守文案口径（`02-detailed/interaction/site/copywriting.md`）。
- `example` 里的示例指令必须能按对应工具的入参执行；`check-facts` 校验其中出现的工具名
  与参数名。

#### 4.1.4 生成文件与结构

生成器 `site/scripts/gen-api-ref.mjs` 合并机器数据与注释层，输出 15 个 Markdown 页面到
`site/api/`。生成文件全部入仓：frontmatter（`generated: true` 等）位于文件最前（VitePress
要求 frontmatter 必须是文件第一段），其后紧跟一行「由脚本生成，禁止手改」的注释。

| 文件 | 内容 |
|------|------|
| `api/index.md` | 概览：两类接口的关系、鉴权、响应信封、分组入口、依据版本 |
| `api/mcp/index.md` | MCP 工具总表（32 行：名称、分组、中文用途、适用模式） |
| `api/mcp/deck.md` | 创作物组 10 个工具 |
| `api/mcp/version.md` | 版本组 6 个工具 |
| `api/mcp/asset.md` | 素材组 2 个 + 品牌规范与话术组 7 个工具 |
| `api/mcp/deliver.md` | 导出与预览组 3 个工具 |
| `api/mcp/connection.md` | 连接与管理站组 4 个工具（注明仅市场包入口注册） |
| `api/rest/index.md` | REST 端点总表（56 行：方法与路径、鉴权方式、中文用途） |
| `api/rest/auth.md` | 账号、同步、个人 API token：8 个端点 |
| `api/rest/deck.md` | 创作物、字典、选择池：11 个端点 |
| `api/rest/version.md` | 版本、agent 直写、字典：7 个端点 |
| `api/rest/deliver.md` | 导出、放映、字典：9 个端点 |
| `api/rest/asset.md` | 素材、品牌规范、话术、选择池、字典、文件流：21 个端点 |
| `api/rest/errors.md` | 错误码表（§4.3.3 的全部条目）与响应信封说明 |
| `api/content-contract.md` | 内容契约：结构来自 `version_create` 入参中 `content` 的定义，人工段落来自注释层 |

每个页面的 frontmatter：`title`；`generated: true`；`editLink: false`；`outline: [2, 3]`。

**MCP 工具条目模板**（分组页内每个工具一个二级标题，其下的小节用加粗文字，不占页内目录）：

```md
## deck_create

中文用途（注释层）。

- 适用模式：本地 / 远程
- 远程模式对应端点：POST /api/deck/deck/save
- 出处：mcp-server/src/tools/deck.ts

参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| deckName | string | 是 | 创作物名称（≤100 字） |

返回要点

- deckId、deckCode

可能的错误

- BIZ_xxx — 说明

原始描述（agent 读到的原文）

> 新建创作物……
```

「远程模式对应端点」一行只在注释层提供了该字段时输出。

**REST 端点条目模板**（域页内按资源分二级标题，每个端点一个三级标题）：

```md
### POST /api/deck/deck/list

中文用途（注释层）。

- 鉴权：会话或个人 API token（会话优先）
- 出处：server-node/src/deck/deck.controller.ts

请求体（application/json）

| 字段 | 类型 | 必填 | 约束 | 说明 |
|------|------|------|------|------|

响应 data

分页，行字段：

| 字段 | 类型 | 说明 |
|------|------|------|

可能的错误

- 500 — 参数校验失败，msg 为首条校验消息
- BIZ_AUTH_SESSION_EXPIRED — 会话已过期，请重新登录
```

「可能的错误」由两部分合并：按鉴权方式自动加入通用项（受保护端点加会话或 token 失效
码；全部端点加参数校验项），再加注释层列出的业务错误码。条目以工具名或路径为标题，
页面内目录据此生成，锚点由标题文字决定（如 `deck-create`、
`post-api-deck-deck-list`），在名称或路径不变时保持稳定。

#### 4.1.5 VitePress 消费方式

- `site/api/` 下的页面按文件路径成为路由，不需要额外的数据加载或组件。
- 侧栏在配置里按 §4.1.4 的页面列表手写，只列页面，不列条目；条目由右侧页内目录承担。
- 主题读取 frontmatter 的 `generated: true`，在正文上方显示一行说明「本页由脚本生成，
  内容取自代码」，并隐藏编辑链接。
- 概览页里的数量与版本在生成时写死为正文，再生成时更新。
- 表格与代码块沿用默认主题；参数表固定四到五列，窄屏下允许在表格容器内横向滚动，
  不让页面整体横向滚动。

#### 4.1.6 漂移校验

`pnpm check:api`：按 §4.1.1～§4.1.4 在临时目录重新生成，与仓库中的 `site/api/**` 逐字节
比较；不一致即失败并输出差异。在 CI 的每次触发上执行，是发布的阻断项。开发者改了相关
源码后，在 `site/` 下运行 `pnpm gen:api` 并把生成物一并提交。

#### 4.1.7 生成器的脆弱点与防护

| # | 脆弱点 | 防护 |
|---|--------|------|
| 1 | MCP 运行时导出依赖 `server-node` → `mcp-server` 的构建顺序 | CI 固定顺序；本地未构建时给出明确的失败提示 |
| 2 | 市场包入口的后端在构造时会创建数据目录、读取连接配置 | 导出时把 `DECK_LOOP_HOME` 指向临时目录，不触达真实的 `~/.deck-loop/` |
| 3 | REST 静态解析只认识 §4.1.2 列出的装饰器与类型写法 | 期望计数 + 未识别装饰器检测；出现新写法即失败，由维护者扩展生成器 |
| 4 | `@IsOptional()` 不等于业务上可空 | 例外类强制注释层声明必填性 |
| 5 | 枚举值经 `Object.values(Enum)` 动态取得 | 静态解析枚举文件，并与枚举池核对 |
| 6 | 服务层的校验与抛出的错误对静态解析不可见 | 端点级错误清单属注释层；生成器只保证错误码存在于注册表 |
| 7 | 前缀常量的位置或取值变化 | 从 `configure-app.ts` 读取，读不到或不是 `api` 即失败 |
| 8 | 工具的原始描述里有内部编号（如不变量编号、设计文档章节号） | 原样保留并单独标注为「原始描述」；是否清理描述文本属 `mcp-server` 模块的决定 |
| 9 | 相关源码正在被其他工作流并行修改 | 生成物以合并到 `main` 时的代码为准；CI 漂移校验兜底 |

### 4.2 构建与发布契约

#### 4.2.1 包管理器与 Node 版本

| 项 | 取值 | 说明 |
|----|------|------|
| 包 | `site/`，私有包，名称 `deck-loop-site` | 独立 `package.json`、锁文件、`pnpm-workspace.yaml` |
| 包管理器 | pnpm 12.30.1 | 由 `package.json` 的 `packageManager` 钉住，与 `server-node/`、`mcp-server/`、`web/` 相同；CI 用 `pnpm/action-setup` 读取 `site/package.json` |
| Node | 工程下限与仓库其余包一致（`>=20`）；CI 构建使用 Node 24 | 与 `ci.yml` 一致 |
| 站点框架 | VitePress 1.x（当前稳定版 1.6.4），精确版本钉在 `package.json` | 不采用 2.0 alpha；升级大版本前重跑搜索验收 |
| 依赖构建脚本 | 在 `pnpm-workspace.yaml` 的 `allowBuilds` 里逐项放行 | pnpm 12 默认不执行依赖的安装脚本；VitePress 及其依赖（如 esbuild）需要哪个就放行哪个，不放行无关的 |

#### 4.2.2 脚本命令

| 命令 | 作用 | 说明 |
|------|------|------|
| `pnpm dev` | 启动开发服务器 | 执行前自动运行 `sync-brand` |
| `pnpm build` | 构建站点到产物目录 | 执行前自动运行 `sync-brand`；构建期检查站内死链，有死链即失败 |
| `pnpm preview` | 本地预览构建产物 | 供搜索验收与人工检查 |
| `pnpm gen:api` | 生成接口参考页面 | 需先构建 `server-node` 与 `mcp-server` |
| `pnpm check:api` | 生成物漂移校验 | §4.1.6 |
| `pnpm check:facts` | 手写页面的事实词表校验 | §4.2.2.1 |
| `pnpm check:budget` | 首屏体积预算 | 构建后运行 |
| `pnpm check:search` | 中文本地搜索验收 | 需要预览服务器与浏览器；见 `interaction/site/search.md` |
| `pnpm check` | 阻断集合：`check:api` → `build` → `check:facts` → `check:budget` | CI 的必过项 |
| `pnpm sync-brand` | 把 `assets/brand/` 的指定文件复制到 `public/brand/` | 见 `interaction/site/theme.md` |

**4.2.2.1 事实词表校验**（`check:facts`）对手写页面（`guide/**`、`self-host/**`、
`index.md`、`about.md`）与注释层做以下检查，命中即失败：

| 检查 | 词表来源 |
|------|---------|
| 反引号或行内代码中的工具名必须是现存工具 | `mcp-tools.json` |
| 出现的 REST 路径（`/域/资源/动作`）必须是现存端点，且带 `/api` 前缀书写 | 解析结果 |
| 出现的环境变量名必须是代码读取的变量 | `server-node/src/**` 与 `mcp-server/src/**` 中的 `process.env` 读取 |
| 错误码必须存在于注册表 | §4.3.3 |
| 正文中不得出现写死的插件版本号 | 版本只能来自构建期读取的 `marketplace.json` |
| 禁用词与 emoji 扫描 | `02-detailed/interaction/site/copywriting.md` 的词表 |

> 环境变量白名单的显式例外：`ZCODE_HTTP_PROXY` 由 ZCode 客户端读取（`plugin/README.md` 文档化），
> 不在本仓库代码的 `process.env` 读取范围内；`check-facts` 把它作为外部客户端变量加入白名单。

#### 4.2.3 产物目录

| 路径 | 内容 | 是否入库 |
|------|------|---------|
| `site/.vitepress/dist/` | 构建产物（HTML、带哈希的脚本与样式、搜索索引、站点地图） | 否（已被根 `.gitignore` 的 `dist/` 覆盖） |
| `site/.vitepress/cache/` | 构建缓存与 `mcp-tools.json` | 否（需追加到根 `.gitignore`） |
| `site/public/brand/` | 构建期从 `assets/brand/` 复制的 favicon 与分享图 | 否（需追加到根 `.gitignore`） |
| `site/api/` | 接口参考生成物 | 是 |

#### 4.2.4 CI 触发路径

工作流 `.github/workflows/site.yml`，触发条件为推送到 `main`、向 `main` 提交的拉取请求、
手动触发，且至少命中以下路径之一：

```
site/**
assets/brand/**
mcp-server/src/tools/**
mcp-server/src/plugin-main.ts
server-node/src/**
marketplace.json
plugin/**
deploy/**
LICENSE
.github/workflows/site.yml
```

前六项决定生成内容或页面里构建期注入的数据；`plugin/**`、`deploy/**`、`LICENSE` 是手写
页面的事实源，变更后重跑校验。路径过滤只用于「是否运行」，不做「跳过某项检查」的依据：
工作流一旦运行即执行完整的阻断集合。

#### 4.2.5 部署目标与发布步骤

- **目标**：宝塔纯静态站点 `deckloop.tonyxyz.cn`，根目录 `/www/wwwroot/deckloop.tonyxyz.cn`。
  DNS、建站、证书由用户在面板操作。站点不需要反向代理与手写配置段。
- **步骤**（工作流 `deploy` 作业，仅 `main` 触发，且在 `check` 作业通过之后）：

  1. 安装依赖 → 按需构建相邻包 → `pnpm check` → 产物打包。
  2. 上传压缩包到服务器暂存目录 `/tmp/deckloop-site/`。
  3. 在服务器上解包到临时目录，校验其中存在 `index.html`。
  4. 以 `rsync -a --delete --exclude='.*'` 把临时目录同步到站点根目录，属主设为 `www`。
     排除规则保证面板生成的点文件不被删除或覆盖。
  5. 执行 §4.2.6 的发布后校验。

- **并发**：同一并发组内取消进行中的旧发布，只保留最新一次。
- **凭据**：沿用 `deploy-baota.yml` 使用的服务器连接 secrets（假设官网与应用在同一台
  服务器上；若不同，只需替换 secrets）。
- **不在服务器上构建**。

#### 4.2.6 发布后校验

对响应正文做断言，不以状态码为依据（应用服务的异常过滤器对未知路由也返回 200，状态码
不能说明页面正确）。

| # | 请求 | 通过条件 |
|---|------|---------|
| 1 | `GET https://deckloop.tonyxyz.cn/` | 状态 200；正文以 `<!doctype html` 开头（不区分大小写）；包含站点标题 |
| 2 | `GET https://deckloop.tonyxyz.cn/api/rest/auth.html` | 状态 200；正文包含 `auth/token/issue` |
| 3 | `GET https://deckloop.tonyxyz.cn/sitemap.xml` | 状态 200；正文包含 `<urlset` |

任一项失败即工作流失败，并在日志中输出响应正文的前若干行供定位。

### 4.3 只读引用清单

**声明**：以下全部是既有模块的既有能力。官网只引用，不新增、不修改任何一项；对其契约
的描述以各自的设计文档与代码为准。

#### 4.3.1 MCP 工具（32 个）

| 工具 | 分组 | 出处文件 | 注册入口 |
|------|------|---------|---------|
| deck_create、deck_list、deck_get、deck_update、outline_save、deck_finalize、deck_unfinalize、deck_archive、deck_restore、deck_delete | 创作物 | `mcp-server/src/tools/deck.ts` | `register.ts`（两模式共用） |
| version_create、version_tree、version_get、version_compare、version_rollback、version_fork | 版本 | `mcp-server/src/tools/version.ts` | `register.ts` |
| asset_add、asset_list | 素材 | `mcp-server/src/tools/asset.ts` | `register.ts` |
| brandkit_save、brandkit_list、brandkit_set_default、brandkit_delete、prompt_save、prompt_list、prompt_delete | 品牌规范与话术 | `mcp-server/src/tools/brandkit.ts` | `register.ts` |
| export_deck、export_list、preview_deck | 导出与预览 | `mcp-server/src/tools/export.ts` | `register.ts` |
| remote_connect、remote_disconnect、connection_status、manage_open | 连接与管理站 | `mcp-server/src/tools/account.ts` | 仅 `mcp-server/src/plugin-main.ts`（市场包入口） |

远程模式下各工具到 REST 端点的映射以 `mcp-server/src/tools/remote-client.ts` 与
`02-detailed/api/api-web-agent.md` §5.5 为准，官网不另做定义。

#### 4.3.2 REST 端点（56 个，路径均含 `/api` 前缀）

鉴权缩写：公开 = 无需凭证；凭证自证 = 签名或下载票据；token = 仅 `X-Api-Token`；会话 =
仅 `X-Auth-Token`；双凭证 = 会话或 `X-Api-Token`，会话优先。

**账号域（8）** — `server-node/src/platform/`

| 方法与路径 | 鉴权 | 入参 → 出参 | 出处文件 |
|-----------|------|------------|---------|
| POST /api/auth/account/register | 公开 | AccountRegisterAO → AccountRegisterVO | account.controller.ts |
| POST /api/auth/account/login | 公开 | AccountLoginAO → AccountLoginVO | account.controller.ts |
| POST /api/auth/account/logout | 双凭证 | AccountLogoutAO → 无 | account.controller.ts |
| POST /api/auth/account/profile | 双凭证 | AccountProfileAO → AccountProfileVO | account.controller.ts |
| POST /api/auth/sync/pull | 双凭证 | SyncPullAO → SyncPullVO | sync.controller.ts |
| POST /api/auth/token/issue | 会话 | ApiTokenIssueAO → ApiTokenIssueVO | api-token.controller.ts |
| POST /api/auth/token/revoke | 会话 | ApiTokenRevokeAO → 无 | api-token.controller.ts |
| POST /api/auth/token/list | 会话 | ApiTokenListAO → 分页 ApiTokenListVO | api-token.controller.ts |

**创作物域（11）** — `server-node/src/deck/`

| 方法与路径 | 鉴权 | 入参 → 出参 | 出处文件 |
|-----------|------|------------|---------|
| POST /api/deck/deck/list | 双凭证 | DeckListAO → 分页 DeckListVO | deck.controller.ts |
| POST /api/deck/deck/save | 双凭证 | DeckSaveAO → DeckSaveVO | deck.controller.ts |
| POST /api/deck/deck/detail | 双凭证 | DeckDetailAO → DeckDetailVO | deck.controller.ts |
| POST /api/deck/deck/archive | 双凭证 | DeckArchiveAO → 无 | deck.controller.ts |
| POST /api/deck/deck/restore | 双凭证 | DeckRestoreAO → 无 | deck.controller.ts |
| POST /api/deck/deck/delete | 双凭证 | DeckDeleteAO → 无 | deck.controller.ts |
| POST /api/deck/deck/finalize | 双凭证 | DeckFinalizeAO → 无 | deck.controller.ts |
| POST /api/deck/deck/unfinalize | 双凭证 | DeckUnfinalizeAO → 无 | deck.controller.ts |
| POST /api/deck/deck/outline-save | 双凭证 | OutlineSaveAO → 无 | deck.controller.ts |
| POST /api/deck/dict/batch | 双凭证 | DeckDictBatchAO → DeckDictBatchVO | deck.dict.controller.ts |
| POST /api/deck/select/deck-list | 双凭证 | DeckSelectListAO → SelectOption[] | deck.select.controller.ts |

**版本域（7）** — `server-node/src/version/`

| 方法与路径 | 鉴权 | 入参 → 出参 | 出处文件 |
|-----------|------|------------|---------|
| POST /api/ver/version/agent-create | token | AgentCreateAO → AgentCreateVO | version.controller.ts |
| POST /api/ver/version/tree | 双凭证 | VersionTreeAO → VersionTreeVO | version.controller.ts |
| POST /api/ver/version/detail | 双凭证 | VersionDetailAO → VersionDetailVO | version.controller.ts |
| POST /api/ver/version/compare | 双凭证 | VersionCompareAO → VersionCompareVO | version.controller.ts |
| POST /api/ver/version/rollback | 双凭证 | VersionRollbackAO → 无 | version.controller.ts |
| POST /api/ver/version/fork | 双凭证 | VersionForkAO → 无 | version.controller.ts |
| POST /api/ver/dict/batch | 双凭证 | VersionDictBatchAO → VersionDictBatchVO | version.dict.controller.ts |

**导出交付域（9）** — `server-node/src/deliver/`

| 方法与路径 | 鉴权 | 入参 → 出参 | 出处文件 |
|-----------|------|------------|---------|
| POST /api/deliver/export/submit | 双凭证 | ExportSubmitAO → ExportSubmitVO | deliver.controller.ts |
| POST /api/deliver/export/list | 双凭证 | ExportListAO → 分页 ExportListVO | deliver.controller.ts |
| POST /api/deliver/export/cancel | 双凭证 | ExportCancelAO → 无 | deliver.controller.ts |
| POST /api/deliver/export/upload | 双凭证 | multipart（file、exportId）→ ExportSubmitVO | deliver.controller.ts |
| POST /api/deliver/export/fail | 双凭证 | ExportFailAO → 无 | deliver.controller.ts |
| POST /api/deliver/export/download-ticket | 双凭证 | ExportDownloadTicketAO → ExportDownloadTicketVO | deliver.controller.ts |
| GET /api/deliver/export/download | 凭证自证 | 查询参数 exportId、token → 文件流 | deliver.controller.ts |
| POST /api/deliver/present/data | 双凭证 | PresentDataAO → PresentDataVO | deliver.present.controller.ts |
| POST /api/deliver/dict/batch | 双凭证 | DeliverDictBatchAO → DeliverDictBatchVO | deliver.dict.controller.ts |

**素材域（21）** — `server-node/src/asset/`

| 方法与路径 | 鉴权 | 入参 → 出参 | 出处文件 |
|-----------|------|------------|---------|
| POST /api/asset/asset/list | 双凭证 | AssetListAO → 分页 AssetListVO | asset.controller.ts |
| POST /api/asset/asset/upload | 双凭证 | multipart（file、AssetUploadAO）→ AssetUploadVO | asset.controller.ts |
| POST /api/asset/asset/save | 双凭证 | AssetSaveAO → AssetSaveVO | asset.controller.ts |
| POST /api/asset/asset/disable | 双凭证 | AssetIdAO → 无 | asset.controller.ts |
| POST /api/asset/asset/enable | 双凭证 | AssetIdAO → 无 | asset.controller.ts |
| POST /api/asset/asset/delete | 双凭证 | AssetIdAO → 无 | asset.controller.ts |
| POST /api/asset/asset/file-url | 双凭证 | AssetFileUrlAO → AssetFileUrlVO[] | asset.controller.ts |
| POST /api/asset/brandkit/list | 双凭证 | BrandKitListAO → 分页 BrandKitListVO | asset.controller.ts |
| POST /api/asset/brandkit/save | 双凭证 | BrandKitSaveAO → BrandKitSaveVO | asset.controller.ts |
| POST /api/asset/brandkit/delete | 双凭证 | BrandKitIdAO → 无 | asset.controller.ts |
| POST /api/asset/brandkit/set-default | 双凭证 | BrandKitIdAO → 无 | asset.controller.ts |
| POST /api/asset/brandkit/provider-get | 双凭证 | BrandKitProviderGetAO → BrandKitProviderGetVO 或 null | asset.controller.ts |
| POST /api/asset/prompt/list | 双凭证 | PromptTemplateListAO → 分页 PromptTemplateListVO | asset.controller.ts |
| POST /api/asset/prompt/save | 双凭证 | PromptTemplateSaveAO → PromptTemplateSaveVO | asset.controller.ts |
| POST /api/asset/prompt/delete | 双凭证 | PromptTemplateIdAO → 无 | asset.controller.ts |
| POST /api/asset/prompt/touch | 双凭证 | PromptTemplateIdAO → 无 | asset.controller.ts |
| POST /api/asset/select/asset-list | 双凭证 | AssetSelectListAO → AssetSelectVO[] | asset.controller.ts |
| POST /api/asset/select/brandkit-list | 双凭证 | BrandKitSelectListAO → BrandKitSelectVO[] | asset.controller.ts |
| POST /api/asset/select/prompt-list | 双凭证 | PromptTemplateSelectListAO → PromptTemplateSelectVO[] | asset.controller.ts |
| POST /api/asset/dict/batch | 双凭证 | AssetDictBatchAO → 字典映射 | asset.controller.ts |
| GET /api/files/{userId}/{name} | 凭证自证 | 路径参数 userId、name；查询参数 expires、sign → 文件流 | asset.files.controller.ts |

`GET /api/files/{userId}/{name}` 是文件流的既有例外路径，不是「域/资源/动作」三段式；
其余 55 个端点均为 `/{domain}/{resource}/{action}` 三段式。

#### 4.3.3 错误码注册表

| 域 | 错误码 → 默认提示语 | 出处文件 |
|----|--------------------|---------|
| 通用 | BIZ_AUTH_SESSION_EXPIRED → 会话已过期，请重新登录 | server-node/src/common/exceptions.ts |
| 通用 | BIZ_AUTH_TOKEN_INVALID → API token 无效或已过期，请在网站设置页重新签发 | server-node/src/common/exceptions.ts |
| 账号 | BIZ_AUTH_CREDENTIALS → 邮箱或密码错误 | server-node/src/platform/platform.errors.ts |
| 账号 | BIZ_AUTH_EMAIL_EXISTS → 邮箱已注册 | server-node/src/platform/platform.errors.ts |
| 创作物 | BIZ_DECK_STATUS_FORBIDDEN → 当前创作物状态不允许该操作 | server-node/src/deck/deck.errors.ts |
| 创作物 | BIZ_DECK_NOT_FOUND → 创作物不存在 | server-node/src/deck/deck.errors.ts |
| 创作物 | BIZ_DECK_TASK_RUNNING → 存在进行中的任务，请稍后再试 | server-node/src/deck/deck.errors.ts |
| 创作物 | BIZ_DECK_OUTLINE_INVALID → 大纲不合法或当前状态不可编辑 | server-node/src/deck/deck.errors.ts |
| 版本 | BIZ_VERSION_NOT_FOUND → 版本不存在 | server-node/src/version/version.errors.ts |
| 版本 | BIZ_VERSION_BRANCH_EXISTS → 分支名已存在 | server-node/src/version/version.errors.ts |
| 版本 | BIZ_VERSION_SAME_COMPARE → 不支持相同版本比较 | server-node/src/version/version.errors.ts |
| 版本 | BIZ_VERSION_TARGET_INVARIANCE → 定向调整产物越界，非目标内容须保持不变 | server-node/src/version/version.errors.ts |
| 导出 | BIZ_EXPORT_NOT_FINALIZED → 仅定稿版本可导出 | server-node/src/deliver/deliver.errors.ts |
| 导出 | BIZ_EXPORT_NOT_DOWNLOADABLE → 导出产物不可下载 | server-node/src/deliver/deliver.errors.ts |
| 导出 | BIZ_EXPORT_PPTX_UNSUPPORTED_TEMP → PPTX 导出暂为 beta 功能，请确认后重试 | server-node/src/deliver/deliver.errors.ts |
| 导出 | BIZ_EXPORT_UPLOAD_INVALID → 导出产物回传不合法 | server-node/src/deliver/deliver.errors.ts |
| 素材 | BIZ_ASSET_IN_USE → 素材被引用中，不可删除 | server-node/src/asset/asset.errors.ts |
| 素材 | BIZ_ASSET_TYPE_INVALID → 素材类型或格式不支持 | server-node/src/asset/asset.errors.ts |
| 品牌规范 | BIZ_BRANDKIT_IS_DEFAULT → 默认品牌规范不可删除 | server-node/src/asset/asset.errors.ts |
| 品牌规范 | BIZ_BRANDKIT_LOGO_INVALID → 品牌 Logo 素材无效或未启用 | server-node/src/asset/asset.errors.ts |
| 话术 | BIZ_PROMPT_PLACEHOLDER_SYNTAX → 话术占位符语法错误 | server-node/src/asset/asset.errors.ts |

非业务码：`500` — 参数校验失败（`msg` 为首条校验消息，无字段信息时为「参数错误」）或
未处理异常（`msg` 为「系统繁忙，请稍后再试」）。出处
`server-node/src/common/filters/biz-exception.filter.ts`。

#### 4.3.4 其他被引用的既有事实

| 被引用的内容 | 出处文件 | 用在哪 |
|-------------|---------|--------|
| 安装步骤、模式与配置方式 | `plugin/README.md`、`plugin/.zcode-plugin/plugin.json`、`plugin/.mcp.json` | 快速开始、连接远程账号 |
| 创作工作流与内容写法 | `plugin/skills/deck-loop/SKILL.md`、`plugin/commands/*.md` | 创作流程、内容契约 |
| 本地数据目录 | `mcp-server/src/paths.ts` | 本地模式 |
| 连接与浏览器授权 | `mcp-server/src/tools/account.ts`、`mcp-server/src/tools/switchable-backend.ts`、`web/src/views/connect/index.vue` | 连接远程账号 |
| Web 管理站路由与页面 | `web/src/router/index.ts`、`02-detailed/interaction/web/` | Web 管理站指引 |
| 环境变量、建表、启动、健康判定 | `server-node/src/common/configure-app.ts`、`server-node/src/scripts/init-schema.ts`、`deploy/deck-loop.env.example`、`deploy/README-node.md`、ADR-020 | 自部署 |
| 插件版本与下载地址 | `marketplace.json` | 首页、关于 |
| 许可证 | `LICENSE` | 关于、页脚 |
| 品牌资产 | `assets/brand/`（规范 `assets/brand/BRAND.md`） | 全站 |

## 5. 模块清单汇总

### 5.1 对外服务清单

无。本模块不提供任何运行时服务。

### 5.2 SQL 清单

无。本模块没有数据库。

## 6. 更新记录

| 版本 | 日期 | 变更类型 | 说明 |
|------|------|---------|------|
| v1.0 | 2026-12-26 | initial | official-site 内容契约初版：API 参考页的内容生成契约（MCP 运行时导出 + REST 语法解析 + 人工注释层 → 15 个生成页面，漂移校验，脆弱点与防护）；构建与发布契约（pnpm 12.30.1 / Node、脚本、产物、CI 触发路径、部署目标与步骤、发布后校验）；只读引用清单（32 工具 / 56 端点 / 21 个业务错误码 / 其他事实源），声明不新增不修改 |

**D3 自检记录**（Step 5 机械自检表，全文档）：

| # | 自检项 | 结果 | 说明 |
|---|--------|------|------|
| M1 | 章节结构完整 | 通过 | 按模板 1～6 章组织；不适用的章节（2 跨聚合根、5.1 对外服务、5.2 SQL）保留并写明「无」 |
| M2 | 接口路径格式 | 通过 | 引用的 55 个业务端点均为 `/domain/resource/action` 三段式；文件流端点为既有例外，已注明 |
| M3 | 枚举引用有定义 | 通过 | 引用的 8 个枚举均在 `04-business-enum.md` 中有定义；本模块零新增 |
| M4 | 占位符残留 | 通过 | 无未替换的占位符 |
| M5 | 变更记录 | 通过 | §6 存在且含本次更新行 |
