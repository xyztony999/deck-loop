#!/usr/bin/env bash
# Deck-Loop — 宝塔生产部署（产物模式：构建在 CI runner 完成，服务器只解包+重启）
# 前置：/tmp/deck-loop-deploy/deck-node-bundle.tgz 已就位（deploy-baota.yml 构建+scp）。
# 教训（2026-10-20）：1.6GB 服务器扛不住 pnpm 全量 install+tsc 的内存峰值（OOM 僵死），
# 服务器端构建永久移除；管理权归宝塔（vhost/scripts/deck_loop.sh 启动脚本）。
# ADR-020（2026-12-26）：web 管理站改为 Node 自托管（WEB_DIST_DIR），构建产物
# deck-web-*.tgz 随同一次部署发布到 /www/wwwroot/deck-loop-web；健康判定同步改为
# /api 前缀 + 首页 HTML 两条。
set -euo pipefail

APP_DIR="${APP_DIR:-/www/wwwroot/deck-loop}"
APP_WEB_DIR="${APP_WEB_DIR:-/www/wwwroot/deck-loop-web}"
APP_USER=www
HEALTH_PORT="${HEALTH_PORT:-18080}"
BUNDLE_DIR=/tmp/deck-loop-deploy
BT_SCRIPTS_DIR="${BT_SCRIPTS_DIR:-/www/server/nodejs/vhost/scripts}"
BT_PIDS_DIR="${BT_PIDS_DIR:-/www/server/nodejs/vhost/pids}"
BT_LOG_DIR="${BT_LOG_DIR:-/www/wwwlogs/nodejs}"
LOG_FILE="${LOG_FILE:-/www/wwwlogs/deck-loop-deploy.log}"

log() { echo "[$(date '+%F %T')] $*"; mkdir -p "$(dirname "$LOG_FILE")" 2>/dev/null || true; echo "$*" >> "$LOG_FILE" 2>/dev/null || true; }
die() { log "错误: $*"; exit 1; }

exec 9>"${APP_DIR}/.deploy.lock"
flock -w 30 9 || die "部署锁等待超时（另一部署进行中或锁被长驻进程误持）"

# 取最新一个包（历史失败会残留多个；通配符直传 tar 会把旧包当成员名崩掉）
BUNDLE="$(ls -t "${BUNDLE_DIR}"/deck-node-*.tgz 2>/dev/null | head -1)"
[[ -n "$BUNDLE" ]] || die "缺少部署包（${BUNDLE_DIR}/deck-node-*.tgz）"
# web 管理站产物包（ADR-020；可选——没有则跳过，保留服务器上的旧产物）
WEB_BUNDLE="$(ls -t "${BUNDLE_DIR}"/deck-web-*.tgz 2>/dev/null | head -1 || true)"

find_bt_script() {
    local name f
    for name in deck_loop deck-loop deck-loop-core; do
        [[ -f "${BT_SCRIPTS_DIR}/${name}.sh" ]] && { echo "${BT_SCRIPTS_DIR}/${name}.sh"; return; }
    done
    for f in "${BT_SCRIPTS_DIR}"/*.sh; do
        [[ -f "$f" ]] && grep -qF "${APP_DIR}" "$f" 2>/dev/null && { echo "$f"; return; }
    done
    return 1
}

log "======== Deck-Loop 宝塔部署（产物模式）========"

# 解包（--no-same-owner 防 runner 数字 uid 映射错乱；先清旧目录防陈旧残留）
rm -rf "${APP_DIR}/server-node/dist" "${APP_DIR}/server-node/node_modules"
tar --no-same-owner -xzf "$BUNDLE" -C "${APP_DIR}/server-node"
rm -f "${BUNDLE_DIR}"/deck-node-*.tgz
chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}/server-node/dist" "${APP_DIR}/server-node/node_modules"
log "产物解包完成: $(ls "${APP_DIR}/server-node/dist" | head -1) 等"

# web 管理站产物（ADR-020：Node 自托管静态站）。先解到同级 .new 目录校验，再同步替换：
# rsync --delete 清掉旧的内容哈希文件；--exclude='.*' 保护面板生成的点文件（如 .user.ini）。
if [[ -n "$WEB_BUNDLE" ]]; then
    rm -rf "${APP_WEB_DIR}.new"
    mkdir -p "${APP_WEB_DIR}.new"
    tar --no-same-owner -xzf "$WEB_BUNDLE" -C "${APP_WEB_DIR}.new"
    [[ -f "${APP_WEB_DIR}.new/index.html" ]] || die "web 部署包缺少 index.html（${WEB_BUNDLE}）"
    mkdir -p "${APP_WEB_DIR}"
    if command -v rsync >/dev/null 2>&1; then
        rsync -a --delete --exclude='.*' "${APP_WEB_DIR}.new/" "${APP_WEB_DIR}/"
    else
        find "${APP_WEB_DIR}" -mindepth 1 -maxdepth 1 -not -name '.*' -exec rm -rf {} +
        cp -a "${APP_WEB_DIR}.new/." "${APP_WEB_DIR}/"
    fi
    rm -rf "${APP_WEB_DIR}.new" "$WEB_BUNDLE"
    chown -R "${APP_USER}:${APP_USER}" "${APP_WEB_DIR}"
    log "web 产物已发布到 ${APP_WEB_DIR}（$(ls "${APP_WEB_DIR}" | wc -l) 项）"
else
    log "未发现 web 部署包（deck-web-*.tgz），跳过 web 发布"
fi

# 重启：杀旧 → 以 www 执行宝塔启动脚本（面板同路径）
SCRIPT="$(find_bt_script)" || die "未找到宝塔 Node 项目启动脚本（${BT_SCRIPTS_DIR}/*.sh）"
PIDFILE="${BT_PIDS_DIR}/$(basename "$SCRIPT" .sh).pid"
log "重启: ${SCRIPT}"

# 健康探测（复用：真实 DB 往返 = 错误密码登录必须回 BIZ_AUTH_CREDENTIALS 信封。
# 教训：只断言 HTTP 200 是假绿——异常过滤器对 404/500 也回 200；
# 2026-10-20 血泪：curl | grep -q 直管道在 pipefail 下恒假阴性——grep 首匹配
# 即退出触发 curl SIGPIPE(141)，匹配成功也判失败，健康应用被误判数轮部署）
# ADR-020：接口一律在 /api 前缀下；自托管 Web 管理站（.env 设了 WEB_DIST_DIR）再验
# 首页必须是 HTML——只看接口会漏掉「网关把 / 转给 Node 但 web 产物没就位」的假绿。
health_probe() {
    local body
    body="$(curl -s -m 3 -X POST "http://127.0.0.1:${HEALTH_PORT}/api/auth/account/login" \
        -H 'Content-Type: application/json' \
        -d '{"email":"health@check","password":"x"}' 2>/dev/null || true)"
    [[ "$body" == *BIZ_AUTH_CREDENTIALS* ]] || return 1
    if grep -qE '^WEB_DIST_DIR=' "${APP_DIR}/.env" 2>/dev/null; then
        local home
        home="$(curl -s -m 3 "http://127.0.0.1:${HEALTH_PORT}/" 2>/dev/null || true)"
        [[ "$home" == *"<!doctype html"* || "$home" == *"<!DOCTYPE html"* ]] || return 1
    fi
    return 0
}

restart_app() {
    [[ -f "$PIDFILE" ]] && kill "$(cat "$PIDFILE" 2>/dev/null)" 2>/dev/null || true
    pkill -u "${APP_USER}" -f "${APP_DIR}/server-node/dist/main.js" 2>/dev/null || true
    pkill -u "${APP_USER}" -f "npm run start" 2>/dev/null || true
    sleep 3
    # 病态进程 shutdownHooks 可卡在已损坏的 Mongo 连接池上不响应 TERM——
    # KILL 兜底，确保新旧进程绝不并存（双 node 常驻是 1.6G 机的内存红线）
    pkill -9 -u "${APP_USER}" -f "${APP_DIR}/server-node/dist/main.js" 2>/dev/null || true
    pkill -9 -u "${APP_USER}" -f "npm run start" 2>/dev/null || true
    sleep 1
    # 9>&-：剥离部署锁 fd——否则长驻应用继承锁句柄，后续部署全部误判占用（debateTimer 同款教训）
    su -s /bin/bash "${APP_USER}" -c "bash '${SCRIPT}'" 9>&- || true
    sleep 2
    PID="$(pgrep -u "${APP_USER}" -f 'dist/main.js' | head -1 || true)"
    [[ -n "$PID" ]] && echo "$PID" > "$PIDFILE" 2>/dev/null || true
    log "新进程 pid=$(cat "$PIDFILE" 2>/dev/null || echo '?')"
}

restart_app

# 健康检查（2026-10-20 三连教训：低配机部署窗口整体退化（tar+chown+双 node
# 的内存压力），窗口内 Mongo 认证病态缓慢且随探测时长水涨船高；窗口过后
# 一切正常。策略：首启 45s 未就绪 → KILL 后热态重启一次 → 再给足观察窗）
for i in $(seq 1 15); do
    health_probe && { log "健康检查通过（首次启动）"; log "======== 部署完成 ========"; exit 0; }
    sleep 3
done
log "首次启动 45s 未就绪——KILL 后热态重启一次（部署窗口退化实证）"
restart_app
for i in $(seq 1 90); do
    health_probe && { log "健康检查通过（二次启动，DB 往返确认）"; log "======== 部署完成 ========"; exit 0; }
    sleep 3
done
log "健康检查失败（HTTP ${CODE:-无连接}），最近宝塔日志："
tail -n 30 "${BT_LOG_DIR}"/deck_loop.log 2>/dev/null || true
die "API 未响应 :${HEALTH_PORT}"
