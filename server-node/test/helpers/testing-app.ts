/**
 * 集成测试基建（v1 BaseTest/TestFixtures 的 TS 平移 + v3 会话形态适配）。
 *
 * - 全管道 HTTP：Test.createTestingModule(AppModule) → createNestApplication，
 *   装配走与 main.ts 同一个 configureApp（ADR-020：body 限额 / 全局前缀 api /
 *   ValidationPipe / CORS / 自托管 web 同口径），supertest 走真实 Express 管道
 *   （AuthGuard/ValidationPipe/BizExceptionFilter 全经过）；
 * - 请求路径：业务用例仍写控制器路径（/deck/deck/list），助手经 apiPath 自动补 /api
 *   前缀；需要裸 supertest 的用例 import { apiRequest as request } 同样自动补前缀；
 * - 会话：v3 鉴权为 X-Auth-Token（platform SessionTokenService）——先注册再登录，
 *   accountId 即业务 userId（token 校验返回 userId=accountId）；
 * - 数据隔离：每用例自建数据（唯一 email/accountId/deckId），不依赖执行顺序；
 * - 版本铺底（deck/version/deliver 域）：经 VersionArchiveService#createVersionFromTask
 *   ——与 generation 成功回调同款领域写路径（回调线程无会话语境，服务直调），
 *   首版 DRAFT→ITERATING 经 DeckDomainService#onFirstVersionCreated（回调链同款编排）。
 */
import { Test } from '@nestjs/testing';
import request, { type Test as SupertestTest } from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { newDb, DataType } from 'pg-mem';
import { AppModule } from '../../src/app.module';
import { ALL_ENTITIES } from '../../src/common/typeorm-config';
import { API_PREFIX, configureApp } from '../../src/common/configure-app';
import { DeckDomainService } from '../../src/deck/deck.domain-service';
import { VersionArchiveService } from '../../src/version/version.archive-service';
import { VersionArchiveCommand } from '../../src/version/version.dto';

/**
 * pg-mem 内存 PostgreSQL（ADR-016 测试基建）：每 TestContext 独立建库 +
 * synchronize=true 建表，覆盖 AppModule 的 DataSource provider（forRoot 不再连真实 PG）。
 * pg-mem 原生函数极少，TypeORM 初始化/同步所需函数在此注册。
 */
/**
 * 禁用 pg-mem 表达式构建缓存（仅测试环境，幂等）。
 *
 * pg-mem 3.x 用 lru-cache 缓存「参数占位符 → 类型化值」的构建结果（index.js _buildValue）。
 * 同一 SQL 首次执行时按当次绑定值推断参数类型并缓存，后续不同语义复用该缓存会误判
 * （实测：`delete_sign=$1[0] AND deck_id=$2[雪花串]` 首查恒假返回 0 行，重查即正确）。
 * 将 lru-cache 的 get 置空使缓存失效→每次重新构建，消除首查误判。真实 PG 无此问题。
 */
let pgMemCacheDisabled = false;
function disablePgMemBuildCache(): void {
  if (pgMemCacheDisabled) {
    return;
  }
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { createRequire } = require('module') as typeof import('module');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const path = require('path') as typeof import('path');
  const pgmemDir = path.dirname(require.resolve('pg-mem'));
  const req = createRequire(path.join(pgmemDir, 'index.js'));
  const L = req('lru-cache') as { default?: { prototype: { get: unknown } } };
  const Ctor = (L.default ?? L) as { prototype: { get: () => unknown } };
  Ctor.prototype.get = () => undefined;
  pgMemCacheDisabled = true;
}

export async function createTestDataSource(): Promise<DataSource> {
  disablePgMemBuildCache();
  const db = newDb();
  db.public.registerFunction({ name: 'version', returns: DataType.text, implementation: () => 'PostgreSQL 14.0 (pg-mem)' });
  db.public.registerFunction({ name: 'current_database', returns: DataType.text, implementation: () => 'deck_loop' });
  db.public.registerFunction({ name: 'current_schema', returns: DataType.text, implementation: () => 'public' });
  db.public.registerFunction({
    name: 'current_setting',
    returns: DataType.text,
    args: [DataType.text],
    implementation: (k: string) => (k === 'server_version_num' ? '140000' : ''),
  });
  const dataSource = await db.adapters.createTypeormDataSource({
    type: 'postgres',
    entities: ALL_ENTITIES,
    synchronize: true,
  });
  await dataSource.initialize();
  return dataSource;
}

/* ------------------------------------------------------------------ */
/* 会话                                                                */
/* ------------------------------------------------------------------ */

export interface Session {
  /** accountId（=业务 userId：SessionTokenService.verify 返回 userId=accountId） */
  userId: string;
  token: string;
  email: string;
}

/** 测试账号统一口令（合成夹具非真实凭据；可经 DECK_TEST_PASSWORD 覆盖，8~64 位注册约束） */
export const TEST_PASSWORD = process.env.DECK_TEST_PASSWORD ?? 'passw0rd!';

/** 登录失败用例口令（合成夹具；与 TEST_PASSWORD 不同即可） */
export const WRONG_PASSWORD = process.env.DECK_TEST_WRONG_PASSWORD ?? 'wrong-pass';

let userSeq = 0;

/** 每用例唯一 userId/email（数据隔离，v1 uniqueUserId 对齐） */
export function uniqueTag(prefix: string): string {
  userSeq += 1;
  return `${prefix}-${process.pid.toString(36)}-${Date.now().toString(36)}-${userSeq}`;
}

/* ------------------------------------------------------------------ */
/* 应用上下文                                                          */
/* ------------------------------------------------------------------ */

export class TestContext {
  private constructor(
    readonly app: INestApplication,
    readonly server: unknown,
    private readonly ds: DataSource,
  ) {}

  /** 启动完整 Nest 应用（装配与 main.ts 同一函数），不监听端口 */
  static async create(options: { webDistDir?: string } = {}): Promise<TestContext> {
    const dataSource = await createTestDataSource();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DataSource)
      .useValue(dataSource)
      .compile();
    const app = moduleRef.createNestApplication({ bodyParser: false });
    // 与 main.ts 同一装配函数（ADR-020）：body 限额、/api 前缀、校验管道、CORS、
    // 自托管 web（webDistDir 传入时启用，覆盖 env）——测试管道即生产管道
    await configureApp(app, options.webDistDir === undefined ? {} : { webDistDir: options.webDistDir });
    await app.init();
    return new TestContext(app, app.getHttpServer(), dataSource);
  }

  /** 进程内服务获取（夹具/直调场景） */
  get<T>(tokenOrClass: abstract new (...args: never[]) => T): T {
    return this.app.get<T>(tokenOrClass, { strict: false });
  }

  /** TypeORM DataSource（直查铺底/断言用；ADR-016 替代 mongoose connection） */
  dataSource(): DataSource {
    return this.ds;
  }

  /** 注册 + 登录 → 会话（业务数据以 accountId 为 userId） */
  async newSession(prefix = 'u'): Promise<Session> {
    const email = `${uniqueTag(prefix)}@test.local`;
    const registered = await postPublic(this, 'register', {
      email,
      password: TEST_PASSWORD,
      nickname: `tester-${prefix}`,
    });
    const userId = okData(registered, '注册').accountId;
    const login = okData(
      await postPublic(this, 'login', { email, password: TEST_PASSWORD }),
      '登录',
    );
    return { userId, token: login.token, email };
  }

  async close(): Promise<void> {
    await this.app.close();
  }
}

/* ------------------------------------------------------------------ */
/* HTTP 助手（Result 断言口径与 v1 assertOkData/assertBizError 对齐）     */
/* ------------------------------------------------------------------ */

/** 业务成功断言：status=true / code=0，返回 data（v1 assertOkData 对齐） */
export function okData(body: unknown, scene: string): any {
  expect(body).toBeDefined();
  const result = body as { status?: unknown; code?: unknown; data?: unknown };
  expect(result.status).toBe(true);
  expect(String(result.code)).toBe('0');
  return result.data;
}

/** 业务失败断言：status=false 且 code=期望错误码，返回 msg */
export function bizFail(body: unknown, expectedCode: string, scene: string): string {
  const result = body as { status?: unknown; code?: unknown; msg?: unknown };
  expect(result.status).toBe(false);
  expect(String(result.code)).toBe(expectedCode);
  return String(result.msg ?? '');
}

/** 「无值」断言：null/undefined/空串/字段缺席均视为空（v1 assertBlankNode 对齐） */
export function expectBlank(value: unknown, scene: string): void {
  const blank =
    value === null ||
    value === undefined ||
    (typeof value === 'string' && value.trim().length === 0);
  expect(blank).toBe(true);
}

/** POST JSON（带会话头），HTTP 200 + 解析后的 Result 树（不断言业务 status） */
export async function postJson(
  ctx: TestContext,
  session: Session,
  path: string,
  body: unknown,
): Promise<unknown> {
  assertRelativePath(path);
  const res = await request(ctx.server as never)
    .post(apiPath(path))
    .set('x-auth-token', session.token)
    .send(body ?? {});
  expect(res.status).toBe(200);
  return res.body;
}

/** 相对路径守卫：仅允许应用内路径，杜绝绝对 URL / 越权主机（防 SSRF 约束） */
function assertRelativePath(path: string): void {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`测试助手仅接受应用内相对路径: ${path}`);
  }
}

/** 控制器路径补全局前缀（ADR-020：/api 常开）；已是 /api 或 /api/... 的原样返回 */
export function apiPath(path: string): string {
  return path === `/${API_PREFIX}` || path.startsWith(`/${API_PREFIX}/`)
    ? path
    : `/${API_PREFIX}${path}`;
}

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

/**
 * supertest 封装：get/post 等的应用内路径自动补 /api 前缀，其余用法与裸 supertest 一致。
 * 需要裸调用（multipart 上传、文件流 GET）的用例：
 *   import { apiRequest as request } from './helpers/testing-app';
 */
export function apiRequest(server: unknown): Record<HttpMethod, (path: string) => SupertestTest> {
  const agent = request(server as never);
  const send = (method: HttpMethod) => (path: string) => agent[method](apiPath(path));
  return {
    get: send('get'),
    post: send('post'),
    put: send('put'),
    patch: send('patch'),
    delete: send('delete'),
  };
}

/** @Public 端点路由白名单（编译期键约束：不接受任意 URL 字符串） */
const PUBLIC_ROUTES = {
  register: '/auth/account/register',
  login: '/auth/account/login',
} as const;

/** POST JSON（匿名，@Public 端点；路由仅限白名单键） */
export async function postPublic(
  ctx: TestContext,
  route: keyof typeof PUBLIC_ROUTES,
  body: unknown,
): Promise<unknown> {
  const res = await request(ctx.server as never)
    .post(apiPath(PUBLIC_ROUTES[route]))
    .send(body ?? {});
  expect(res.status).toBe(200);
  return res.body;
}

/* ------------------------------------------------------------------ */
/* 个人 API token 助手（ADR-018 双凭证；agent-create 仅 token）           */
/* ------------------------------------------------------------------ */

/** 签发个人 token（会话守卫；返回签发回执——明文仅此一次） */
export async function issueToken(
  ctx: TestContext,
  session: Session,
  ao: Record<string, unknown> = { tokenName: '测试 token' },
): Promise<{ tokenId: string; token: string; tokenPrefix: string; expiresAt: string | null }> {
  return okData(await postJson(ctx, session, '/auth/token/issue', ao), '签发 token');
}

/** POST JSON（X-Api-Token 个人 token 凭证；双凭证回落/agent-create 专用） */
export async function postWithToken(
  ctx: TestContext,
  token: string,
  path: string,
  body: unknown,
): Promise<unknown> {
  assertRelativePath(path);
  const res = await request(ctx.server as never)
    .post(apiPath(path))
    .set('x-api-token', token)
    .send(body ?? {});
  expect(res.status).toBe(200);
  return res.body;
}

/* ------------------------------------------------------------------ */
/* 异步等待助手（v1 awaitExportTerminal 对齐）                            */
/* ------------------------------------------------------------------ */

const EXPORT_TERMINAL = ['SUCCEEDED', 'FAILED', 'CANCELLED'];

/** 轮询导出行至终态（经 /deliver/export/list 单条筛出） */
export async function awaitExportTerminal(
  ctx: TestContext,
  session: Session,
  exportId: string,
  timeoutMillis = 20_000,
): Promise<any> {
  const deadline = Date.now() + timeoutMillis;
  let row: any = null;
  while (Date.now() < deadline) {
    const data = okData(
      await postJson(ctx, session, '/deliver/export/list', { pageNum: 1, pageSize: 50 }),
      '导出列表轮询',
    );
    for (const record of data.records ?? []) {
      if (String(record.exportId) === String(exportId)) {
        row = record;
        if (EXPORT_TERMINAL.includes(record.exportStatus)) {
          return row;
        }
        break;
      }
    }
    await sleep(100);
  }
  return row;
}

/** 轮询直到谓词为真（默认间隔 100ms；超时抛错） */
export async function awaitUntil(
  condition: () => Promise<boolean> | boolean,
  timeoutMillis: number,
  waitingFor: string,
): Promise<void> {
  const deadline = Date.now() + timeoutMillis;
  while (Date.now() < deadline) {
    if (await condition()) {
      return;
    }
    await sleep(100);
  }
  throw new Error(`等待超时: ${waitingFor}`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ------------------------------------------------------------------ */
/* 铺底夹具（deck/版本种子，v1 TestFixtures 对齐）                       */
/* ------------------------------------------------------------------ */

let seedSeq = 0;

/** 建 deck（DRAFT，经 /deck/deck/save 正常 HTTP 写路径） */
export async function createDeck(
  ctx: TestContext,
  session: Session,
  namePrefix = '测试创作物',
): Promise<string> {
  seedSeq += 1;
  const saved = okData(
    await postJson(ctx, session, '/deck/deck/save', {
      deckName: `${namePrefix}-${seedSeq}`,
      deckType: 'DECK',
      topic: `测试主题-${seedSeq}`,
    }),
    '新建 deck',
  );
  return saved.deckId;
}

/**
 * 在 deck 上留档一个版本（VersionArchiveService#createVersionFromTask，
 * generation 成功回调同款领域写路径，同步执行）。
 * DRAFT 首版后再留档需先 toIterating（movePointer 状态守卫）。
 */
export async function archiveVersion(
  ctx: TestContext,
  deckId: string,
  userId: string,
  content: Record<string, unknown>,
): Promise<{ versionId: string; versionSeq: number }> {
  const archiveService = ctx.get(VersionArchiveService);
  const command = new VersionArchiveCommand();
  command.deckId = deckId;
  command.userId = userId;
  command.taskId = `seed-task-${Date.now().toString(36)}-${(seedSeq += 1)}`;
  command.sourceType = 'FULL_GENERATE';
  command.instructionSnapshot = { topic: 'seed', instruction: 'seed' };
  command.content = content;
  return archiveService.createVersionFromTask(command);
}

/** DRAFT → ITERATING（回调链首版状态编排同款） */
export async function toIterating(ctx: TestContext, deckId: string, userId: string): Promise<void> {
  await ctx.get(DeckDomainService).onFirstVersionCreated(deckId, userId);
}

/**
 * 铺底历史任务行（ADR-018：dl_generation_task 停写——网关时代遗留形态直插，
 * 供 TASK 历史只读扫描/进行中任务守卫/withLatestTask 历史审计读测试）。
 */
export async function seedHistoricalTask(
  ctx: TestContext,
  deckId: string,
  userId: string,
  taskStatus = 'SUCCEEDED',
  taskType = 'FULL_GENERATE',
): Promise<string> {
  const taskId = `hist-${Date.now().toString(36)}-${(seedSeq += 1)}`;
  const now = new Date();
  await ctx.dataSource().query(
    `INSERT INTO dl_generation_task
      (task_id, task_code, deck_id, user_id, task_type, task_status, instruction_snapshot,
       channel_code, model_code,
       data_version, delete_sign, created_by, created_name, created_time, updated_by, updated_name, updated_time)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,0,$10,$10,$11,$10,$10,$11)`,
    [
      taskId,
      `GT${Date.now().toString(36)}${seedSeq}`,
      deckId,
      userId,
      taskType,
      taskStatus,
      JSON.stringify({ topic: '历史任务' }),
      'MOCK',
      'MOCK-LITE',
      userId,
      now,
    ],
  );
  return taskId;
}

/* ------------------------------------------------------------------ */
/* 版本内容构造（pageId/blockId 契约字段，api-version §4.1）             */
/* ------------------------------------------------------------------ */

/** 单页文本版本内容 */
export function textPageContent(
  pageId: string,
  blockId: string,
  text: string,
): Record<string, unknown> {
  return {
    pages: [
      {
        pageId,
        title: `第${pageId}页`,
        blocks: [{ blockId, blockType: 'TEXT', text }],
      },
    ],
  };
}

/** 双页内容（compare NEW/REMOVED 场景） */
export function twoPageContent(pageId1: string, pageId2: string): Record<string, unknown> {
  return {
    pages: [
      { pageId: pageId1, title: '页一', blocks: [] },
      { pageId: pageId2, title: '页二', blocks: [] },
    ],
  };
}

/** 图片引用版本内容（INV-18 引用计数输入） */
export function imageRefContent(
  pageId: string,
  assetId: string,
): Record<string, unknown> {
  return {
    pages: [
      {
        pageId,
        title: '图片页',
        blocks: [{ blockId: 'b-img', blockType: 'IMAGE', assetId }],
      },
    ],
  };
}

/** 单页 TEXT+IMAGE 双块内容（adjust 作用域铺底，v1 iteratingDeckWithBaseVersion 对齐） */
export function textAndImageBlockContent(): Record<string, unknown> {
  return {
    pages: [
      {
        pageId: 'p1',
        title: '首页',
        blocks: [
          { blockId: 'b-text', blockType: 'TEXT', text: 'hello' },
          { blockId: 'b-img', blockType: 'IMAGE', assetId: 'a-none' },
        ],
      },
    ],
  };
}
