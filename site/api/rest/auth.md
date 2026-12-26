---
title: "账号、同步与个人 API token"
description: "账号注册登录、资料与会话、多端增量同步，以及个人 API token 的签发、吊销与列表。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

账号注册登录、资料与会话、多端增量同步，以及个人 API token 的签发、吊销与列表。本域共 8 个端点。

## 账号

### POST /api/auth/account/register

注册账号，邮箱唯一，密码 8 到 64 位，昵称必填。

- 鉴权：公开
- 出处：`server-node/src/platform/account.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `email` | `string` | 是 | — | 邮箱（格式校验，全局唯一 INV-24） |
| `password` | `string` | 是 | — | 密码明文（仅本次请求内存内存在；≥8 位；落库前哈希） |
| `nickname` | `string` | 是 | — | 昵称（≤64 字） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `accountId` | `string` | 账号 ID |
| `nickname` | `string` | 昵称 |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_EMAIL_EXISTS` — 邮箱已注册
- `BIZ_AUTH_CREDENTIALS` — 邮箱或密码错误

**备注**

入参格式与长度在服务层校验，失败以 BIZ_AUTH_CREDENTIALS 返回具体原因；返回体不含会话 token。

### POST /api/auth/account/login

邮箱密码登录，返回 30 天滑动会话 token 与同步游标。

- 鉴权：公开
- 出处：`server-node/src/platform/account.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `email` | `string` | 是 | — | — |
| `password` | `string` | 是 | — | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `token` | `string` | 会话 token（30 天滑动） |
| `nickname` | `string` | 昵称 |
| `syncCursor` | `number` | 同步游标初始值（当前服务端水位，客户端后续增量拉取起点） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_CREDENTIALS` — 邮箱或密码错误

**备注**

同一邮箱连续失败 5 次锁定 10 分钟；错误密码与锁定均返回 BIZ_AUTH_CREDENTIALS，锁定提示含剩余分钟数。

### POST /api/auth/account/logout

退出登录并撤销会话，未带 token 时撤销当前会话头。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/platform/account.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `token` | `string` | 否 | — | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

幂等；会话撤销表在进程内存，重启后清空（单实例运行假设）。

### POST /api/auth/account/profile

读取账户资料，传入昵称时更新昵称并滑动续期会话。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/platform/account.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `nickname` | `string` | 否 | — | — |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `accountId` | `string` | — |
| `email` | `string` | — |
| `nickname` | `string` | — |
| `accountStatus` | `string` | AccountStatus.code |
| `accountStatusName` | `string` | 状态中文名 |
| `lastLoginAt` | `string \| null` | 最近登录时间（v1 Jackson LocalDateTime 序列化对齐：本地时区 yyyy-MM-ddTHH:mm:ss） |
| `refreshedToken` | `string \| null` | 滑动续期新 token（未到续期窗口为 null，客户端静默替换） |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发
- `BIZ_AUTH_CREDENTIALS` — 邮箱或密码错误

**备注**

nickname 为空表示只读；昵称不超过 64 字，超长返回 BIZ_AUTH_CREDENTIALS；refreshedToken 非空时客户端应静默替换会话 token。

## 同步

### POST /api/auth/sync/pull

按游标增量拉取变更，单页最多 200 条。

- 鉴权：会话或个人 API token（会话优先）
- 出处：`server-node/src/platform/sync.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `lastCursor` | `number` | 否 | 整数；最小 0 | 上次游标（首次 0；服务端各 collection 单调毫秒水位） |
| `lastPosition` | `string` | 否 | 格式：AGGREGATE:id | 上页末条位置 `AGGREGATE:id`（F07 复合游标增量可选字段——与 lastCursor 组成可续传全序，同毫秒 &gt;200 条不再漏行；旧客户端不传时退化为纯 $gt 毫秒）。 |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `changes` | `SyncChangeVO[]` | 变更列表（单页 ≤200，按 (cursor, aggregate, id) 升序） |
| `changes[].aggregate` | `string` | 变更聚合：DECK/VERSION/TASK/ASSET/BRANDKIT/PROMPT/EXPORT（ADR-018 去 PREFERENCE；TASK 历史只读） |
| `changes[].op` | `SyncChangeOpCode` | 变更类型：SyncChangeOp（UPSERT/DELETE） |
| `changes[].id` | `string` | 聚合行业务主键 |
| `changes[].cursor` | `number` | 该行游标（updated_time 毫秒，单调） |
| `changes[].payload` | `string` | 载荷摘要/全量（JSON 字符串，各聚合扫描器组装） |
| `newCursor` | `number` | 新游标（本页最后一条 cursor；无变更回传 lastCursor） |
| `newPosition` | `string` | 新位置 `AGGREGATE:id`（F07 复合游标：本页末条位置；无变更回传入参/缺省） |
| `hasMore` | `boolean` | 是否还有更多变更 |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录
- `BIZ_AUTH_TOKEN_INVALID` — API token 无效或已过期，请在网站设置页重新签发

**备注**

lastCursor 为数值水位；lastPosition 为复合游标 AGGREGATE:id；本接口供本地离线模式同步消费。

## 个人 API token

### POST /api/auth/token/issue

签发个人 API token，明文只在本次响应显示一次。

- 鉴权：仅会话（请求头 X-Auth-Token）
- 出处：`server-node/src/platform/api-token.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `tokenName` | `string` | 是 | 非空；最长 50 字符 | 用途名（≤50） |
| `expiresDays` | `number` | 否 | 整数；最小 1；最大 365 | 有效天数（1~365，缺省 90；permanent=true 时忽略） |
| `permanent` | `boolean` | 否 | — | 永久 token（缺省 false；true 时 expires_at=null） |

**响应 data**

| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `tokenId` | `string` | — |
| `tokenName` | `string` | — |
| `token` | `string` | 明文 token（dlpat_+43 字符 base64url；仅签发回执出现一次） |
| `tokenPrefix` | `string` | 明文前 12 字符（列表回显用） |
| `expiresAt` | `string \| null` | 过期时刻（null=永久） |
| `createdTime` | `string \| null` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录

**备注**

仅会话可调用；有效期 1 到 365 天，默认 90 天，permanent=true 时永久有效；明文以 dlpat_ 开头。

### POST /api/auth/token/revoke

吊销个人 API token，立即生效且不可恢复。

- 鉴权：仅会话（请求头 X-Auth-Token）
- 出处：`server-node/src/platform/api-token.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `tokenId` | `string` | 是 | ID 格式：1 到 32 位，字母、数字、下划线、连字符 | — |

**响应 data**

无。

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录

**备注**

幂等；仅会话可调用；校验每次查库，吊销后无需等待缓存失效。

### POST /api/auth/token/list

分页列出个人 API token，只回显前缀不回显明文。

- 鉴权：仅会话（请求头 X-Auth-Token）
- 出处：`server-node/src/platform/api-token.controller.ts`

**请求体（application/json）**

| 字段 | 类型 | 必填 | 约束 | 说明 |
| ------ | ------ | ------ | ------ | ------ |
| `pageNum` | `number` | 否 | 整数；最小 1 | — |
| `pageSize` | `number` | 否 | 整数；最小 1；最大 100 | — |

**响应 data**

分页，行字段：
| 字段 | 类型 | 说明 |
| ------ | ------ | ------ |
| `tokenId` | `string` | — |
| `tokenName` | `string` | — |
| `tokenPrefix` | `string` | — |
| `createdTime` | `string \| null` | — |
| `expiresAt` | `string \| null` | — |
| `lastUsedAt` | `string \| null` | — |
| `status` | `ApiTokenStatus` | 派生展示值（ACTIVE/EXPIRED/REVOKED） |
| `operList` | `OperItem[]` | 操作列（revoke：status≠REVOKED） |
| `operList[].code` | `string` | — |
| `operList[].label` | `string` | — |
| `operList[].style` | `string` | — |

**可能的错误**

- `500` — 参数校验失败，msg 为首条校验消息
- `BIZ_AUTH_SESSION_EXPIRED` — 会话已过期，请重新登录

**备注**

仅会话可调用；status 为派生值 ACTIVE、EXPIRED 或 REVOKED；未吊销的行在 operList 中提供吊销操作。
