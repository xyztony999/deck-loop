---
title: "REST 端点总表"
description: "全部 REST 端点的方法与路径、鉴权方式与中文用途；路径均含 /api 前缀。"
generated: true
editLink: false
outline: [2, 3]
---
<!-- 由脚本生成，禁止手改。修改注释层或生成器后重新运行 pnpm gen:api。 -->

共 56 个 REST 端点，分 5 个业务域；路径均包含 `/api` 前缀。

鉴权方式包括公开、仅会话、仅个人 API token 与会话或个人 API token（会话优先）；响应信封与错误码见[错误码](/api/rest/errors.html)。

| 方法与路径 | 鉴权方式 | 中文用途 |
| ------ | ------ | ------ |
| `POST /api/auth/account/register` | 公开 | 注册账号，邮箱唯一，密码 8 到 64 位，昵称必填。 |
| `POST /api/auth/account/login` | 公开 | 邮箱密码登录，返回 30 天滑动会话 token 与同步游标。 |
| `POST /api/auth/account/logout` | 会话或个人 API token（会话优先） | 退出登录并撤销会话，未带 token 时撤销当前会话头。 |
| `POST /api/auth/account/profile` | 会话或个人 API token（会话优先） | 读取账户资料，传入昵称时更新昵称并滑动续期会话。 |
| `POST /api/auth/sync/pull` | 会话或个人 API token（会话优先） | 按游标增量拉取变更，单页最多 200 条。 |
| `POST /api/auth/token/issue` | 仅会话（请求头 X-Auth-Token） | 签发个人 API token，明文只在本次响应显示一次。 |
| `POST /api/auth/token/revoke` | 仅会话（请求头 X-Auth-Token） | 吊销个人 API token，立即生效且不可恢复。 |
| `POST /api/auth/token/list` | 仅会话（请求头 X-Auth-Token） | 分页列出个人 API token，只回显前缀不回显明文。 |
| `POST /api/deck/deck/list` | 会话或个人 API token（会话优先） | 分页查询创作物，支持名称、类型、状态、归档范围与创建时间筛选。 |
| `POST /api/deck/deck/save` | 会话或个人 API token（会话优先） | 新建或编辑创作物，deckId 为空表示新建。 |
| `POST /api/deck/deck/detail` | 会话或个人 API token（会话优先） | 查询创作物详情，可按开关加载统计与最近任务。 |
| `POST /api/deck/deck/archive` | 会话或个人 API token（会话优先） | 归档创作物，记录归档前状态。 |
| `POST /api/deck/deck/restore` | 会话或个人 API token（会话优先） | 恢复已归档创作物到归档前状态。 |
| `POST /api/deck/deck/delete` | 会话或个人 API token（会话优先） | 软删除已归档创作物。 |
| `POST /api/deck/deck/finalize` | 会话或个人 API token（会话优先） | 定稿创作物，锚定当前版本为定稿版本。 |
| `POST /api/deck/deck/unfinalize` | 会话或个人 API token（会话优先） | 解锁定稿，回到迭代中状态。 |
| `POST /api/deck/deck/outline-save` | 会话或个人 API token（会话优先） | 保存草稿状态的大纲，首版生成后只读。 |
| `POST /api/deck/dict/batch` | 会话或个人 API token（会话优先） | 批量查询创作物域枚举字典。 |
| `POST /api/deck/select/deck-list` | 会话或个人 API token（会话优先） | 查询创作物选择池，返回 value 与 label 选项。 |
| `POST /api/ver/version/agent-create` | 仅个人 API token（请求头 X-Api-Token） | agent 直写版本，是内容的唯一写入口，仅个人 API token。 |
| `POST /api/ver/version/tree` | 会话或个人 API token（会话优先） | 查询版本谱系树与分支列表。 |
| `POST /api/ver/version/detail` | 会话或个人 API token（会话优先） | 查询版本详情，返回完整 content 与指令快照。 |
| `POST /api/ver/version/compare` | 会话或个人 API token（会话优先） | 对比两个版本，返回逐页逐块差异。 |
| `POST /api/ver/version/rollback` | 会话或个人 API token（会话优先） | 回退版本指针到指定历史版本。 |
| `POST /api/ver/version/fork` | 会话或个人 API token（会话优先） | 从指定版本分叉出新的命名分支。 |
| `POST /api/ver/dict/batch` | 会话或个人 API token（会话优先） | 批量查询版本域枚举字典。 |
| `POST /api/deliver/export/submit` | 会话或个人 API token（会话优先） | 发起导出，创建排队中的导出任务并返回 exportId。 |
| `POST /api/deliver/export/list` | 会话或个人 API token（会话优先） | 分页查询导出记录，可按创作物、格式、状态与时间筛选。 |
| `POST /api/deliver/export/cancel` | 会话或个人 API token（会话优先） | 取消排队中的导出任务，终态时幂等返回。 |
| `POST /api/deliver/export/upload` | 会话或个人 API token（会话优先） | 回传导出产物，推进任务为已成功。 |
| `POST /api/deliver/export/fail` | 会话或个人 API token（会话优先） | 上报导出渲染失败，把任务推进为已失败。 |
| `POST /api/deliver/export/download-ticket` | 会话或个人 API token（会话优先） | 为已成功的导出记录换取限时下载地址。 |
| `GET /api/deliver/export/download` | 公开（凭证自证） | 凭下载票据下载导出文件流，附件名由服务端生成。 |
| `POST /api/deliver/present/data` | 会话或个人 API token（会话优先） | 获取定稿版本的放映数据，图片块注入素材限时地址。 |
| `POST /api/deliver/dict/batch` | 会话或个人 API token（会话优先） | 批量查询导出交付域枚举字典。 |
| `POST /api/asset/asset/list` | 会话或个人 API token（会话优先） | 分页查询素材，可按名称、分类、类型与状态筛选。 |
| `POST /api/asset/asset/upload` | 会话或个人 API token（会话优先） | 上传图片素材，按内容哈希查重与复活。 |
| `POST /api/asset/asset/save` | 会话或个人 API token（会话优先） | 编辑素材名称与分类。 |
| `POST /api/asset/asset/disable` | 会话或个人 API token（会话优先） | 停用素材，引用方仍可读取历史快照。 |
| `POST /api/asset/asset/enable` | 会话或个人 API token（会话优先） | 重新启用已停用的素材。 |
| `POST /api/asset/asset/delete` | 会话或个人 API token（会话优先） | 删除未被引用的素材。 |
| `POST /api/asset/asset/file-url` | 会话或个人 API token（会话优先） | 批量签发素材文件限时地址，单次最多 50 个。 |
| `POST /api/asset/brandkit/list` | 会话或个人 API token（会话优先） | 分页查询品牌规范，支持名称模糊搜索。 |
| `POST /api/asset/brandkit/save` | 会话或个人 API token（会话优先） | 新建或编辑品牌规范，设置色彩、字体与 Logo。 |
| `POST /api/asset/brandkit/delete` | 会话或个人 API token（会话优先） | 删除品牌规范，默认规范或被创作物引用时拒绝。 |
| `POST /api/asset/brandkit/set-default` | 会话或个人 API token（会话优先） | 设为默认品牌规范，单事务切换。 |
| `POST /api/asset/brandkit/provider-get` | 会话或个人 API token（会话优先） | 读取品牌规范详情，未命中时 data 为 null。 |
| `POST /api/asset/prompt/list` | 会话或个人 API token（会话优先） | 分页查询话术模板，可按标题内容与场景筛选。 |
| `POST /api/asset/prompt/save` | 会话或个人 API token（会话优先） | 新建或编辑话术模板，校验占位符语法。 |
| `POST /api/asset/prompt/delete` | 会话或个人 API token（会话优先） | 删除指定话术模板。 |
| `POST /api/asset/prompt/touch` | 会话或个人 API token（会话优先） | 话术模板使用计数加一。 |
| `POST /api/asset/select/asset-list` | 会话或个人 API token（会话优先） | 查询启用状态的素材选择池，返回选项数组。 |
| `POST /api/asset/select/brandkit-list` | 会话或个人 API token（会话优先） | 查询品牌规范选择池，返回选项数组。 |
| `POST /api/asset/select/prompt-list` | 会话或个人 API token（会话优先） | 查询话术模板选择池，返回选项数组。 |
| `POST /api/asset/dict/batch` | 会话或个人 API token（会话优先） | 批量查询素材域枚举字典。 |
| `GET /api/files/:userId/:name` | 公开（凭证自证） | 按限时签名地址读取素材文件流。 |
