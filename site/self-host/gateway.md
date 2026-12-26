---
title: 网关与域名
description: 两种网关拓扑（整站原样反代 / 只反代 /api/）、宝塔反向代理配置、Nginx 样例、HTTPS 与请求体上限。
outline: [2, 3]
---

# 网关与域名

网关只负责把请求转发到 Node 进程，不做路径改写。本页给出两种可用拓扑、对应的宝塔或 Nginx 配置、HTTPS 与请求体上限，以及旧拓扑升级时必须修改的内容。

<p class="dl-meta">适用对象：自部署者 · 内容依据：取自仓库文档（<code>deploy/nginx-deck-loop.conf</code>、<code>deploy/README-node.md</code>、<code>server-node/src/common/configure-app.ts</code>）</p>

## 两种拓扑

| 拓扑 | 网关做什么 | Node 做什么 | 说明 |
|------|-----------|-------------|------|
| A 整站原样反代（推荐） | 把整站请求原样转发到 Node，不剥前缀、不写静态根 | 设置 `WEB_DIST_DIR` 后托管 Web 管理站；`/api/**` 走控制器 | 宝塔「反向代理」项目的默认生成物，面板重写配置后不需要人工再改 |
| B Nginx 自管静态文件 | 自己托管 web 构建产物，只把 `/api/` 反代到 Node（不剥前缀） | 不设置 `WEB_DIST_DIR`，只提供 `/api/**` | 需要手写静态根、SPA 兜底与 `/api/` 反代 |

## 拓扑 A：整站原样反代

宝塔操作：网站 → 添加站点，项目类型选「反向代理」；或在站点设置 → 反向代理 → 添加。目标 URL 填 `http://127.0.0.1:18080`，不要加尾斜杠，也不要在目标里写路径。

等价的 Nginx 配置形如：

```nginx
server {
    listen 443 ssl;
    server_name 你的域名;
    # 证书文件路径按面板签发或 certbot 生成的位置填写
    ssl_certificate /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;
    client_max_body_size 60m;

    location ^~ / {
        proxy_pass http://127.0.0.1:18080;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 600s;
    }
}
```

::: warning 注意

`proxy_pass` 后面不要写尾斜杠或任何路径。带 URI 的 `proxy_pass` 会改写请求路径，`/api/...` 到服务端就对不上，表现为所有接口返回「系统繁忙，请稍后再试」。

:::

## 拓扑 B：Nginx 自管静态文件

不设置 `WEB_DIST_DIR` 时，可以由 Nginx 直接托管 web 构建产物，只把 `/api/` 反代到 Node；`/api/files` 与导出下载同样走 `/api/`，反代同样不剥前缀：

```nginx
server {
    listen 443 ssl;
    server_name 你的域名;
    # 证书文件路径按面板签发或 certbot 生成的位置填写
    ssl_certificate /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;

    root /www/wwwroot/deck-loop-web;
    index index.html;
    client_max_body_size 60m;

    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:18080;
        proxy_http_version 1.1;
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 600s;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

启用 `WEB_DIST_DIR` 由 Node 托管静态文件后，不需要拓扑 B 的静态段，使用拓扑 A 即可。

## 请求体上限

网关需要设置 `client_max_body_size 60m`。素材上传单个不超过 10MB；导出产物回传默认上限为 50MB（`EXPORT_ARTIFACT_MAX_MB`），60MB 为两者留出余量。如果把 `EXPORT_ARTIFACT_MAX_MB` 调大，需要同步调大网关的请求体上限。

## HTTPS 与域名与端口

- 单域名同源：Web 管理站、REST 接口、`/api/files` 与导出下载都在同一个域名下；插件里填写的 API 基址为 `https://你的域名/api`。
- 证书由宝塔面板或 certbot 签发；开启 HTTP 跳转 HTTPS，对外只开 443 端口。
- 服务端设置 `HOST=127.0.0.1` 与 `PORT=18080`，Node 只被网关访问；PostgreSQL 与 Node 端口不要对公网开放。

## 旧拓扑升级与禁止项

::: danger 危险

- 不要在网关层剥 `/api` 前缀，也不要使用「Nginx 静态根 + `/api/` 剥前缀反代」的旧写法；旧拓扑不再受支持。
- 不要在 `proxy_pass` 里写尾斜杠或路径。
- 不要给站点写一个空目录的 `root` 并期望首页正常；整站反代时首页由 Node 根据 `WEB_DIST_DIR` 返回 HTML 或错误信封。

:::

从旧拓扑升级到整站原样反代时，需要同时完成：

1. 去掉 `proxy_pass` 的后缀（不再剥前缀），改为 `proxy_pass http://127.0.0.1:18080;`，并去掉旧的手写静态根与 SPA 兜底段。
2. 设置 `WEB_DIST_DIR=/www/wwwroot/deck-loop-web`，确认目录下存在 `index.html`。
3. 把 `ASSET_URL_PUBLIC_BASE_URL` 改为 `https://你的域名/api/files`，`EXPORT_DOWNLOAD_BASE_URL` 保持 `https://你的域名/api`。
4. 重启 Node 进程，并按下页的两条健康判定重新验证。

## 下一步

- [验证与运维](/self-host/operations.html)
- [数据库与服务端](/self-host/server.html)
