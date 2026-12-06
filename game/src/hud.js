// 界面绘制：舰桥面板、发现日志、标题/暂停/结算面板
import { CONFIG } from './config.js';

const C = CONFIG.COLORS;
const F = CONFIG.FONTS;
const R = CONFIG.RESOURCES;
const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;

// 界面打磨专用字号与高可读配色（不改动 CONFIG 字段）
const FONT_BRIDGE_TITLE = 'bold 16px monospace';
const FONT_BRIDGE_META = 'bold 15px monospace';
const FONT_BRIDGE_LABEL = 'bold 15px monospace';
const FONT_BRIDGE_VALUE = '900 34px monospace';
const FONT_STRIP = 'bold 15px monospace';

const FONT_LOG_HEADER = 'bold 19px monospace';
const FONT_LOG_TITLE = 'bold 18px monospace';
const FONT_LOG_BODY = '16px monospace';
const FONT_LOG_TIME = '14px monospace';

const FONT_REPORT_LABEL = 'bold 18px monospace';
const FONT_REPORT_VALUE = '900 28px monospace';
const FONT_REPORT_SCORE = '900 25px monospace';

const BG_BRIDGE = 'rgba(8, 16, 44, 0.92)';
const BG_LOG = 'rgba(8, 16, 44, 0.85)';
const BG_HEADER_BAND = 'rgba(18, 38, 96, 0.84)';
const BG_INSET_CARD = 'rgba(4, 9, 28, 0.84)';
const BORDER_SUBTLE = 'rgba(110, 170, 255, 0.32)';

const RATING_COLORS = {
    S: '#ffd600',
    A: '#00e676',
    B: '#4fc3f7',
    C: '#e1bee7',
    D: '#ff9800',
    F: '#d32f2f'
};

function panel(ctx, x, y, w, h, bg = C.HUD_BG, border = C.HUD_BORDER, lineW = 3) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = lineW;
    ctx.strokeStyle = border;
    ctx.strokeRect(x, y, w, h);
}

function drawCornerBrackets(ctx, x, y, w, h, color = C.TEXT_HIGHLIGHT, len = 10) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    // 左上
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    // 右上
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    // 左下
    ctx.moveTo(x, y + h - len); ctx.lineTo(x, y + h); ctx.lineTo(x + len, y + h);
    // 右下
    ctx.moveTo(x + w - len, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - len);
    ctx.stroke();
    ctx.restore();
}

function text(ctx, str, x, y, color, font, align = 'left', maxW) {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    if (maxW !== undefined) {
        ctx.fillText(str, x, y, maxW);
    } else {
        ctx.fillText(str, x, y);
    }
}

// 按像素宽度截断，超出加省略号
function fit(ctx, str, maxW) {
    const raw = String(str ?? '');
    if (ctx.measureText(raw).width <= maxW) return raw;
    let s = raw;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
}

// 带刻度格的资源进度条（默认 10 格，每格 10%）
function segmentedBar(ctx, x, y, w, h, ratio, color, segments = 10) {
    const safeRatio = Number.isFinite(ratio) ? ratio : 0;
    const clamped = Math.max(0, Math.min(1, safeRatio));
    ctx.fillStyle = '#05081d';
    ctx.fillRect(x, y, w, h);

    const pad = 3;
    const gap = 2;
    const ix = x + pad;
    const iy = y + pad;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    const cellW = (iw - gap * (segments - 1)) / segments;
    const gleamH = Math.max(2, Math.floor(ih * 0.28));

    for (let i = 0; i < segments; i++) {
        const cx = ix + i * (cellW + gap);
        ctx.fillStyle = 'rgba(140, 185, 255, 0.14)';
        ctx.fillRect(cx, iy, cellW, ih);

        const segFill = Math.max(0, Math.min(1, clamped * segments - i));
        if (segFill > 0) {
            const fw = cellW * segFill;
            ctx.fillStyle = color;
            ctx.fillRect(cx, iy, fw, ih);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
            ctx.fillRect(cx, iy, fw, gleamH);
        }
    }

    // 外框与中点刻度缺口
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(195, 228, 255, 0.72)';
    ctx.strokeRect(x, y, w, h);

    const midX = x + w / 2;
    ctx.fillStyle = 'rgba(220, 240, 255, 0.85)';
    ctx.fillRect(midX - 1, y - 2, 2, 3);
    ctx.fillRect(midX - 1, y + h - 1, 2, 3);
}

function levelColor(value, warn, crit) {
    if (value <= crit) return C.HUD_CRITICAL;
    if (value <= warn) return C.HUD_WARNING;
    return C.HUD_GOOD;
}

// 资源字段：优先 state.resources，其次 state 本身
function resourcesOf(state) {
    const r = (state && state.resources) || state || {};
    return {
        fuel: r.fuel ?? R.START_FUEL,
        hull: r.hull ?? R.START_HULL,
        samples: r.samples ?? 0,
        data: r.data ?? 0
    };
}

// ---------- 主 HUD ----------
export function drawHud(ctx, state) {
    if (!state) return;
    ctx.save();
    drawBridgePanel(ctx, state);
    if (state.logbook) drawLogPanel(ctx, state.logbook);
    ctx.restore();
}

function drawBridgePanel(ctx, state) {
    const res = resourcesOf(state);
    const x = 16, y = 16, w = 376, h = 236;

    panel(ctx, x, y, w, h, BG_BRIDGE, C.HUD_BORDER, 3);
    drawCornerBrackets(ctx, x, y, w, h, C.TEXT_HIGHLIGHT, 10);

    // 顶部标题带与任务进度/计时
    ctx.fillStyle = BG_HEADER_BAND;
    ctx.fillRect(x + 2, y + 2, w - 4, 36);
    ctx.fillStyle = BORDER_SUBTLE;
    ctx.fillRect(x + 2, y + 38, w - 4, 1);

    text(ctx, 'BRIDGE 舰桥', x + 16, y + 20, C.TEXT_TITLE, FONT_BRIDGE_TITLE);

    if (state.logbook && typeof state.logbook.getMissionProgress === 'function') {
        const p = state.logbook.getMissionProgress();
        const timeStr = state.logbook.getMissionTime();
        ctx.font = FONT_BRIDGE_META;
        const timeW = ctx.measureText(timeStr).width;
        text(ctx, timeStr, x + w - 16, y + 20, C.LOG_TIMESTAMP, FONT_BRIDGE_META, 'right');
        text(ctx, `发现 ${p.current}/${p.required}`, x + w - 16 - timeW - 14, y + 20, C.TEXT_HIGHLIGHT, FONT_BRIDGE_META, 'right');
    }

    // 燃料与船体（标签 + 10 格刻度条 + >=30px 大数值）
    const t = Date.now() / 1000;
    const fuelColor = levelColor(res.fuel, R.FUEL_WARNING, R.FUEL_CRITICAL);
    const blink = res.fuel <= R.FUEL_CRITICAL && Math.sin(t * 8) < 0;

    const fuelRowY = y + 46;
    text(ctx, 'Fuel 燃料', x + 16, fuelRowY + 10, C.HUD_TEXT, FONT_BRIDGE_LABEL);
    segmentedBar(ctx, x + 16, fuelRowY + 22, 244, 20, res.fuel / R.MAX_FUEL, fuelColor, 10);
    text(ctx, `${Math.round(res.fuel)}`, x + w - 16, fuelRowY + 27,
        blink ? C.HUD_VALUE : fuelColor, FONT_BRIDGE_VALUE, 'right', 94);

    const hullColor = levelColor(res.hull, 40, 20);
    const hullRowY = y + 96;
    text(ctx, 'Hull 船体', x + 16, hullRowY + 10, C.HUD_TEXT, FONT_BRIDGE_LABEL);
    segmentedBar(ctx, x + 16, hullRowY + 22, 244, 20, res.hull / R.MAX_HULL, hullColor, 10);
    text(ctx, `${Math.round(res.hull)}`, x + w - 16, hullRowY + 27,
        hullColor, FONT_BRIDGE_VALUE, 'right', 94);

    // 分隔线
    ctx.fillStyle = BORDER_SUBTLE;
    ctx.fillRect(x + 16, y + 148, w - 32, 1);

    // 样本与数据双卡（清晰标签 + 32px 数值）
    const cardY = y + 158;
    const cardH = 66;
    const cardGap = 12;
    const cardW = (w - 32 - cardGap) / 2;

    const metrics = [
        { label: 'Samples 样本', value: `${res.samples}`, cx: x + 16 },
        { label: 'Data 数据', value: `${res.data}`, cx: x + 16 + cardW + cardGap }
    ];
    for (const m of metrics) {
        panel(ctx, m.cx, cardY, cardW, cardH, BG_INSET_CARD, BORDER_SUBTLE, 1.5);
        text(ctx, m.label, m.cx + 12, cardY + 16, C.HUD_TEXT, FONT_BRIDGE_LABEL, 'left', cardW - 24);
        text(ctx, m.value, m.cx + cardW - 12, cardY + 46, C.HUD_VALUE, FONT_BRIDGE_VALUE, 'right', cardW - 24);
    }

    // 面板下方状态条（低燃料告警 / 导航目标）
    let stripY = y + h + 10;
    if (res.fuel <= R.FUEL_WARNING) {
        const warnText = res.fuel <= R.FUEL_CRITICAL ? '燃料告急！返航' : '燃料偏低';
        panel(ctx, x, stripY, w, 30, 'rgba(26, 10, 24, 0.92)', fuelColor, 2);
        ctx.fillStyle = fuelColor;
        ctx.fillRect(x + 1, stripY + 1, 5, 28);
        text(ctx, warnText, x + 16, stripY + 15, fuelColor, FONT_BRIDGE_TITLE, 'left', w - 28);
        stripY += 36;
    }

    const nav = state.navTarget;
    if (nav && state.ship) {
        const dist = Math.round(Math.hypot(nav.x - state.ship.x, nav.y - state.ship.y));
        const name = nav.discovered || nav.scanned ? nav.name : '未知信号 ???';
        panel(ctx, x, stripY, w, 30, BG_BRIDGE, C.HUD_BORDER, 2);
        ctx.fillStyle = C.TEXT_HIGHLIGHT;
        ctx.fillRect(x + 1, stripY + 1, 5, 28);
        ctx.font = FONT_STRIP;
        text(ctx, fit(ctx, `导航 → ${name}  ${dist}`, w - 28), x + 16, stripY + 15, C.TEXT_HIGHLIGHT, FONT_STRIP);
    }
}

// ---------- 可点按钮（布局与命中由调用方提供） ----------
// buttons: [{ id, label, x, y, w, h, enabled }]
export function drawButtons(ctx, buttons = []) {
    ctx.save();
    for (const b of buttons) {
        const on = b.enabled !== false;
        const bg = on ? 'rgba(12, 26, 74, 0.92)' : 'rgba(24, 28, 54, 0.84)';
        const border = on ? C.TEXT_HIGHLIGHT : C.HUD_BORDER;
        panel(ctx, b.x, b.y, b.w, b.h, bg, border, 3);
        if (on) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, Math.max(4, Math.floor(b.h * 0.25)));
        }
        text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2,
            on ? C.HUD_VALUE : C.STAR_DIM, F.BUTTON, 'center', Math.max(20, b.w - 16));
    }
    ctx.restore();
}

export function hitButton(buttons = [], x, y) {
    return buttons.find(b => b.enabled !== false &&
        x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

// ---------- 发现日志面板（右上安全区） ----------
function drawLogPanel(ctx, logbook) {
    const entries = logbook.getRecentEntries(6);
    const w = 404;
    const headerH = 50;
    const rowH = 66;
    const padB = 10;
    const x = W - w - 16;
    const y = 16;
    const h = headerH + Math.max(1, entries.length) * rowH + padB;

    panel(ctx, x, y, w, h, BG_LOG, C.LOG_BORDER, 3);
    drawCornerBrackets(ctx, x, y, w, h, C.LOG_BORDER, 10);

    // 标题带
    ctx.fillStyle = BG_HEADER_BAND;
    ctx.fillRect(x + 2, y + 2, w - 4, 42);
    ctx.fillStyle = BORDER_SUBTLE;
    ctx.fillRect(x + 2, y + 44, w - 4, 1);
    text(ctx, 'Discovery Log 发现日志', x + 16, y + 23, C.TEXT_HIGHLIGHT, FONT_LOG_HEADER, 'left', w - 32);

    if (!entries.length) {
        text(ctx, '暂无记录，靠近行星按 E 扫描', x + 16, y + headerH + rowH / 2,
            C.LOG_TEXT, FONT_LOG_BODY, 'left', w - 32);
        return;
    }

    entries.forEach((e, i) => {
        const ry = y + headerH + i * rowH;
        const cardX = x + 8;
        const cardY = ry + 3;
        const cardW = w - 16;
        const cardH = rowH - 6;

        // 条目底卡与新条目高亮
        if (e.new) {
            ctx.fillStyle = 'rgba(255, 214, 0, 0.22)';
        } else {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 34, 84, 0.46)' : 'rgba(10, 20, 56, 0.34)';
        }
        ctx.fillRect(cardX, cardY, cardW, cardH);

        const nameColor = e.warning ? C.HUD_WARNING
            : e.new ? C.LOG_NEW
            : e.system ? C.HUD_TEXT
            : C.LOG_PLANET;
        const accentColor = e.warning ? C.HUD_WARNING
            : e.new ? C.LOG_NEW
            : e.system ? C.HUD_BORDER
            : C.LOG_PLANET;

        ctx.fillStyle = accentColor;
        ctx.fillRect(cardX, cardY, 4, cardH);

        // 第一行：条目标题 + 时间戳
        const timeStr = e.timeString || '';
        ctx.font = FONT_LOG_TIME;
        const timeW = ctx.measureText(timeStr).width;
        text(ctx, timeStr, x + w - 16, ry + 20, C.LOG_TIMESTAMP, FONT_LOG_TIME, 'right');

        ctx.font = FONT_LOG_TITLE;
        const titleMaxW = Math.max(80, w - 36 - timeW - 14);
        text(ctx, fit(ctx, e.planetName, titleMaxW), x + 20, ry + 20, nameColor, FONT_LOG_TITLE);

        // 第二行：正文说明
        ctx.font = FONT_LOG_BODY;
        text(ctx, fit(ctx, e.discoveryText, w - 36), x + 20, ry + 46, C.LOG_TEXT, FONT_LOG_BODY);
    });
}

// ---------- 居中模态面板 ----------
function dim(ctx, alpha = 0.78) {
    ctx.fillStyle = `rgba(4, 6, 20, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
}

function centerPanel(ctx, w, h, opaque = true) {
    const pw = Math.min(w, W - 32);
    const ph = Math.min(h, H - 32);
    const x = Math.round((W - pw) / 2);
    const y = Math.round((H - ph) / 2);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 8;

    let bg;
    if (opaque) {
        const grad = ctx.createLinearGradient(x, y, x, y + ph);
        grad.addColorStop(0, '#102460');
        grad.addColorStop(1, '#081336');
        bg = grad;
    } else {
        bg = 'rgba(13, 30, 90, 0.96)';
    }
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, pw, ph);
    ctx.restore();

    ctx.lineWidth = 4;
    ctx.strokeStyle = C.HUD_BORDER;
    ctx.strokeRect(x, y, pw, ph);

    ctx.lineWidth = 2;
    ctx.strokeStyle = C.TEXT_TITLE;
    ctx.strokeRect(x + 8, y + 8, pw - 16, ph - 16);

    drawCornerBrackets(ctx, x + 8, y + 8, pw - 16, ph - 16, C.TEXT_HIGHLIGHT, 14);
    return { x, y, w: pw, h: ph, cx: x + pw / 2 };
}

function blinkHint(ctx, str, cx, y, maxW) {
    const a = 0.55 + 0.45 * Math.sin(Date.now() / 250);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, str, cx, y, C.TEXT_HIGHLIGHT, F.SUBTITLE, 'center', maxW);
    ctx.restore();
}

export function drawTitlePanel(ctx, state = {}) {
    ctx.save();
    dim(ctx, 0.80);
    const p = centerPanel(ctx, 720, 512, true);
    const innerW = p.w - 64;

    text(ctx, 'STARFALL DRIFT', p.cx, p.y + 66, C.TEXT_TITLE, 'bold 60px monospace', 'center', innerW);
    text(ctx, '星尘远航', p.cx, p.y + 122, C.TEXT_SUBTITLE, F.SUBTITLE, 'center', innerW);

    // 标题下方分隔线
    const divW = Math.min(480, innerW);
    ctx.fillStyle = BORDER_SUBTLE;
    ctx.fillRect(p.cx - divW / 2, p.y + 146, divW, 1);

    // 居中操作说明区
    const controls = [
        ['W↑ / S↓', '推进 / 制动'],
        ['A D / ← →', '转向'],
        ['E / 空格', '扫描附近行星'],
        ['M / Tab', '星系全图'],
        ['P / Esc', '暂停'],
        ['N', '静音']
    ];
    const boxW = Math.min(500, innerW);
    const boxX = p.cx - boxW / 2;
    const boxY = p.y + 160;
    const boxH = 216;
    panel(ctx, boxX, boxY, boxW, boxH, '#060d28', BORDER_SUBTLE, 1.5);

    const colHalfW = boxW / 2 - 30;
    controls.forEach(([key, desc], i) => {
        const ry = boxY + 25 + i * 33;
        if (i % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
            ctx.fillRect(boxX + 4, ry - 15, boxW - 8, 30);
        }
        text(ctx, key, p.cx - 18, ry, C.TEXT_HIGHLIGHT, F.BUTTON, 'right', colHalfW);
        ctx.fillStyle = BORDER_SUBTLE;
        ctx.fillRect(p.cx - 1, ry - 7, 2, 14);
        text(ctx, desc, p.cx + 18, ry, C.TEXT_BODY, F.INSTRUCTION, 'left', colHalfW);
    });

    const goal = CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES;
    text(ctx, `目标：发现 ${goal} 颗行星后返回母星空间站`, p.cx, p.y + 412,
        C.HUD_TEXT, F.INSTRUCTION, 'center', innerW);
    blinkHint(ctx, state.startHint || '按 空格 开始任务', p.cx, p.y + 462, innerW);
    ctx.restore();
}

export function drawPausePanel(ctx) {
    ctx.save();
    dim(ctx, 0.80);
    const p = centerPanel(ctx, 480, 236, true);
    const innerW = p.w - 56;

    text(ctx, 'PAUSED', p.cx, p.y + 68, C.TEXT_TITLE, F.TITLE, 'center', innerW);
    text(ctx, '已暂停', p.cx, p.y + 120, C.TEXT_SUBTITLE, F.SUBTITLE, 'center', innerW);

    const divW = Math.min(280, innerW);
    ctx.fillStyle = BORDER_SUBTLE;
    ctx.fillRect(p.cx - divW / 2, p.y + 148, divW, 1);

    text(ctx, '按 P / Esc 继续', p.cx, p.y + 184, C.TEXT_HIGHLIGHT, F.BUTTON, 'center', innerW);
    ctx.restore();
}

export function drawSettlementPanel(ctx, state = {}) {
    ctx.save();
    dim(ctx, 0.54);

    const lb = state && state.logbook;
    const r = lb && typeof lb.getRatingStats === 'function'
        ? lb.getRatingStats()
        : { discoveries: 0, samples: 0, data: 0, time: '00:00', rating: 'F', score: 0 };

    const p = centerPanel(ctx, 700, 490, true);
    const innerW = p.w - 64;

    text(ctx, 'MISSION REPORT', p.cx, p.y + 52, C.TEXT_TITLE, F.TITLE, 'center', innerW);
    text(ctx, '返航结算', p.cx, p.y + 100, C.TEXT_SUBTITLE, F.SUBTITLE, 'center', innerW);

    ctx.fillStyle = BORDER_SUBTLE;
    ctx.fillRect(p.x + 36, p.y + 128, p.w - 72, 1);

    // 左侧统计实底卡片
    const boxX = p.x + 36;
    const boxY = p.y + 148;
    const boxW = 396;
    const boxH = 236;
    panel(ctx, boxX, boxY, boxW, boxH, '#060d28', BORDER_SUBTLE, 2);

    const rows = [
        ['发现 Discoveries', `${r.discoveries} / ${CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES}`],
        ['样本 Samples', `${r.samples}`],
        ['数据 Data', `${r.data}`],
        ['用时 Time', r.time]
    ];
    rows.forEach(([k, v], i) => {
        const ry = boxY + 34 + i * 56;
        if (i > 0) {
            ctx.fillStyle = 'rgba(110, 170, 255, 0.16)';
            ctx.fillRect(boxX + 16, ry - 28, boxW - 32, 1);
        }
        text(ctx, k, boxX + 20, ry, C.HUD_TEXT, FONT_REPORT_LABEL, 'left', 220);
        text(ctx, v, boxX + boxW - 20, ry, C.HUD_VALUE, FONT_REPORT_VALUE, 'right', 140);
    });

    // 右侧醒目评级圆环与分数
    const bx = p.x + p.w - 144;
    const by = p.y + 240;
    const col = RATING_COLORS[r.rating] || C.HUD_VALUE;

    // 外圈微光晕环
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(bx, by, 88, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();

    // 实底徽章圆盘
    ctx.beginPath();
    ctx.arc(bx, by, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#04081c';
    ctx.fill();

    // 主评级彩色粗环
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(bx, by, 78, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();

    // 内细装饰环
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(bx, by, 65, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();

    // 评级大字
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    text(ctx, r.rating, bx, by - 4, col, 'bold 96px monospace', 'center');
    ctx.restore();

    // 醒目分数铭牌（底边与左侧统计卡片齐平）
    const scoreW = 164;
    const scoreH = 40;
    const scoreX = bx - scoreW / 2;
    const scoreY = boxY + boxH - scoreH;
    panel(ctx, scoreX, scoreY, scoreW, scoreH, '#060d28', col, 2);
    text(ctx, `${r.score} 分`, bx, scoreY + scoreH / 2, C.HUD_VALUE, FONT_REPORT_SCORE, 'center', scoreW - 16);

    blinkHint(ctx, '按 空格 / R 重新开始', p.cx, p.y + p.h - 46, innerW);
    ctx.restore();
}
