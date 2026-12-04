// 世界绘制：深空背景、行星、空间站、小行星、飞船、扫描圈、航线、星系全图、地表场景
import { CONFIG } from './config.js';

const C = CONFIG.COLORS;
const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;
const OUTLINE = '#05051a';
const NEBULA_COLORS = [C.SPACE_NEBULA_1, C.SPACE_NEBULA_2, C.SPACE_NEBULA_3];

// 行星类型配色：base 主色 / dark 暗面 / light 亮面 / glow 大气辉光
const PALETTES = {
    lava:    { base: '#ff6f00', dark: '#8c1d00', light: '#ffb74d', glow: '#ff8a65' },
    ice:     { base: '#4fc3f7', dark: '#0d5c8a', light: '#e1f5fe', glow: '#b3e5fc' },
    gas:     { base: '#9c27b0', dark: '#4a0f5c', light: '#e1bee7', glow: '#ce93d8' },
    crystal: { base: '#ffd600', dark: '#8d6e00', light: '#fff9c4', glow: '#fff59d' },
    green:   { base: '#4caf50', dark: '#1b5e20', light: '#c8e6c9', glow: '#a5d6a7' },
    ocean:   { base: '#1565c0', dark: '#0a2a66', light: '#64b5f6', glow: '#90caf9' },
    desert:  { base: '#ff9800', dark: '#8a4b00', light: '#ffe0b2', glow: '#ffcc80' }
};

function paletteOf(planet) {
    return PALETTES[planet.type && planet.type.id] || PALETTES.desert;
}

function nowSec(state) {
    return typeof state.time === 'number' ? state.time : Date.now() / 1000;
}

function label(ctx, text, x, y, color, font = 'bold 18px monospace') {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
}

// 已揭示航线：优先 state.routes，否则按扫描顺序由母星串联已扫描行星
export function getRevealedRoutes(state) {
    if (Array.isArray(state.routes)) return state.routes;
    const world = state.world;
    if (!world || !world.homeStation) return [];
    const routes = [];
    let prev = world.homeStation;
    for (const p of world.planets) {
        if (!p.scanned) continue;
        routes.push({ from: prev, to: p });
        prev = p;
    }
    return routes;
}

// ---------- 背景 ----------
function drawBackground(ctx, state, t) {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#07071f');
    g.addColorStop(0.5, C.SPACE_BG);
    g.addColorStop(1, '#1a0a33');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 斜向星云色带
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.35);
    const band = ctx.createLinearGradient(0, -220, 0, 220);
    band.addColorStop(0, 'rgba(74,20,140,0)');
    band.addColorStop(0.45, C.SPACE_NEBULA_2);
    band.addColorStop(0.6, C.SPACE_NEBULA_1);
    band.addColorStop(1, 'rgba(26,35,126,0)');
    ctx.fillStyle = band;
    ctx.fillRect(-W, -220, W * 2, 440);
    ctx.restore();

    const world = state.world;
    if (!world) return;
    for (const n of world.nebulas || []) {
        const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
        rg.addColorStop(0, NEBULA_COLORS[n.colorIndex % 3]);
        rg.addColorStop(1, 'rgba(10,10,42,0)');
        ctx.globalAlpha = n.density * 0.45;
        ctx.fillStyle = rg;
        ctx.fillRect(n.x - n.radius, n.y - n.radius, n.radius * 2, n.radius * 2);
    }
    for (const s of world.stars || []) {
        const a = s.brightness * (0.7 + 0.3 * Math.sin(t * s.twinkleSpeed + s.twinklePhase));
        ctx.globalAlpha = a;
        ctx.fillStyle = s.radius > 1.8 ? C.STAR_TWINKLE : C.STAR_BRIGHT;
        const r = Math.max(1, Math.round(s.radius));
        ctx.fillRect(Math.round(s.x) - r / 2, Math.round(s.y) - r / 2, r, r);
    }
    ctx.globalAlpha = 1;
}

// ---------- 行星 ----------
function drawRingHalf(ctx, p, front) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, 0.32);
    ctx.beginPath();
    ctx.arc(0, 0, p.ringRadius, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    ctx.lineWidth = p.ringWidth;
    ctx.strokeStyle = C.RING_COLOR;
    ctx.globalAlpha = front ? 0.95 : 0.6;
    ctx.stroke();
    ctx.lineWidth = p.ringWidth * 0.35;
    ctx.strokeStyle = C.RING_OUTER;
    ctx.stroke();
    ctx.restore();
}

export function drawPlanet(ctx, p, t, showLabel = true) {
    const pal = paletteOf(p);
    const r = p.radius;

    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.5);
    glow.addColorStop(0, pal.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (p.hasRings) drawRingHalf(ctx, p, false);

    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    const body = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, pal.light);
    body.addColorStop(0.45, pal.base);
    body.addColorStop(1, pal.dark);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.clip();
    drawPlanetPattern(ctx, p, pal, r, t);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    if (p.hasRings) drawRingHalf(ctx, p, true);

    if (showLabel) {
        const name = p.discovered || p.scanned ? p.name : '未知信号 ???';
        const color = p.scanned ? C.SCAN_COMPLETE : (p.discovered ? C.TEXT_HIGHLIGHT : C.TEXT_BODY);
        label(ctx, name, p.x, p.y + r + (p.hasRings ? 34 : 22), color);
    }
}

function drawPlanetPattern(ctx, p, pal, r, t) {
    const id = p.type && p.type.id;
    ctx.globalAlpha = 0.55;
    if (id === 'gas') {
        // 环纹
        for (let i = -3; i <= 3; i++) {
            ctx.fillStyle = i % 2 ? pal.light : pal.dark;
            ctx.fillRect(p.x - r, p.y + i * r * 0.28 - r * 0.07, r * 2, r * 0.14);
        }
    } else if (id === 'lava') {
        ctx.strokeStyle = '#ffeb3b';
        ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(p.x + (i - 1) * r * 0.5, p.y + (i - 1) * r * 0.3, r * 0.45, 0.3 + i, 1.6 + i);
            ctx.stroke();
        }
    } else if (id === 'ice') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 0.38);
        ctx.fillRect(p.x - r, p.y + r * 0.7, r * 2, r * 0.3);
    } else if (id === 'crystal') {
        ctx.fillStyle = pal.light;
        for (let i = 0; i < 4; i++) {
            const a = i * 1.7;
            const cx = p.x + Math.cos(a) * r * 0.5, cy = p.y + Math.sin(a) * r * 0.5;
            ctx.beginPath();
            ctx.moveTo(cx, cy - r * 0.2);
            ctx.lineTo(cx + r * 0.12, cy);
            ctx.lineTo(cx, cy + r * 0.2);
            ctx.lineTo(cx - r * 0.12, cy);
            ctx.fill();
        }
    } else if (id === 'green') {
        ctx.fillStyle = pal.light;
        for (let i = 0; i < 3; i++) {
            const dx = Math.sin(t * 0.3 + i * 2) * r * 0.3;
            ctx.fillRect(p.x - r + dx, p.y - r * 0.5 + i * r * 0.45, r * 2, r * 0.18);
        }
    } else if (id === 'ocean') {
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.ellipse(p.x - r * 0.3, p.y - r * 0.1, r * 0.35, r * 0.22, 0.4, 0, Math.PI * 2);
        ctx.ellipse(p.x + r * 0.4, p.y + r * 0.35, r * 0.22, r * 0.15, -0.3, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.fillStyle = pal.dark;
        ctx.fillRect(p.x - r, p.y + r * 0.1, r * 2, r * 0.2);
    }
    ctx.globalAlpha = 1;
}

// ---------- 空间站 / 小行星 ----------
function drawStation(ctx, s, t) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.save();
    ctx.rotate(t * 0.2);
    ctx.fillStyle = '#90caf9';
    for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(s.radius * 0.4, -5, s.radius * 0.9, 10);
        ctx.strokeRect(s.radius * 0.4, -5, s.radius * 0.9, 10);
    }
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 1.3, 0, Math.PI * 2);
    ctx.lineWidth = 8;
    ctx.strokeStyle = s.color;
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#e3f2fd';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 4) > 0 ? '#ff5252' : '#4caf50';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    label(ctx, s.name, s.x, s.y + s.radius * 1.3 + 22, C.TEXT_TITLE);
}

function drawAsteroid(ctx, a, i) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rotation);
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
        const ang = (k / 7) * Math.PI * 2;
        const rr = a.radius * (0.75 + 0.25 * Math.sin(i * 3.1 + k * 2.3));
        ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#6d5f6f';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.fillStyle = '#9e8fa0';
    ctx.fillRect(-a.radius * 0.35, -a.radius * 0.35, a.radius * 0.3, a.radius * 0.3);
    ctx.restore();
}

// ---------- 飞船 ----------
function shipPath(ctx, size) {
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, -size * 0.65);
    ctx.lineTo(-size * 0.4, 0);
    ctx.lineTo(-size * 0.7, size * 0.65);
    ctx.closePath();
}

export function drawShip(ctx, ship, t, size = 20) {
    const trail = ship.trail || [];
    for (let i = trail.length - 1; i > 0; i -= 2) {
        const p = trail[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = p.alpha * 0.45;
        shipPath(ctx, size * 0.85);
        ctx.strokeStyle = C.SHIP_ACCENT;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.rotation);
    const power = ship.thrustPower || 0;
    if (power > 0.02) {
        const len = size * (1.2 + power * 1.4) * (0.85 + 0.15 * Math.sin(t * 40));
        ctx.fillStyle = C.THRUST_HOT;
        ctx.beginPath();
        ctx.moveTo(-size * 0.45, -size * 0.38);
        ctx.lineTo(-size * 0.45 - len, 0);
        ctx.lineTo(-size * 0.45, size * 0.38);
        ctx.fill();
        ctx.fillStyle = C.THRUST_MEDIUM;
        ctx.beginPath();
        ctx.moveTo(-size * 0.45, -size * 0.2);
        ctx.lineTo(-size * 0.45 - len * 0.55, 0);
        ctx.lineTo(-size * 0.45, size * 0.2);
        ctx.fill();
    }
    shipPath(ctx, size);
    ctx.fillStyle = C.SHIP_BODY;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.fillStyle = C.SHIP_ACCENT;
    ctx.beginPath();
    ctx.arc(size * 0.15, 0, size * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 速度矢量
    const vx = ship.velocityX || 0, vy = ship.velocityY || 0;
    const sp = Math.hypot(vx, vy);
    if (sp > 5) {
        const len = Math.min(140, sp * 0.35);
        const ex = ship.x + (vx / sp) * len, ey = ship.y + (vy / sp) * len;
        ctx.strokeStyle = C.VELOCITY_LINE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ship.x, ship.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        const a = Math.atan2(vy, vx);
        ctx.fillStyle = C.VELOCITY_ARROW;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(a) * 12, ey + Math.sin(a) * 12);
        ctx.lineTo(ex + Math.cos(a + 2.5) * 10, ey + Math.sin(a + 2.5) * 10);
        ctx.lineTo(ex + Math.cos(a - 2.5) * 10, ey + Math.sin(a - 2.5) * 10);
        ctx.fill();
    }
}

// ---------- 扫描圈 / 航线 ----------
function drawScan(ctx, scan, t) {
    const d = scan && (typeof scan.getScanRenderData === 'function' ? scan.getScanRenderData() : scan);
    if (!d || d.x === undefined) return;
    ctx.fillStyle = d.fillColor || C.SCAN_FILL;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 3; k++) {
        const f = ((t * 0.8 + k / 3) % 1);
        ctx.globalAlpha = (1 - f) * 0.9;
        ctx.strokeStyle = d.color || C.SCAN_RING;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius * (0.5 + f * 0.5), 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 6;
    ctx.strokeStyle = d.color || C.SCAN_RING;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * d.progress);
    ctx.stroke();
    const txt = d.complete ? 'SCAN COMPLETE' : `SCANNING ${Math.round(d.progress * 100)}%`;
    label(ctx, txt, d.x, d.y - d.radius - 18, d.color || C.SCAN_RING, 'bold 20px monospace');
}

function drawRoutes(ctx, routes, t, width = 3) {
    ctx.save();
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -t * 30;
    ctx.lineWidth = width;
    ctx.strokeStyle = C.ROUTE_REVEALED;
    for (const r of routes) {
        ctx.beginPath();
        ctx.moveTo(r.from.x, r.from.y);
        ctx.lineTo(r.to.x, r.to.y);
        ctx.stroke();
    }
    ctx.restore();
}

// ---------- 入口：太空飞行视图 ----------
// view: { x, y, zoom }，相机中心与缩放；缺省为整屏 1:1
export function drawWorld(ctx, state, view = {}) {
    const t = nowSec(state);
    const world = state.world;
    drawBackground(ctx, state, t);
    if (!world) return;

    const zoom = view.zoom || 1;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-(view.x ?? W / 2), -(view.y ?? H / 2));

    drawRoutes(ctx, getRevealedRoutes(state), t);
    if (world.homeStation) drawStation(ctx, world.homeStation, t);
    world.asteroids.forEach((a, i) => drawAsteroid(ctx, a, i));
    for (const p of world.planets) drawPlanet(ctx, p, t);
    if (state.scan) drawScan(ctx, state.scan, t);
    if (state.ship) drawShip(ctx, state.ship, t);
    ctx.restore();
}

// ---------- 入口：星系全图 ----------
export function drawChart(ctx, state) {
    const t = nowSec(state);
    const world = state.world;
    ctx.fillStyle = 'rgba(5, 5, 26, 0.92)';
    ctx.fillRect(0, 0, W, H);
    const mx = 60, my = 80, mw = W - 360, mh = H - 130;
    ctx.fillStyle = '#0d0d33';
    ctx.fillRect(mx, my, mw, mh);
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.HUD_BORDER;
    ctx.strokeRect(mx, my, mw, mh);
    label(ctx, 'GALAXY CHART 星系全图', mx + mw / 2, 44, C.TEXT_TITLE, 'bold 32px monospace');
    if (!world) return;

    // 映射整个可飞区域（飞船在画面外 100px 处回绕），行星轨道会越出 W×H
    const PAD = 100;
    const s = Math.min(mw / (W + PAD * 2), mh / (H + PAD * 2)) * 0.95;
    const ox = mx + (mw - (W + PAD * 2) * s) / 2 + PAD * s, oy = my + (mh - (H + PAD * 2) * s) / 2 + PAD * s;
    const map = (o) => ({ x: ox + o.x * s, y: oy + o.y * s });

    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, my, mw, mh);
    ctx.clip();
    drawRoutes(ctx, getRevealedRoutes(state).map(r => ({ from: map(r.from), to: map(r.to) })), t, 4);
    if (world.homeStation) {
        const h = map(world.homeStation);
        ctx.fillStyle = world.homeStation.color;
        ctx.fillRect(h.x - 12, h.y - 12, 24, 24);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(h.x - 12, h.y - 12, 24, 24);
        label(ctx, 'HOME', h.x, h.y + 28, C.TEXT_TITLE, 'bold 16px monospace');
    }
    for (const p of world.planets) {
        const m = map(p);
        drawPlanet(ctx, { ...p, x: m.x, y: m.y, radius: Math.max(14, p.radius * s),
            ringRadius: p.ringRadius * s, ringWidth: Math.max(4, p.ringWidth * s) }, t, false);
        const known = p.discovered || p.scanned;
        label(ctx, known ? p.name : '???', m.x, m.y + Math.max(14, p.radius * s) + 18,
            p.scanned ? C.SCAN_COMPLETE : C.TEXT_BODY, 'bold 16px monospace');
    }
    if (state.ship) {
        const m = map(state.ship);
        const pulse = 18 + Math.sin(t * 5) * 6;
        ctx.strokeStyle = C.TEXT_HIGHLIGHT;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(m.x, m.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        drawShip(ctx, { x: m.x, y: m.y, rotation: state.ship.rotation, trail: [] }, t, 14);
    }
    ctx.restore();
    drawLegend(ctx, W - 280, my, 240, mh);
}

function drawLegend(ctx, x, y, w, h) {
    ctx.fillStyle = C.LOG_BG;
    ctx.fillRect(x, y, w, h);
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.LOG_BORDER;
    ctx.strokeRect(x, y, w, h);
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.TEXT_HIGHLIGHT;
    ctx.fillText('LEGEND 图例', x + 16, y + 28);
    const items = [
        ['lava', '熔岩'], ['ice', '冰原'], ['gas', '气态'], ['crystal', '晶漠'],
        ['green', '绿雾'], ['ocean', '海洋'], ['desert', '沙漠']
    ];
    ctx.font = 'bold 18px monospace';
    items.forEach(([id, name], i) => {
        const iy = y + 68 + i * 36;
        ctx.fillStyle = PALETTES[id].base;
        ctx.beginPath();
        ctx.arc(x + 30, iy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
        ctx.fillStyle = C.LOG_TEXT;
        ctx.fillText(name, x + 54, iy);
    });
    let iy = y + 68 + items.length * 36 + 8;
    ctx.fillStyle = '#2196f3';
    ctx.fillRect(x + 19, iy - 11, 22, 22);
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('母星空间站', x + 54, iy);
    iy += 36;
    drawShip(ctx, { x: x + 30, y: iy, rotation: 0, trail: [] }, 0, 12);
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('飞船位置', x + 54, iy);
    iy += 36;
    drawRoutes(ctx, [{ from: { x: x + 14, y: iy }, to: { x: x + 46, y: iy } }], 0, 4);
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('已揭示航线', x + 54, iy);
}

// ---------- 入口：地表横版场景 ----------
export function drawSurfaceScene(ctx, state) {
    const sf = state.surface;
    if (!sf) return;
    const d = typeof sf.getRenderData === 'function' ? sf.getRenderData() : sf;
    const t = nowSec(state);
    const planet = sf.planet || d.planet || {};
    const pal = paletteOf(planet);
    const hy = d.horizonY ?? H * 0.5;

    const sky = ctx.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#07071f');
    sky.addColorStop(1, pal.dark);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, hy + 2);

    for (const e of d.skyElements || []) {
        if (e.type === 'star') {
            ctx.globalAlpha = e.brightness;
            ctx.fillStyle = C.STAR_BRIGHT;
            ctx.fillRect(e.x, e.y, 2, 2);
        } else if (e.type === 'homestar') {
            ctx.globalAlpha = 0.4;
            ctx.fillStyle = e.color;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.glowRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            drawPlanet(ctx, { x: e.x, y: e.y, radius: e.radius, type: { id: 'ocean' } }, t, false);
        } else if (e.type === 'ring') {
            drawPlanet(ctx, { x: e.x, y: e.y, radius: e.radius * 0.45, type: { id: 'gas' },
                hasRings: true, ringRadius: e.radius, ringWidth: e.width }, t, false);
        }
        ctx.globalAlpha = 1;
    }

    // 三层地貌，远浅近深
    const layers = [[hy - 30, pal.light, 0.6, 40], [hy + 10, pal.base, 1.1, 30], [hy + 80, pal.dark, 1.7, 22]];
    layers.forEach(([base, color, freq, amp], li) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 40) {
            ctx.lineTo(x, base + Math.sin(x * 0.006 * freq + li * 2) * amp + Math.sin(x * 0.017 * freq) * amp * 0.4);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.globalAlpha = li === 0 ? 0.55 : 1;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 4;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
    });

    for (const f of d.features || []) drawFeature(ctx, f, pal, t);
    for (const sp of d.samplePoints || []) drawCrystalCluster(ctx, sp, t);
    if (d.rover) drawRover(ctx, d.rover, t);

    const n = d.rover ? d.rover.samples : 0;
    const max = d.rover ? d.rover.maxSamples : 0;
    label(ctx, `SURFACE SURVEY 地表探测 · ${planet.name || ''}`, W / 2, 34, C.TEXT_TITLE, 'bold 24px monospace');
    label(ctx, `样本 ${n}/${max}   点击地面驱动探测车`, W / 2, 66, C.TEXT_HIGHLIGHT, 'bold 18px monospace');
    const prog = sf.progress ?? 0;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(W / 2 - 200, H - 36, 400, 18);
    ctx.fillStyle = C.SCAN_RING;
    ctx.fillRect(W / 2 - 198, H - 34, 396 * prog, 14);
}

function drawFeature(ctx, f, pal, t) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    if (f.type === 'lava') {
        ctx.globalAlpha = 0.5 + f.glow * 0.5;
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.radius, f.radius * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
    } else if (f.type === 'crystal' || f.type === 'ice') {
        const n = f.segments || f.crystalCount || 3;
        const h = f.height || f.radius * 1.2;
        for (let i = 0; i < n; i++) {
            const cx = f.x + (i - n / 2) * f.radius * 0.3;
            const ch = h * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.9)));
            ctx.fillStyle = i % 2 ? pal.light : f.color;
            ctx.beginPath();
            ctx.moveTo(cx - 8, f.y);
            ctx.lineTo(cx, f.y - ch);
            ctx.lineTo(cx + 8, f.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    } else if (f.type === 'spore') {
        ctx.globalAlpha = f.density * 0.5;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    } else if (f.type === 'geyser') {
        ctx.fillStyle = pal.dark;
        ctx.fillRect(f.x - f.radius, f.y - 6, f.radius * 2, 12);
        ctx.strokeRect(f.x - f.radius, f.y - 6, f.radius * 2, 12);
        const h = f.height * Math.sin(f.eruptionProgress * Math.PI);
        ctx.fillStyle = '#e3f2fd';
        ctx.globalAlpha = 0.8;
        ctx.fillRect(f.x - 5, f.y - h, 10, h);
        ctx.globalAlpha = 1;
    } else if (f.type === 'dune') {
        ctx.fillStyle = pal.light;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.width / 2, f.height, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.fillStyle = f.color || '#795548';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
}

function drawCrystalCluster(ctx, sp, t) {
    const glow = sp.collected ? 0 : 0.5 + 0.5 * Math.sin(t * 3 + sp.pulse);
    if (!sp.collected) {
        ctx.globalAlpha = 0.25 + glow * 0.3;
        ctx.fillStyle = C.SURFACE_SAMPLE;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y - sp.radius, sp.radius * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    ctx.fillStyle = sp.collected ? '#5d5d6e' : C.SURFACE_SAMPLE;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    [[-0.7, 1.4], [0, 2.4], [0.7, 1.7]].forEach(([dx, hk]) => {
        const cx = sp.x + dx * sp.radius;
        ctx.beginPath();
        ctx.moveTo(cx - sp.radius * 0.4, sp.y);
        ctx.lineTo(cx, sp.y - sp.radius * hk);
        ctx.lineTo(cx + sp.radius * 0.4, sp.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    });
}

function drawRover(ctx, r, t) {
    if (r.moving) {
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = C.TEXT_HIGHLIGHT;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.targetX, r.targetY, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = C.SCAN_RING;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.scanRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(r.x, r.y);
    if (r.targetX < r.x) ctx.scale(-1, 1);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.fillStyle = C.SURFACE_ROVER;
    ctx.fillRect(-30, -28, 60, 22);
    ctx.strokeRect(-30, -28, 60, 22);
    ctx.fillStyle = C.SHIP_ACCENT;
    ctx.fillRect(4, -24, 18, 10);
    ctx.beginPath();
    ctx.moveTo(-18, -28);
    ctx.lineTo(-18, -50);
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff5252' : C.TEXT_HIGHLIGHT;
    ctx.fillRect(-23, -56, 10, 8);
    const spin = r.moving ? t * 8 : 0;
    for (const wx of [-20, 0, 20]) {
        ctx.fillStyle = '#37474f';
        ctx.beginPath();
        ctx.arc(wx, -2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#90a4ae';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx, -2);
        ctx.lineTo(wx + Math.cos(spin) * 7, -2 + Math.sin(spin) * 7);
        ctx.stroke();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 4;
    }
    ctx.restore();
}
