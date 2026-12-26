/**
 * 自托管 Web 管理站 + /api 全局前缀集成测试（ADR-020）。
 *
 * 覆盖：
 * - WEB_DIST_DIR 指向有效产物时本进程托管 Web 管理站——根路径与深链回 index.html
 *   （SPA 兜底，禁缓存）、带哈希的静态资源原样返回并长缓存、未带哈希的 public 文件
 *   短缓存、带扩展名的缺失路径回 404 而不是 HTML、非 GET 不落到静态站、/api 下的
 *   未知路径交给控制器（错误信封）、响应按 Accept-Encoding 压缩；
 * - API 走 /api 前缀且触库（错误密码登录回 BIZ_AUTH_CREDENTIALS）；不带前缀的旧路径
 *   不再命中控制器；
 * - WEB_DIST_DIR 未设置或产物缺失时只有 API（首页回错误信封）。
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// 裸 supertest：本 spec 验证的就是原始路径（静态站路径不带 /api，旧路径不带前缀要失效），
// 不能用会自动补前缀的 apiRequest
import request from 'supertest';
import { TestContext, bizFail } from './helpers/testing-app';

const INDEX_HTML = '<!doctype html><html><body>deck-loop-web-smoke</body></html>';
/** 超过 compression 的缺省阈值（1kb），确保命中压缩 */
const HASHED_JS = `console.log("deck-loop-web-smoke");${' '.repeat(2048)}`;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const LOGIN_BODY = { email: 'selfhost@check.local', password: 'wrong-password' };

describe('自托管 Web 管理站（ADR-020）', () => {
  let ctx: TestContext;
  let webDist: string;

  beforeAll(async () => {
    webDist = mkdtempSync(join(tmpdir(), 'deck-loop-web-'));
    mkdirSync(join(webDist, 'assets'));
    writeFileSync(join(webDist, 'index.html'), INDEX_HTML);
    writeFileSync(join(webDist, 'assets', 'index-abc123.js'), HASHED_JS);
    writeFileSync(join(webDist, 'favicon.png'), PNG_MAGIC);
    ctx = await TestContext.create({ webDistDir: webDist });
  });

  afterAll(async () => {
    await ctx.close();
    rmSync(webDist, { recursive: true, force: true });
  });

  it('根路径与深链回 index.html（SPA 兜底，禁缓存）', async () => {
    for (const path of ['/', '/deck/abc?x=1', '/settings']) {
      const res = await request(ctx.server as never).get(path);
      expect(res.status).toBe(200);
      expect(String(res.headers['content-type'])).toContain('text/html');
      expect(res.headers['cache-control']).toBe('no-cache');
      expect(res.text).toBe(INDEX_HTML);
    }
  });

  it('带哈希的静态资源原样返回并长缓存', async () => {
    const res = await request(ctx.server as never).get('/assets/index-abc123.js');
    expect(res.status).toBe(200);
    expect(String(res.headers['content-type'])).toContain('javascript');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(res.text).toBe(HASHED_JS);
  });

  it('未带哈希的 public 文件短缓存', async () => {
    const res = await request(ctx.server as never).get('/favicon.png').buffer(true).parse(sameAsAssetFilesParser as never);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('public, max-age=3600');
    expect(Buffer.from(res.body).equals(PNG_MAGIC)).toBe(true);
  });

  it('带扩展名的缺失路径回 404 而不是 HTML', async () => {
    const res = await request(ctx.server as never).get('/assets/missing.js');
    expect(res.status).toBe(404);
  });

  it('非 GET 不落到静态站', async () => {
    const res = await request(ctx.server as never).post('/deck/abc').send({});
    expect(res.status).toBe(200); // 全局过滤器统一 200 信封
    expect(res.body.status).toBe(false);
  });

  it('/api 下的未知路径交给控制器（错误信封，不是 HTML）', async () => {
    const res = await request(ctx.server as never).get('/api/no-such-route');
    expect(String(res.headers['content-type'])).toContain('application/json');
    expect(res.body.status).toBe(false);
  });

  it('响应按 Accept-Encoding 压缩', async () => {
    const res = await request(ctx.server as never).get('/assets/index-abc123.js');
    expect(res.headers['content-encoding']).toBe('gzip');
    // superagent 自动解压：解压后字节与源文件一致
    expect(res.text).toBe(HASHED_JS);
  });

  it('API 走 /api 前缀且触库', async () => {
    const res = await request(ctx.server as never).post('/api/auth/account/login').send(LOGIN_BODY);
    bizFail(res.body, 'BIZ_AUTH_CREDENTIALS', '自托管模式下的登录');
  });

  it('不带前缀的旧路径不再命中控制器', async () => {
    const res = await request(ctx.server as never).post('/auth/account/login').send(LOGIN_BODY);
    expect(res.body.status).toBe(false);
    expect(String(res.body.code)).not.toBe('BIZ_AUTH_CREDENTIALS');
  });
});

describe('未自托管时只有 API（ADR-020）', () => {
  it('WEB_DIST_DIR 指向的目录没有 index.html：不挂静态站，API 照常', async () => {
    const ctx = await TestContext.create({
      webDistDir: join(mkdtempSync(join(tmpdir(), 'deck-loop-empty-')), 'no-dist'),
    });
    try {
      const home = await request(ctx.server as never).get('/');
      expect(String(home.headers['content-type'])).toContain('application/json');
      expect(home.body.status).toBe(false);

      const login = await request(ctx.server as never).post('/api/auth/account/login').send(LOGIN_BODY);
      bizFail(login.body, 'BIZ_AUTH_CREDENTIALS', '产物缺失时的登录');
    } finally {
      await ctx.close();
    }
  });

  it('WEB_DIST_DIR 未设置：首页回错误信封', async () => {
    const ctx = await TestContext.create();
    try {
      const res = await request(ctx.server as never).get('/');
      expect(String(res.headers['content-type'])).toContain('application/json');
      expect(res.body.status).toBe(false);
    } finally {
      await ctx.close();
    }
  });
});

/** 与 asset-files.spec 同款：二进制原样收集（superagent 对 image/* 默认无解析器） */
function sameAsAssetFilesParser(
  res: NodeJS.ReadableStream,
  cb: (err: Error | null, body?: Buffer) => void,
): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
}
