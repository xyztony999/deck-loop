# Gate 1 验证报告 — 设计→代码门控（official-site）

**模块**：official-site（S-04，增量 official-site-20261226）
**检查时间**：2026-12-26
**执行方式**：主会话（执行注册表 `gate1: session`）
**输入**：`official-site-architecture.md` v1.0 / `prd-official-site.md` v1.0 / `api-official-site-content.md` v1.0 / `interaction/site/` 9 份 PageSpec v1.0 / D0 报告 / ADR-020

## 逐项检查（engine-rules G1-01～G1-11）

| # | 检查项 | 结果 | 说明 |
|---|--------|------|------|
| G1-01 | 架构文档与模块设计一致 | ✅ | `official-site-architecture.md`：定位与边界、信息架构（首页 / 指南 / API 参考 / 自部署 / 关于）、`site/` 目录、六项设计裁决、两套拓扑（站点自身 + 应用部署 ADR-020 终态）与 D3 构建发布契约、ADR-020 一致 |
| G1-02 | PRD 覆盖业务场景与角色 | ✅ | 三类角色（访客、自部署者、维护者，均无登录）；页面清单逐页「必答问题 + 内容要求 + 验收」覆盖 5.1～5.7；完备性检查 13 项适用项全过（PRD §10） |
| G1-03 | API 设计完整 | ✅ | 本模块无运行时接口；D3 三块契约齐全：内容生成契约（MCP 运行时导出 32 工具、REST 语法树解析 56 端点、注释层 4 个 YAML、15 个生成页、漂移校验、9 条脆弱点与防护）、构建发布契约（包/命令/产物/触发路径/部署步骤/发布后三条正文断言）、只读引用清单 |
| G1-04 | 交互设计覆盖所有页面类型 | ✅ | 9 份 PageSpec（index / theme / search / copywriting / home / guide / api-reference / self-host / not-found）；`site/index.md` §5 路由表 33 条路径全部被对应 PageSpec 覆盖；无列表/表单/详情/审批页，相应 FX 清单标注不适用 |
| G1-05 | API 字段与交互规格字段对齐 | ✅ | 零 Action（不适用 CT-001～008）；生成页表格列与 `api-official-site-content.md` §4.1.4 条目模板逐项一致（参数 4 列、REST 字段 5 列、错误码行内代码 + 说明） |
| G1-06 | 状态机定义完整 | ✅（不适用） | 站点无状态机；指南引用的 `DeckStatus` 为既有模块定义，PageSpec 要求「与枚举一致」 |
| G1-07 | 枚举定义统一 | ✅（不适用） | 无新枚举；生成器对 `@IsIn(Object.values(Enum))` 解析后与枚举池核对 |
| G1-08 | 接口路径规范 | ✅（不适用） | 无新接口；D3 只读引用清单中的路径均为带 `/api` 前缀的既有端点（`API_PREFIX` 取自 `configure-app.ts`，值为 `api`） |
| G1-09 | 设计文档 changelog 已填写 | ✅ | 新增 3 份文档 v1.0 更新记录齐全；9 份 PageSpec 均有版本记录；BA v1.2 / AA v1.5 / FL v1.4 / domain-model v1.4 / api-index v1.4 增量行已写入 |
| G1-10 | 状态索引模块状态已更新 | ✅ | `INDEX.md` 的 official-site：requirement / api / interaction complete，backend complete（不适用），frontend / validation todo；pipeline 列表新增 official-site-20261226 |
| G1-11 | 跨阶段模型一致性 | ⚠️ WARN | 三条不影响开工的小项，见下 |

## S1～S8 阶段完成度预检（design skill）

| # | 预检项 | 结果 |
|---|--------|------|
| S1 | 三文档全局检查通过 | ✅（BA/AA/FL 增量注记在 INDEX 记录） |
| S2 | PRD 完备性检查通过 | ✅（PRD §10：适用 13 项全过，不适用 6 项） |
| S3 | 领域模型分离完成 | ✅（无新聚合根，`domain-model.md` v1.4 注记） |
| S4 | API 文档模板合规性检查 | ✅（无运行时接口；契约文档含边界、决策、校验、脆弱点） |
| S5 | API 变更摘要 | ✅（api-index v1.4 登记 + 文档更新记录） |
| S6 | PageSpec 输出校验 | ✅（9 份均含质量校验表与版本记录） |
| S7 | 跨阶段一致性 | ⚠️（同上 W1～W3） |
| S8 | 枚举池无冲突 | ✅（不适用） |

## WARN 项（用户策略：继续并记录）

| # | 问题 | 建议 |
|---|------|------|
| W1 | `official-site-architecture.md` §4 目录树未列 `scripts/check-budget.mjs`，而 D3 §4.2.2 引用 `pnpm check:budget` | F 阶段建该脚本时在架构文档目录树补一行 |
| W2 | `api-reference.md` §3 给错误码表定了 3 列（错误码 / 所属域 / 含义与处理），D3 §4.1.4 只说「错误码表（§4.3.3 全部条目）与响应信封说明」，未规定列数 | 以 D4 的 3 列为准实现，F 阶段一并写进生成器 |
| W3 | `site/index.md` §5 路由表把 MCP 分组页与 REST 域页用「·」简写（`/api/mcp/deck · version · …`） | F 阶段侧栏展开为 10 个独立路由，路径以表内各段拼接为准，不新增路径 |

## 事实核对（抽查）

- 引用的全部事实源文件存在：`plugin/README.md`、`plugin/.zcode-plugin/plugin.json`、`plugin/.mcp.json`、`plugin/commands/new-deck.md`、`plugin/commands/deck-connect.md`、`plugin/skills/deck-loop/SKILL.md`、`mcp-server/src/paths.ts`、`mcp-server/src/tools/account.ts`、`mcp-server/src/tools/switchable-backend.ts`、`web/src/views/connect/index.vue`、`web/src/services/connect.ts`、`deploy/README-node.md`、`deploy/deck-loop.env.example`、`deploy/nginx-deck-loop.conf`、`marketplace.json`、`LICENSE`。
- 13 个控制器文件、32 个 MCP 工具（28 业务 + 4 连接管理）、56 个 REST 端点（auth 8 / deck 11 / version 7 / deliver 9 / asset 21）与 D0、D3、PRD 口径一致。
- 自部署口径与 ADR-020 终态一致（`/api` 前缀常开、`WEB_DIST_DIR` 自托管、网关整站原样反代、`/api/files` 与 `/api` 签发基址、两条健康判定）。

## 总结

**判定：PASS（WARN 3 项，按用户策略继续并记录）** → 进入 F 阶段。
