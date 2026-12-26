# ADR-020 · Node 自托管 Web 管理站 + `/api` 全局前缀（2026-12-26）

- 状态：Accepted（用户裁决 2026-12-26：根治「面板重写站点配置致整站不可用」）
- 关联：ADR-018（Web 管理站 + `/api` 反代）、ADR-019（内嵌本地管理站 manage_open）、ADR-015（服务端零渲染）

## 背景

ADR-018 把 Web 管理站挂在 Nginx 上：静态根指向 web 构建目录、SPA 兜底、`/api/` 反代时
由 Nginx 剥掉前缀。这三件事全部写在站点配置文件的 `#PROXY-CONF` 段里，而这一段的
所有权在宝塔面板。

2026-12-26 事故：站点在面板里被重建为「反向代理」项目，面板按模板重写了这一段。
结果是整站流量原样转发给 Node——首页与 favicon 回的是 Node 的错误信封（异常过滤器对
未知路由也回 HTTP 200），所有 API 请求带着 `/api` 前缀打到 Node 的 `Cannot POST
/api/...`。整站实际不可用，探测全绿。手写段没有备份。

根因不是某条规则写错，而是**部署拓扑依赖一段面板随时可以重写的手写配置**。

## 决策

1. **`/api` 全局前缀常开**。`app.setGlobalPrefix('api')`，所有控制器（含 `@Public`
   的素材文件流 `/files`）一律挂在 `/api/...`。网关不再剥前缀。测试与本地开发同一口径。
2. **自托管静态站**。设置 `WEB_DIST_DIR`（web 构建产物绝对路径）时，Node 进程自己托管
   Web 管理站：静态文件 + SPA 兜底（非 `/api` 的 GET 一律回 `index.html`）。未设置时
   只有 API。只做静态文件服务，不做服务端渲染（ADR-015/018 红线不变）。与 ADR-019
   本地管理站（`createLocalCore` 的 HTTP 形态）是同一套产物、同一套路径口径。
3. **网关只做一件事**：把整站原样反代到 Node（`proxy_pass http://127.0.0.1:<port>;`，
   不带 URI、不写 root）。这正是宝塔「反向代理」项目的默认生成物，面板保存、重挂证书、
   修复面板、重建项目之后不需要人工再改配置。自建 Nginx 的人也可以自己托管静态文件，
   只反代 `location /api/`——同样不剥前缀。
4. **签发 URL**。`ASSET_URL_PUBLIC_BASE_URL=https://<域名>/api/files`；
   `EXPORT_DOWNLOAD_BASE_URL=https://<域名>/api`（不变）。
5. **发布与健康判定**。CD 同时构建并发布 `web/dist` 到服务器 web 目录（取消手工 scp）。
   健康判定两条，缺一不可：`POST /api/auth/account/login`（合法格式邮箱 + 错误密码）
   回 `BIZ_AUTH_CREDENTIALS`；自托管模式下 `GET /` 回 `<!doctype html>`。
6. **兼容影响**。直连 Node 的路径全部加 `/api`；web 的开发代理不再剥前缀；测试助手
   统一补前缀；`deploy.sh` 健康探测改路径。对外 URL（`https://<域名>/api/...`）不变。

## 后果

- 面板重写站点配置之后，只要「整站反代到 Node」这条规则还在，网站与 API 就都可用。
- 新的失败形态是面板把反代规则清空（站点库里 `proxy_info` 为空时可能生成空的
  `#PROXY-CONF` 段）。第 5 条的两条健康判定能立即发现。
- 旧拓扑（Nginx 剥前缀反代）不再受支持：升级到本 ADR 之后必须把 `proxy_pass` 的
  尾斜杠去掉、`ASSET_URL_PUBLIC_BASE_URL` 改到 `/api/files`。
- `WEB_DIST_DIR` 未设置而网关又把整站转给 Node 时，首页会回错误信封——这是配置不全，
  启动日志给出提示。

## 实施

- `server-node/src/common/configure-app.ts`：body 限额、全局校验管道、CORS、全局前缀、
  自托管静态站，`main.ts` 与测试助手共用同一函数（测试管道即生产管道）。
- `server-node/test/self-hosted-web.spec.ts`：前缀、静态文件、SPA 兜底、非 `/api` 不落到
  控制器。
- `web/vite.config.ts`：开发代理直传 `/api`。
- `deploy/baota/deploy.sh`：解包 web 产物 + 双健康判定。
- `.github/workflows/deploy-baota.yml`：构建并上传 web 产物。
- `deploy/nginx-deck-loop.conf`、`deploy/README-node.md`、`deploy/deck-loop.env.example`：
  按第 3、4 条改写。
