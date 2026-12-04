// 界面绘制：舰桥面板、发现日志、标题/暂停/结算面板
import { CONFIG } from './config.js';

const C = CONFIG.COLORS;
const F = CONFIG.FONTS;
const R = CONFIG.RESOURCES;
const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;

function panel(ctx, x, y, w, h, bg = C.HUD_BG, border = C.HUD_BORDER) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 4;
    ctx.strokeStyle = border;
    ctx.strokeRect(x, y, w, h);
}

function text(ctx, str, x, y, color, font, align = 'left') {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
}

// 按像素宽度截断，超出加省略号
function fit(ctx, str, maxW) {
    if (ctx.measureText(str).width <= maxW) return str;
    let s = str;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
}

function bar(ctx, x, y, w, h, ratio, color) {
    ctx.fillStyle = '#05051a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, ratio)), h - 4);
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.HUD_TEXT;
    ctx.strokeRect(x, y, w, h);
}

function levelColor(value, warn, crit) {
    if (value <= crit) return C.HUD_CRITICAL;
    if (value <= warn) return C.HUD_WARNING;
    return C.HUD_GOOD;
}

// 资源字段：优先 state.resources，其次 state 本身
function resourcesOf(state) {
    const r = state.resources || state;
    return {
        fuel: r.fuel ?? R.START_FUEL,
        hull: r.hull ?? R.START_HULL,
        samples: r.samples ?? 0,
        data: r.data ?? 0
    };
}

// ---------- 主 HUD ----------
export function drawHud(ctx, state) {
    drawBridgePanel(ctx, state);
    if (state.logbook) drawLogPanel(ctx, state.logbook);
}

function drawBridgePanel(ctx, state) {
    const res = resourcesOf(state);
    const x = 16, y = 16, w = 320, h = 196;
    panel(ctx, x, y, w, h);
    text(ctx, 'BRIDGE 舰桥', x + 16, y + 24, C.TEXT_TITLE, F.HUD_LABEL);

    const t = Date.now() / 1000;
    const fuelColor = levelColor(res.fuel, R.FUEL_WARNING, R.FUEL_CRITICAL);
    const blink = res.fuel <= R.FUEL_CRITICAL && Math.sin(t * 8) < 0;
    text(ctx, 'Fuel', x + 16, y + 60, C.HUD_TEXT, F.HUD_LABEL);
    text(ctx, `${Math.round(res.fuel)}`, x + w - 16, y + 60, blink ? C.HUD_VALUE : fuelColor, F.HUD_VALUE, 'right');
    bar(ctx, x + 90, y + 50, 160, 20, res.fuel / R.MAX_FUEL, fuelColor);

    const hullColor = levelColor(res.hull, 40, 20);
    text(ctx, 'Hull', x + 16, y + 96, C.HUD_TEXT, F.HUD_LABEL);
    text(ctx, `${Math.round(res.hull)}`, x + w - 16, y + 96, hullColor, F.HUD_VALUE, 'right');
    bar(ctx, x + 90, y + 86, 160, 20, res.hull / R.MAX_HULL, hullColor);

    text(ctx, 'Samples', x + 16, y + 132, C.HUD_TEXT, F.HUD_LABEL);
    text(ctx, `${res.samples}`, x + w - 16, y + 132, C.HUD_VALUE, F.HUD_VALUE, 'right');
    text(ctx, 'Data', x + 16, y + 166, C.HUD_TEXT, F.HUD_LABEL);
    text(ctx, `${res.data}`, x + w - 16, y + 166, C.HUD_VALUE, F.HUD_VALUE, 'right');

    if (state.logbook && typeof state.logbook.getMissionProgress === 'function') {
        const p = state.logbook.getMissionProgress();
        text(ctx, `发现 ${p.current}/${p.required}`, x + 150, y + 132, C.TEXT_HIGHLIGHT, F.LOG_ENTRY);
        text(ctx, state.logbook.getMissionTime(), x + 150, y + 166, C.LOG_TIMESTAMP, F.LOG_ENTRY);
    }
    if (res.fuel <= R.FUEL_WARNING) {
        text(ctx, res.fuel <= R.FUEL_CRITICAL ? '燃料告急！返航' : '燃料偏低', x + 16, y + h + 22,
            fuelColor, F.HUD_LABEL);
    }
    const nav = state.navTarget;
    if (nav && state.ship) {
        const dist = Math.round(Math.hypot(nav.x - state.ship.x, nav.y - state.ship.y));
        ctx.font = F.LOG_ENTRY;
        const name = nav.discovered || nav.scanned ? nav.name : '未知信号 ???';
        text(ctx, fit(ctx, `导航 → ${name}  ${dist}`, w), x + 16, y + h + 50, C.TEXT_HIGHLIGHT, F.LOG_ENTRY);
    }
}

// ---------- 可点按钮（布局与命中由调用方提供） ----------
// buttons: [{ id, label, x, y, w, h, enabled }]
export function drawButtons(ctx, buttons = []) {
    for (const b of buttons) {
        const on = b.enabled !== false;
        panel(ctx, b.x, b.y, b.w, b.h, on ? C.HUD_BG : 'rgba(30, 30, 60, 0.8)', on ? C.TEXT_HIGHLIGHT : C.HUD_BORDER);
        text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, on ? C.HUD_VALUE : C.STAR_DIM, F.BUTTON, 'center');
    }
}

export function hitButton(buttons = [], x, y) {
    return buttons.find(b => b.enabled !== false &&
        x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

function drawLogPanel(ctx, logbook) {
    const entries = logbook.getRecentEntries(6);
    const w = 400, rowH = 62;
    const x = W - w - 16, y = 16, h = 52 + Math.max(1, entries.length) * rowH;
    panel(ctx, x, y, w, h, C.LOG_BG, C.LOG_BORDER);
    text(ctx, 'Discovery Log 发现日志', x + 16, y + 26, C.TEXT_HIGHLIGHT, F.HUD_LABEL);
    if (!entries.length) {
        text(ctx, '暂无记录，靠近行星按 E 扫描', x + 16, y + 74, C.LOG_TEXT, F.LOG_ENTRY);
        return;
    }
    entries.forEach((e, i) => {
        const ry = y + 52 + i * rowH;
        if (e.new) {
            ctx.fillStyle = 'rgba(255, 214, 0, 0.18)';
            ctx.fillRect(x + 6, ry + 2, w - 12, rowH - 6);
        }
        const nameColor = e.warning ? C.HUD_WARNING : e.new ? C.LOG_NEW : e.system ? C.HUD_TEXT : C.LOG_PLANET;
        ctx.font = 'bold 17px monospace';
        text(ctx, fit(ctx, e.planetName, w - 130), x + 16, ry + 16, nameColor, 'bold 17px monospace');
        text(ctx, e.timeString, x + w - 16, ry + 16, C.LOG_TIMESTAMP, F.LOG_TIMESTAMP, 'right');
        ctx.font = F.LOG_ENTRY;
        text(ctx, fit(ctx, e.discoveryText, w - 32), x + 16, ry + 40, C.LOG_TEXT, F.LOG_ENTRY);
    });
}

// ---------- 居中面板 ----------
function dim(ctx) {
    ctx.fillStyle = 'rgba(5, 5, 26, 0.65)';
    ctx.fillRect(0, 0, W, H);
}

function centerPanel(ctx, w, h) {
    const x = (W - w) / 2, y = (H - h) / 2;
    panel(ctx, x, y, w, h, 'rgba(13, 30, 90, 0.95)', C.HUD_BORDER);
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.TEXT_TITLE;
    ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
    return { x, y, w, h, cx: W / 2 };
}

function blinkHint(ctx, str, cx, y) {
    const a = 0.55 + 0.45 * Math.sin(Date.now() / 250);
    ctx.globalAlpha = a;
    text(ctx, str, cx, y, C.TEXT_HIGHLIGHT, F.SUBTITLE, 'center');
    ctx.globalAlpha = 1;
}

export function drawTitlePanel(ctx, state = {}) {
    dim(ctx);
    const p = centerPanel(ctx, 720, 500);
    text(ctx, 'STARFALL DRIFT', p.cx, p.y + 70, C.TEXT_TITLE, 'bold 64px monospace', 'center');
    text(ctx, '星尘远航', p.cx, p.y + 130, C.TEXT_SUBTITLE, F.SUBTITLE, 'center');

    const controls = [
        ['W↑ / S↓', '推进 / 制动'],
        ['A D / ← →', '转向'],
        ['E / 空格', '扫描附近行星'],
        ['M / Tab', '星系全图'],
        ['P / Esc', '暂停'],
        ['N', '静音']
    ];
    controls.forEach(([key, desc], i) => {
        const ry = p.y + 190 + i * 34;
        text(ctx, key, p.cx - 30, ry, C.TEXT_HIGHLIGHT, F.BUTTON, 'right');
        text(ctx, desc, p.cx + 10, ry, C.TEXT_BODY, F.INSTRUCTION);
    });
    const goal = CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES;
    text(ctx, `目标：发现 ${goal} 颗行星后返回母星空间站`, p.cx, p.y + 410, C.HUD_TEXT, F.INSTRUCTION, 'center');
    blinkHint(ctx, state.startHint || '按 空格 开始任务', p.cx, p.y + 456);
}

export function drawPausePanel(ctx) {
    dim(ctx);
    const p = centerPanel(ctx, 480, 220);
    text(ctx, 'PAUSED', p.cx, p.y + 70, C.TEXT_TITLE, F.TITLE, 'center');
    text(ctx, '已暂停', p.cx, p.y + 120, C.TEXT_SUBTITLE, F.SUBTITLE, 'center');
    text(ctx, '按 P / Esc 继续', p.cx, p.y + 172, C.TEXT_HIGHLIGHT, F.BUTTON, 'center');
}

const RATING_COLORS = { S: '#ffd600', A: '#00e676', B: '#4fc3f7', C: '#e1bee7', D: '#ff9800', F: '#d32f2f' };

export function drawSettlementPanel(ctx, state) {
    dim(ctx);
    const lb = state.logbook;
    const r = lb && typeof lb.getRatingStats === 'function'
        ? lb.getRatingStats()
        : { discoveries: 0, samples: 0, data: 0, time: '00:00', rating: 'F', score: 0 };
    const p = centerPanel(ctx, 680, 480);
    text(ctx, 'MISSION REPORT', p.cx, p.y + 56, C.TEXT_TITLE, F.TITLE, 'center');
    text(ctx, '返航结算', p.cx, p.y + 106, C.TEXT_SUBTITLE, F.SUBTITLE, 'center');

    const rows = [
        ['发现 Discoveries', `${r.discoveries} / ${CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES}`],
        ['样本 Samples', `${r.samples}`],
        ['数据 Data', `${r.data}`],
        ['用时 Time', r.time]
    ];
    rows.forEach(([k, v], i) => {
        const ry = p.y + 166 + i * 46;
        text(ctx, k, p.x + 56, ry, C.HUD_TEXT, F.HUD_LABEL);
        text(ctx, v, p.x + 380, ry, C.HUD_VALUE, F.HUD_VALUE, 'right');
    });

    // 评级徽章
    const bx = p.x + p.w - 150, by = p.y + 234;
    const col = RATING_COLORS[r.rating] || C.HUD_VALUE;
    ctx.beginPath();
    ctx.arc(bx, by, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#05051a';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = col;
    ctx.stroke();
    text(ctx, r.rating, bx, by - 6, col, 'bold 96px monospace', 'center');
    text(ctx, `${r.score} 分`, bx, by + 104, C.HUD_TEXT, F.HUD_LABEL, 'center');

    blinkHint(ctx, '按 空格 / R 重新开始', p.cx, p.y + p.h - 44);
}
