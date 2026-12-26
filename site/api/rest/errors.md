---
title: "错误码"
description: "REST 接口的统一响应信封、HTTP 状态码说明与全部业务错误码。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页说明 REST 接口的统一响应信封与全部业务错误码。

## 响应信封

所有 REST 接口返回如下结构的 JSON。成功时：

```json
{
  "status": true,
  "code": "0",
  "msg": "success",
  "data": {},
  "timestamp": 1766707200000
}
```

失败时：

```json
{
  "status": false,
  "code": "BIZ_AUTH_CREDENTIALS",
  "msg": "邮箱或密码错误",
  "data": null,
  "timestamp": 1766707200000
}
```

- `status`：是否成功
- `code`：成功为 `0`；业务失败为 `BIZ_*`；参数校验失败与未处理异常为 `500`
- `msg`：成功为 `success`；失败为错误提示语
- `data`：成功时的数据；失败为 `null`
- `timestamp`：服务端时间戳（毫秒）

## 为什么出错时 HTTP 状态码仍是 200

全局异常过滤器把业务异常、参数校验失败与未处理异常统一转换为上述响应信封，并以 HTTP 200 返回。因此调用方必须以 `status` 与 `code` 判断结果，HTTP 状态码不能说明调用是否成功。

## 参数校验与系统错误

- `code` 为 `500` 且 `msg` 为首条字段校验消息时，表示参数校验失败；没有字段信息时 `msg` 为 `参数错误`。
- 未处理异常（含非参数校验的 HTTP 异常）统一返回 `code` 为 `500`、`msg` 为 `系统繁忙，请稍后再试`。

## 错误码表

| 错误码 | 所属域 | 含义与处理 |
| ------ | ------ | ------ |
| `BIZ_AUTH_SESSION_EXPIRED` | 通用 | 会话已过期，请重新登录 |
| `BIZ_AUTH_TOKEN_INVALID` | 通用 | API token 无效或已过期，请在网站设置页重新签发 |
| `BIZ_AUTH_CREDENTIALS` | 账号 | 邮箱或密码错误 |
| `BIZ_AUTH_EMAIL_EXISTS` | 账号 | 邮箱已注册 |
| `BIZ_DECK_STATUS_FORBIDDEN` | 创作物 | 当前创作物状态不允许该操作 |
| `BIZ_DECK_NOT_FOUND` | 创作物 | 创作物不存在 |
| `BIZ_DECK_TASK_RUNNING` | 创作物 | 存在进行中的任务，请稍后再试 |
| `BIZ_DECK_OUTLINE_INVALID` | 创作物 | 大纲不合法或当前状态不可编辑 |
| `BIZ_VERSION_NOT_FOUND` | 版本 | 版本不存在 |
| `BIZ_VERSION_BRANCH_EXISTS` | 版本 | 分支名已存在 |
| `BIZ_VERSION_SAME_COMPARE` | 版本 | 不支持相同版本比较 |
| `BIZ_VERSION_TARGET_INVARIANCE` | 版本 | 定向调整产物越界，非目标内容须保持不变 |
| `BIZ_EXPORT_NOT_FINALIZED` | 导出 | 仅定稿版本可导出 |
| `BIZ_EXPORT_NOT_DOWNLOADABLE` | 导出 | 导出产物不可下载 |
| `BIZ_EXPORT_PPTX_UNSUPPORTED_TEMP` | 导出 | PPTX 导出暂为 beta 功能，请确认后重试 |
| `BIZ_EXPORT_UPLOAD_INVALID` | 导出 | 导出产物回传不合法 |
| `BIZ_ASSET_IN_USE` | 素材 | 素材被引用中，不可删除 |
| `BIZ_ASSET_TYPE_INVALID` | 素材 | 素材类型或格式不支持 |
| `BIZ_BRANDKIT_IS_DEFAULT` | 品牌规范 | 默认品牌规范不可删除 |
| `BIZ_BRANDKIT_LOGO_INVALID` | 品牌规范 | 品牌 Logo 素材无效或未启用 |
| `BIZ_PROMPT_PLACEHOLDER_SYNTAX` | 话术 | 话术占位符语法错误 |
| `500` | 通用（非业务码） | 参数校验失败（msg 为首条校验消息，无字段信息时为「参数错误」）或未处理异常（msg 为「系统繁忙，请稍后再试」） |
