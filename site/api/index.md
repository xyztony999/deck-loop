---
title: "API 参考"
description: "deck-loop API 参考概览：MCP 工具与 REST 端点的关系、鉴权、响应信封与分组入口。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

本页介绍 deck-loop 对外提供的两类接口：MCP 工具与 REST 端点。MCP 工具供 coding agent 在本地或远程模式下调用；REST 端点供 Web 管理站、远程模式的 MCP 客户端以及其他集成直接调用。两者操作同一套数据模型，远程模式下 MCP 工具会调用对应的 REST 端点，映射写在每个工具条目的「远程模式对应端点」一行。

内容 JSON 的写法见[内容契约](/api/content-contract.html)。本页与后续参考页由脚本生成，内容取自代码；适用于本地与远程两种使用模式。

## MCP 工具

共 32 个 MCP 工具，分 6 组：

- [创作物](/api/mcp/deck.html)：10 个
- [版本](/api/mcp/version.html)：6 个
- [素材](/api/mcp/asset.html)：2 个
- [品牌规范与话术](/api/mcp/asset.html)：7 个
- [导出与预览](/api/mcp/deliver.html)：3 个
- [连接与管理站](/api/mcp/connection.html)：4 个

MCP 鉴权：本地模式下无需鉴权，MCP 进程直接访问本地库；远程模式下由 MCP 客户端在请求头携带个人 API token（`X-Api-Token`），鉴权失败返回 `BIZ_AUTH_TOKEN_INVALID`。连接与管理站组的 4 个工具仅在市场包入口注册，其余工具在本地与远程模式下一致。远程不可达时返回工具错误 `DECK_LOOP_REMOTE_UNREACHABLE`，它不是业务错误码。

入口：[MCP 工具总表](/api/mcp/index.html)。

## REST 端点

共 56 个 REST 端点，分 5 个业务域：

- [账号、同步与个人 API token](/api/rest/auth.html)：8 个
- [创作物、字典与选择池](/api/rest/deck.html)：11 个
- [版本、agent 直写与字典](/api/rest/version.html)：7 个
- [导出、放映与字典](/api/rest/deliver.html)：9 个
- [素材、品牌规范、话术、选择池、字典与文件流](/api/rest/asset.html)：21 个

REST 鉴权方式：公开（无需凭证，注册与登录以及两个由签名或下载票据自证的文件端点）、仅会话（请求头 `X-Auth-Token`）、仅个人 API token（请求头 `X-Api-Token`）、会话或个人 API token（会话优先）。个人 API token 在 Web 管理站的设置页签发，也可通过浏览器授权流程签发（有效期 90 天）；同时携带会话与 token 时优先使用会话。

入口：[REST 端点总表](/api/rest/index.html)；错误码说明见[错误码](/api/rest/errors.html)。

## 响应信封与错误

REST 接口统一返回 `{ status, code, msg, data, timestamp }`。成功时 `status` 为 true、`code` 为 `0`、`msg` 为 `success`；业务失败时 `status` 为 false、`code` 为 `BIZ_*` 业务码、`msg` 为提示语；参数校验失败与未处理异常的 `code` 为 `500`。

HTTP 状态码恒为 200，即使发生业务错误或未处理异常也是 200；调用方须按 `status` 与 `code` 判断结果，不能只看 HTTP 状态码。信封示例、原因与全部错误码见[错误码](/api/rest/errors.html)。

本页生成依据：mcp-server 包版本 0.2.5、@deck-loop/core 包版本 3.1.0；接口以 main 分支代码为准。
