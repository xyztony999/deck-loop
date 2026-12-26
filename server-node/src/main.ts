import 'reflect-metadata';
// 副作用导入必须在 AppModule 之前：app.module 顶层即读 process.env
// （TypeOrmModule.forRoot），import 求值先于本文件任何语句（见 load-env.ts 头注）
import './load-env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { API_PREFIX, configureApp } from './common/configure-app';

/** 默认端口 8080（本地开发；宝塔部署 .env PORT=18080） */
const DEFAULT_PORT = 8080;

export async function bootstrap(): Promise<void> {
  // bodyParser:false——body 限额在 configureApp 内按 agent 载荷红线设定
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  // 装配（前缀/管道/CORS/自托管 web）与集成测试共用同一函数（ADR-020）
  const { webDist } = await configureApp(app);

  // 优雅停机（SIGTERM/SIGINT 时关闭 PG 连接池等资源）
  app.enableShutdownHooks();

  const parsedPort = Number.parseInt(process.env.PORT ?? '', 10);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;
  // 绑定地址可收窄（宝塔部署设 HOST=127.0.0.1，仅 Nginx 反代可达；
  // 默认 0.0.0.0 保持本地开发行为）
  const host = process.env.HOST && process.env.HOST !== '' ? process.env.HOST : '0.0.0.0';

  await app.listen(port, host);
  const web = webDist
    ? `Web 管理站自托管（${webDist}）`
    : 'Web 管理站未自托管（WEB_DIST_DIR 未设置——网关需自行托管 web 静态站，或只反代 /api/）';
  Logger.log(`deck-loop-core 监听 ${host}:${port}；API 前缀 /${API_PREFIX}；${web}`, 'Bootstrap');
}

void bootstrap();
