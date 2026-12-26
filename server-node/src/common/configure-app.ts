/**
 * 应用装配（ADR-020）：main.ts 与集成测试助手共用同一函数——测试管道即生产管道。
 *
 * 注册顺序即请求经过顺序：
 * 1. bodyParser 自管：agent-create content ≤2MB（env AGENT_CONTENT_MAX_MB）红线配套——
 *    express 缺省 100kb 会先于业务守卫 413，故限额 = content 上限 + 1MB 余量
 *    （instruction/信封开销），越界由 VersionAgentService 回 BIZ 错误（api-web-agent §3.2）；
 * 2. 响应压缩：Web 管理站改由本进程托管后，静态资源经网关透传；网关的 gzip_proxied
 *    只压缩带 no-cache 等头的反代响应，带哈希的长缓存资源不会被网关压缩，故在本进程压缩；
 * 3. 全局前缀 api：所有控制器（含 @Public 的 /files 文件流）一律挂在 /api/...，网关
 *    不再剥前缀——宝塔「反向代理」项目的默认生成物（整站原样反代）即可用，面板重写
 *    站点配置不再影响网站与 API（2026-12-26 事故的根治）；
 * 4. 全局校验管道：白名单剥离未知字段 + 类型变换（NR-10）；
 * 5. CORS：/api 类请求经网关同源无 CORS，但素材限时 URL 与导出下载 URL 是签发给
 *    客户端直连的绝对地址，文件流响应必须带 CORS 头才能被 fetch/<img> 消费；
 *    鉴权靠 token/HMAC，与源无关；
 * 6. 自托管 Web 管理站（WEB_DIST_DIR 设置时）：静态文件 + SPA 兜底，零服务端渲染
 *    （ADR-015/018 红线不变）。与本地管理站（local-core 的 HTTP 形态）同一套产物、
 *    同一套 /api 口径。
 */
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { Logger, ValidationPipe, type INestApplication } from '@nestjs/common';
import {
  json,
  static as expressStatic,
  urlencoded,
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import compression from 'compression';
import { agentContentMaxBytes } from '../version/version.agent-service';

/** 全局 API 前缀（ADR-020 常开；web 请求层 baseURL 与网关的 /api/ location 同值） */
export const API_PREFIX = 'api';

/** 自托管 Web 管理站的产物目录（绝对路径；设置即启用） */
export const ENV_WEB_DIST_DIR = 'WEB_DIST_DIR';

export interface ConfigureAppOptions {
  /** 覆盖 WEB_DIST_DIR（集成测试用）：缺省读 env；传 null 强制关闭 */
  webDistDir?: string | null;
}

export interface ConfigureAppResult {
  /** 实际生效的 web 产物目录；未设置或产物缺失时为 null */
  webDist: string | null;
}

export async function configureApp(
  app: INestApplication,
  options: ConfigureAppOptions = {},
): Promise<ConfigureAppResult> {
  const logger = new Logger('Bootstrap');
  const expressApp = app.getHttpAdapter().getInstance() as Express;

  expressApp.use(json({ limit: bodyLimit() }));
  expressApp.use(urlencoded({ extended: true, limit: bodyLimit() }));
  expressApp.use(compression());

  app.enableCors();
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const configured = options.webDistDir === undefined ? process.env[ENV_WEB_DIST_DIR] : options.webDistDir;
  const raw = configured?.trim();
  if (!raw) {
    return { webDist: null };
  }
  const webDist = resolve(raw);
  if (!existsSync(join(webDist, 'index.html'))) {
    logger.warn(`${ENV_WEB_DIST_DIR}=${webDist} 下没有 index.html，Web 管理站未自托管（先构建：cd web && pnpm build）`);
    return { webDist: null };
  }
  mountWeb(expressApp, webDist);
  return { webDist };
}

function bodyLimit(): string {
  return `${Math.ceil(agentContentMaxBytes() / 1024 / 1024) + 1}mb`;
}

/** 带扩展名的路径多半是缺失的静态文件——回 404，不回 HTML（否则坏掉的资源引用被掩盖） */
const LOOKS_LIKE_FILE = /\.[A-Za-z0-9]{1,8}$/;

/**
 * 挂载 Web 管理站静态产物。中间件先于 Nest 路由注册：/api 交给控制器，
 * 其余 GET/HEAD 要么命中静态文件，要么回 index.html 交给前端路由。
 */
function mountWeb(expressApp: Express, webDist: string): void {
  const indexFile = join(webDist, 'index.html');
  const isApiPath = (path: string): boolean => path === `/${API_PREFIX}` || path.startsWith(`/${API_PREFIX}/`);

  expressApp.use(
    expressStatic(webDist, {
      index: false,
      dotfiles: 'deny',
      setHeaders: (res: Response, filePath: string) => {
        // vite 产物在 assets/ 下且文件名含内容哈希 → 长缓存；入口 HTML 与未带哈希的 public 文件短缓存
        const immutable = relative(webDist, filePath).split(/[\\/]/)[0] === 'assets';
        res.setHeader(
          'Cache-Control',
          immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
        );
      },
    }),
  );
  expressApp.use((req: Request, res: Response, next: NextFunction) => {
    if (isApiPath(req.path) || (req.method !== 'GET' && req.method !== 'HEAD')) {
      next();
      return;
    }
    if (LOOKS_LIKE_FILE.test(req.path)) {
      res.status(404).end();
      return;
    }
    // 入口 HTML 不缓存：发布后首次打开即拿到新版本
    res.sendFile(indexFile, { cacheControl: false, headers: { 'Cache-Control': 'no-cache' } });
  });
}
