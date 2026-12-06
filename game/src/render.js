// 世界绘制：深空背景、行星、空间站、小行星、飞船、扫描圈、航线、星系全图、地表场景
import { CONFIG } from './config.js';

const C = CONFIG.COLORS;
const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;
const OUTLINE = '#05051a';
const NEBULA_COLORS = [C.SPACE_NEBULA_1, C.SPACE_NEBULA_2, C.SPACE_NEBULA_3];

// 行星类型配色：拉开色相与明暗对比，各含裂纹/斑块/光环辅色
const PALETTES = {
    lava: {
        base: '#c63b00', dark: '#3a0c04', light: '#ff8f33', glow: '#ff6d00',
        accent: '#ffeb3b', crust: '#2b0905', skyTint: '#4d1408',
        ring: ['#ff8a65', '#ffab91', '#ffe0b2', '#bf360c']
    },
    ice: {
        base: '#29b6f6', dark: '#044966', light: '#e1f5fe', glow: '#80deea',
        accent: '#00e5ff', crust: '#01577a', skyTint: '#08324d',
        ring: ['#4dd0e1', '#b2ebf2', '#ffffff', '#00838f']
    },
    gas: {
        base: '#8e24aa', dark: '#2c0b4e', light: '#e1bee7', glow: '#ce93d8',
        accent: '#f3e5f5', crust: '#4a148c', skyTint: '#2a0e45',
        ring: ['#7e57c2', '#ce93d8', '#f3e5f5', '#512da8']
    },
    crystal: {
        base: '#f9a825', dark: '#5e3c00', light: '#fff9c4', glow: '#ffd54f',
        accent: '#fffde7', crust: '#8c5a00', skyTint: '#3e2905',
        ring: ['#ffb300', '#ffe082', '#fffde7', '#c67c00']
    },
    green: {
        base: '#2e8b47', dark: '#0c381c', light: '#a5f0ba', glow: '#69f0ae',
        accent: '#b9f6ca', crust: '#144d29', skyTint: '#0c3320',
        ring: ['#4caf50', '#a5d6a7', '#e8f5e9', '#1b5e20']
    },
    ocean: {
        base: '#1565c0', dark: '#061d4a', light: '#64b5f6', glow: '#4fc3f7',
        accent: '#2e7d32', crust: '#0d47a1', skyTint: '#07224f',
        ring: ['#42a5f5', '#90caf9', '#e3f2fd', '#1565c0']
    },
    desert: {
        base: '#d97a29', dark: '#5c2b0a', light: '#ffd29d', glow: '#ffab66',
        accent: '#ffe8c2', crust: '#8c4514', skyTint: '#3d1e0a',
        ring: ['#ef9a53', '#ffcc99', '#fff3e0', '#9c4d17']
    }
};

function paletteOf(planet) {
    return PALETTES[planet && planet.type && planet.type.id] || PALETTES.desert;
}

function nowSec(state) {
    return typeof state.time === 'number' ? state.time : Date.now() / 1000;
}

function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || 'planet');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
}

function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
}

function label(ctx, text, x, y, color, font = 'bold 18px monospace') {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
}

// 带深色底衬与外描边的标签（行星名 / 扫描状态 / 星图 / 地表抬头）
function pillLabel(ctx, text, x, y, color, font = 'bold 16px monospace', opts = {}) {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = parseInt((font.match(/(\d+)px/) || [])[1] || '16', 10);
    const padX = opts.padX ?? 10;
    const padY = opts.padY ?? 5;
    const dotColor = opts.dotColor || null;
    const dotSpace = dotColor ? 14 : 0;
    const tw = ctx.measureText(text).width;
    const bw = tw + padX * 2 + dotSpace;
    const bh = fontSize + padY * 2;
    const bx = x - bw / 2;
    const by = y - bh / 2;

    roundRectPath(ctx, bx, by, bw, bh, bh / 2);
    ctx.fillStyle = opts.bg || 'rgba(5, 8, 28, 0.84)';
    ctx.fill();
    ctx.lineWidth = opts.borderWidth ?? 2;
    ctx.strokeStyle = opts.border || 'rgba(130, 177, 255, 0.45)';
    ctx.stroke();

    if (dotColor) {
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(bx + padX + 4, y, 4, 0, Math.PI * 2);
        ctx.fill();
    }

    const tx = x + dotSpace / 2;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(text, tx, y + 0.5);
    ctx.fillStyle = color;
    ctx.fillText(text, tx, y + 0.5);
    ctx.restore();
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
    g.addColorStop(0, '#05061a');
    g.addColorStop(0.45, C.SPACE_BG);
    g.addColorStop(0.8, '#140b30');
    g.addColorStop(1, '#1d0d3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 中心深空微光
    const core = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
    core.addColorStop(0, 'rgba(33, 66, 158, 0.16)');
    core.addColorStop(0.6, 'rgba(49, 27, 146, 0.08)');
    core.addColorStop(1, 'rgba(5, 6, 26, 0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, W, H);

    // 斜向双层星云色带
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.34);
    ctx.globalAlpha = 0.36;
    const band = ctx.createLinearGradient(0, -240, 0, 240);
    band.addColorStop(0, 'rgba(74, 20, 140, 0)');
    band.addColorStop(0.35, C.SPACE_NEBULA_2);
    band.addColorStop(0.55, C.SPACE_NEBULA_1);
    band.addColorStop(0.75, C.SPACE_NEBULA_3);
    band.addColorStop(1, 'rgba(26, 35, 126, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(-W, -240, W * 2, 480);

    ctx.globalAlpha = 0.16;
    const coreRibbon = ctx.createLinearGradient(0, -65, 0, 65);
    coreRibbon.addColorStop(0, 'rgba(79, 195, 247, 0)');
    coreRibbon.addColorStop(0.5, '#7c4dff');
    coreRibbon.addColorStop(1, 'rgba(79, 195, 247, 0)');
    ctx.fillStyle = coreRibbon;
    ctx.fillRect(-W, -65, W * 2, 130);
    ctx.restore();

    const world = state.world;
    if (!world) return;

    for (const n of world.nebulas || []) {
        const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius * 1.15);
        rg.addColorStop(0, NEBULA_COLORS[n.colorIndex % 3]);
        rg.addColorStop(0.55, NEBULA_COLORS[(n.colorIndex + 1) % 3]);
        rg.addColorStop(1, 'rgba(10, 10, 42, 0)');
        ctx.globalAlpha = n.density * 0.42;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * 1.15, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const s of world.stars || []) {
        const tw = 0.68 + 0.32 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
        const a = Math.min(1, s.brightness * tw);
        ctx.globalAlpha = a;
        const x = Math.round(s.x);
        const y = Math.round(s.y);
        if (s.radius > 1.85) {
            // 亮星十字星芒
            ctx.fillStyle = C.STAR_TWINKLE;
            ctx.beginPath();
            ctx.arc(x, y, s.radius * 0.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = a * 0.55;
            const arm = s.radius * 3.1;
            ctx.fillRect(x - arm, y - 0.5, arm * 2, 1);
            ctx.fillRect(x - 0.5, y - arm, 1, arm * 2);
        } else {
            ctx.fillStyle = s.radius > 1.3 ? C.STAR_BRIGHT : C.STAR_DIM;
            const r = Math.max(1, Math.round(s.radius));
            ctx.fillRect(x - r / 2, y - r / 2, r, r);
        }
    }
    ctx.globalAlpha = 1;
}

// ---------- 行星 ----------
const RING_TILT = -0.24;
const RING_SQUASH = 0.31;

function drawRingHalf(ctx, p, pal, front, ringR, ringW) {
    const [cOuter, cMain, cHi, cInner] = pal.ring || [C.RING_OUTER, C.RING_COLOR, '#e8eaf6', C.RING_INNER];
    const start = front ? 0 : Math.PI;
    const end = front ? Math.PI : Math.PI * 2;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(RING_TILT);
    ctx.scale(1, RING_SQUASH);
    ctx.lineCap = 'butt';

    // 外环暗边与主环
    ctx.globalAlpha = front ? 0.82 : 0.48;
    ctx.beginPath();
    ctx.arc(0, 0, ringR + ringW * 0.3, start, end);
    ctx.lineWidth = Math.max(2, ringW * 0.36);
    ctx.strokeStyle = cOuter;
    ctx.stroke();

    // 卡西尼暗缝
    ctx.globalAlpha = front ? 0.65 : 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, ringR + ringW * 0.08, start, end);
    ctx.lineWidth = Math.max(1.5, ringW * 0.1);
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // 高密度主光环
    ctx.globalAlpha = front ? 0.96 : 0.6;
    ctx.beginPath();
    ctx.arc(0, 0, ringR - ringW * 0.14, start, end);
    ctx.lineWidth = Math.max(2.5, ringW * 0.4);
    ctx.strokeStyle = cMain;
    ctx.stroke();

    // 亮脊高光环
    ctx.globalAlpha = front ? 0.88 : 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, ringR - ringW * 0.12, start, end);
    ctx.lineWidth = Math.max(1.2, ringW * 0.13);
    ctx.strokeStyle = cHi;
    ctx.stroke();

    // 内侧薄尘环
    ctx.globalAlpha = front ? 0.5 : 0.28;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, ringR - ringW * 0.44), start, end);
    ctx.lineWidth = Math.max(1.5, ringW * 0.18);
    ctx.strokeStyle = cInner;
    ctx.stroke();

    // 前半弧加细暗描边强调压在球体前方的立体遮挡
    if (front) {
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(0, 0, ringR + ringW * 0.48, start, end);
        ctx.lineWidth = Math.max(1.5, ringW * 0.09);
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
    } else {
        // 行星本体投射在后环右侧的本影
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, Math.PI * 1.56, Math.PI * 1.98);
        ctx.lineWidth = ringW * 1.1;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
    }
    ctx.restore();
}

function drawCrater(ctx, cx, cy, cr, darkColor, lightColor) {
    ctx.save();
    ctx.fillStyle = darkColor;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();

    // 内凹阴影月牙
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(cx - cr * 0.16, cy - cr * 0.16, cr * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // 反侧受光坑沿
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = lightColor;
    ctx.lineWidth = Math.max(1.2, cr * 0.18);
    ctx.beginPath();
    ctx.arc(cx, cy, cr * 0.92, -0.3, 1.8);
    ctx.stroke();
    ctx.restore();
}

function drawPlanetPattern(ctx, p, pal, r, t, showRing) {
    const id = p.type && p.type.id;
    const seed = hashSeed((p.name || id || 'p') + '_' + id);

    if (id === 'gas') {
        // 气态巨行星：顺光环倾斜的多层紫/丁香/靛蓝云带 + 大风暴涡旋
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(RING_TILT);
        const bands = [
            [-0.82, 0.24, '#3a0e5e', 0.85],
            [-0.56, 0.18, '#ba68c8', 0.72],
            [-0.34, 0.15, '#f3e5f5', 0.65],
            [-0.14, 0.22, '#6a1b9a', 0.8],
            [0.08,  0.14, '#e1bee7', 0.78],
            [0.24,  0.19, '#ab47bc', 0.75],
            [0.44,  0.16, '#4a148c', 0.85],
            [0.64,  0.22, '#ce93d8', 0.55],
            [0.84,  0.22, '#240842', 0.85]
        ];
        for (let i = 0; i < bands.length; i++) {
            const [by, bh, col, a] = bands[i];
            const y0 = by * r;
            const h = bh * r;
            ctx.globalAlpha = a;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(-r * 1.15, y0);
            for (let s = -4; s <= 4; s++) {
                const wx = (s / 4) * r * 1.15;
                const wy = y0 + Math.sin(s * 1.3 + i * 1.7 + t * 0.25) * r * 0.032;
                ctx.lineTo(wx, wy);
            }
            ctx.lineTo(r * 1.15, y0 + h);
            ctx.lineTo(-r * 1.15, y0 + h);
            ctx.closePath();
            ctx.fill();
        }
        // 大风暴气旋
        const sx = -r * 0.22 + Math.sin(t * 0.18 + seed * 6) * r * 0.08;
        const sy = r * 0.24;
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#f8bbd0';
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 0.24, r * 0.12, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ad1457';
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 0.14, r * 0.065, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff3f8';
        ctx.lineWidth = Math.max(1.2, r * 0.025);
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 0.19, r * 0.09, 0.08, 0.3, Math.PI * 1.6);
        ctx.stroke();

        // 光环投射在球体上的柔和带状投影
        if (showRing) {
            ctx.globalAlpha = 0.28;
            ctx.fillStyle = OUTLINE;
            ctx.fillRect(-r * 1.1, r * 0.04, r * 2.2, r * 0.13);
        }
        ctx.restore();
    } else if (id === 'lava') {
        // 熔岩星球：焦黑玄武岩壳斑块 + 炽热橙黄树枝状熔岩裂纹 + 火山口
        ctx.save();
        ctx.translate(p.x, p.y);
        // 焦岩斑块层次
        ctx.fillStyle = pal.crust;
        ctx.globalAlpha = 0.72;
        const patches = [
            [-0.36, -0.28, 0.42, 0.28, 0.3],
            [0.32, -0.18, 0.38, 0.3, -0.4],
            [-0.1, 0.38, 0.46, 0.26, 0.15],
            [0.38, 0.36, 0.32, 0.22, -0.2]
        ];
        for (const [px, py, rx, ry, rot] of patches) {
            ctx.beginPath();
            ctx.ellipse(px * r, py * r, rx * r, ry * r, rot, 0, Math.PI * 2);
            ctx.fill();
        }
        // 岩浆主裂纹与分支（外晕 / 橙焰 / 炽黄核心三层）
        const pulse = 0.85 + 0.15 * Math.sin(t * 2.6 + seed * 10);
        const cracks = [
            [[-0.85, -0.2], [-0.35, -0.05], [0.05, 0.14], [0.5, 0.02], [0.9, 0.28]],
            [[-0.25, -0.82], [-0.12, -0.35], [-0.35, -0.05], [-0.55, 0.45], [-0.35, 0.86]],
            [[0.05, 0.14], [0.22, 0.52], [0.62, 0.68]],
            [[-0.12, -0.35], [0.38, -0.48], [0.76, -0.34]]
        ];
        const drawCrackPaths = () => {
            for (const pts of cracks) {
                ctx.beginPath();
                ctx.moveTo(pts[0][0] * r, pts[0][1] * r);
                for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] * r, pts[k][1] * r);
                ctx.stroke();
            }
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.55 * pulse;
        ctx.strokeStyle = '#ff3d00';
        ctx.lineWidth = Math.max(4, r * 0.14);
        drawCrackPaths();
        ctx.globalAlpha = 0.92 * pulse;
        ctx.strokeStyle = '#ff9100';
        ctx.lineWidth = Math.max(2.2, r * 0.065);
        drawCrackPaths();
        ctx.globalAlpha = 0.98 * pulse;
        ctx.strokeStyle = '#fff59d';
        ctx.lineWidth = Math.max(1.2, r * 0.028);
        drawCrackPaths();

        // 火山口热斑
        drawCrater(ctx, -r * 0.34, -r * 0.3, r * 0.15, '#3e0e04', '#ffab40');
        ctx.globalAlpha = 0.85 * pulse;
        ctx.fillStyle = '#ffeb3b';
        ctx.beginPath();
        ctx.arc(-r * 0.34, -r * 0.3, r * 0.055, 0, Math.PI * 2);
        ctx.fill();
        drawCrater(ctx, r * 0.38, r * 0.34, r * 0.12, '#3e0e04', '#ff7043');
        ctx.restore();
    } else if (id === 'ice') {
        // 冰原星球：极地冰盖 + 霜斑 + 锋利青白冰裂纹 + 冰陨石坑
        ctx.save();
        ctx.translate(p.x, p.y);
        // 极冠
        ctx.globalAlpha = 0.82;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.82, r * 0.92, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.88, r * 0.85, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        // 冰川深浅色块
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#006064';
        ctx.beginPath();
        ctx.ellipse(r * 0.28, r * 0.14, r * 0.42, r * 0.22, -0.25, 0, Math.PI * 2);
        ctx.ellipse(-r * 0.35, r * 0.3, r * 0.34, r * 0.18, 0.3, 0, Math.PI * 2);
        ctx.fill();

        // 青色冰层裂缝（深青裂谷 + 亮青/纯白冰棱高光）
        const fissures = [
            [[-0.78, -0.06], [-0.3, -0.18], [0.12, 0.06], [0.56, -0.12], [0.85, 0.05]],
            [[-0.3, -0.18], [-0.14, 0.34], [0.22, 0.58]],
            [[0.12, 0.06], [0.34, -0.46]],
            [[-0.62, 0.38], [-0.14, 0.34]]
        ];
        const drawFissures = (dx, dy) => {
            for (const pts of fissures) {
                ctx.beginPath();
                ctx.moveTo(pts[0][0] * r + dx, pts[0][1] * r + dy);
                for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0] * r + dx, pts[k][1] * r + dy);
                ctx.stroke();
            }
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#004d66';
        ctx.lineWidth = Math.max(2.6, r * 0.065);
        drawFissures(0, 0);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = Math.max(1.5, r * 0.032);
        drawFissures(-1, -1);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, r * 0.018);
        drawFissures(-1.8, -1.8);

        drawCrater(ctx, -r * 0.42, -r * 0.35, r * 0.13, '#0277bd', '#ffffff');
        drawCrater(ctx, r * 0.36, r * 0.34, r * 0.11, '#0277bd', '#b2ebf2');
        ctx.restore();
    } else if (id === 'crystal') {
        // 晶漠金：鎏金沙纹 + 多棱镜晶簇切面 + 金色星芒 + 陨石坑
        ctx.save();
        ctx.translate(p.x, p.y);
        // 金沙风带
        ctx.globalAlpha = 0.38;
        ctx.fillStyle = '#c67c00';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.25, r * 1.05, r * 0.2, -0.18, 0, Math.PI * 2);
        ctx.ellipse(-r * 0.1, -r * 0.32, r * 0.95, r * 0.16, -0.15, 0, Math.PI * 2);
        ctx.fill();

        // 多面晶体簇斑块
        const facets = [
            [-0.36, -0.26, 0.28, -0.35],
            [0.24, -0.34, 0.22, 0.25],
            [-0.1, 0.12, 0.3, 0.1],
            [0.42, 0.18, 0.2, -0.2],
            [-0.44, 0.36, 0.18, 0.4]
        ];
        for (const [fx, fy, fs, ang] of facets) {
            ctx.save();
            ctx.translate(fx * r, fy * r);
            ctx.rotate(ang);
            const h = fs * r;
            const w = h * 0.62;
            // 左亮面
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = '#fffde7';
            ctx.beginPath();
            ctx.moveTo(0, -h);
            ctx.lineTo(0, h * 0.85);
            ctx.lineTo(-w, 0);
            ctx.closePath();
            ctx.fill();
            // 右金面
            ctx.fillStyle = '#ffca28';
            ctx.beginPath();
            ctx.moveTo(0, -h);
            ctx.lineTo(w, 0);
            ctx.lineTo(0, h * 0.85);
            ctx.closePath();
            ctx.fill();
            // 暗切边
            ctx.globalAlpha = 0.55;
            ctx.strokeStyle = '#7a4b00';
            ctx.lineWidth = Math.max(1, r * 0.02);
            ctx.beginPath();
            ctx.moveTo(0, -h);
            ctx.lineTo(w, 0);
            ctx.lineTo(0, h * 0.85);
            ctx.lineTo(-w, 0);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
        }
        // 受光晶面闪光星芒
        const gl = 0.65 + 0.35 * Math.sin(t * 3 + seed * 8);
        ctx.globalAlpha = gl;
        ctx.fillStyle = '#ffffff';
        const gx = -r * 0.36, gy = -r * 0.26, gs = r * 0.16;
        ctx.fillRect(gx - gs, gy - 1, gs * 2, 2);
        ctx.fillRect(gx - 1, gy - gs, 2, gs * 2);

        drawCrater(ctx, r * 0.18, r * 0.48, r * 0.13, '#6d4c00', '#ffe082');
        ctx.restore();
    } else if (id === 'green') {
        // 绿雾星球：深翡翠地貌 + 多层流动薄荷绿雾带 + 孢子微光斑块
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#0f4726';
        ctx.beginPath();
        ctx.ellipse(-r * 0.25, -r * 0.1, r * 0.45, r * 0.32, 0.4, 0, Math.PI * 2);
        ctx.ellipse(r * 0.32, r * 0.28, r * 0.38, r * 0.26, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // 流动绿雾云带
        for (let i = 0; i < 4; i++) {
            const dx = Math.sin(t * 0.35 + i * 1.9 + seed * 6) * r * 0.22;
            const cy = (-0.54 + i * 0.36) * r;
            const cw = r * (0.95 + (i % 2) * 0.25);
            const ch = r * 0.14;
            ctx.globalAlpha = 0.52;
            ctx.fillStyle = i % 2 === 0 ? '#a5f0ba' : '#69f0ae';
            roundRectPath(ctx, -cw / 2 + dx, cy - ch / 2, cw, ch, ch / 2);
            ctx.fill();
        }
        // 孢子柔光斑点
        ctx.globalAlpha = 0.6 + 0.25 * Math.sin(t * 2.2);
        ctx.fillStyle = '#e8f5e9';
        [[-0.38, -0.32, 0.08], [0.22, -0.14, 0.1], [-0.12, 0.4, 0.09], [0.4, 0.22, 0.07]].forEach(([bx, by, br]) => {
            ctx.beginPath();
            ctx.arc(bx * r, by * r, br * r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    } else if (id === 'ocean') {
        // 深蓝海洋：深邃蓝海 + 碧绿浅滩/岛屿 + 白色气旋云带 + 海面高光
        ctx.save();
        ctx.translate(p.x, p.y);
        // 浅滩青蓝环
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#29b6f6';
        ctx.beginPath();
        ctx.ellipse(-r * 0.3, -r * 0.14, r * 0.44, r * 0.28, 0.35, 0, Math.PI * 2);
        ctx.ellipse(r * 0.36, r * 0.28, r * 0.32, r * 0.21, -0.25, 0, Math.PI * 2);
        ctx.fill();

        // 翡翠岛屿大陆
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.15, r * 0.34, r * 0.2, 0.35, 0, Math.PI * 2);
        ctx.ellipse(-r * 0.12, -r * 0.26, r * 0.16, r * 0.12, -0.2, 0, Math.PI * 2);
        ctx.ellipse(r * 0.36, r * 0.28, r * 0.23, r * 0.14, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#66bb6a';
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse(-r * 0.35, -r * 0.18, r * 0.2, r * 0.11, 0.35, 0, Math.PI * 2);
        ctx.fill();

        // 飘移白云带
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = '#ffffff';
        const drift = Math.sin(t * 0.25 + seed * 5) * r * 0.12;
        roundRectPath(ctx, -r * 0.65 + drift, -r * 0.52, r * 0.85, r * 0.13, r * 0.065);
        ctx.fill();
        roundRectPath(ctx, -r * 0.18 - drift * 0.7, r * 0.08, r * 0.92, r * 0.12, r * 0.06);
        ctx.fill();
        roundRectPath(ctx, -r * 0.52 + drift * 0.5, r * 0.52, r * 0.65, r * 0.1, r * 0.05);
        ctx.fill();
        ctx.restore();
    } else {
        // 沙漠星球：红褐/赤陶风蚀沙纹 + 大峡谷裂痕 + 多级陨石坑
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#8c3d0e';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.22, r * 1.05, r * 0.18, 0.12, 0, Math.PI * 2);
        ctx.ellipse(0, r * 0.32, r * 1.05, r * 0.22, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#ffe0b2';
        ctx.beginPath();
        ctx.ellipse(-r * 0.12, 0.04 * r, r * 0.85, r * 0.12, 0.1, 0, Math.PI * 2);
        ctx.fill();
        // 峡谷带
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#4e1f05';
        ctx.lineWidth = Math.max(2, r * 0.055);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.52, r * 0.05);
        ctx.quadraticCurveTo(0, r * 0.18, r * 0.46, r * 0.02);
        ctx.stroke();

        drawCrater(ctx, -r * 0.36, -r * 0.38, r * 0.16, '#6e310c', '#ffe0b2');
        drawCrater(ctx, r * 0.34, -r * 0.24, r * 0.11, '#6e310c', '#ffcc80');
        drawCrater(ctx, -r * 0.16, r * 0.44, r * 0.14, '#5c2808', '#ffd29d');
        ctx.restore();
    }
    ctx.globalAlpha = 1;
}

export function drawPlanet(ctx, p, t, showLabel = true) {
    const time = t || 0;
    const pal = paletteOf(p);
    const id = p.type && p.type.id;
    const r = p.radius;
    const showRing = Boolean(p.hasRings || id === 'gas');
    const ringR = p.ringRadius || r * 1.8;
    const ringW = p.ringWidth || r * 0.4;

    ctx.save();
    // 饱满双层大气辉光
    const outerGlow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.88);
    outerGlow.addColorStop(0, pal.glow);
    outerGlow.addColorStop(0.38, pal.glow);
    outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.88, 0, Math.PI * 2);
    ctx.fill();

    const innerAura = ctx.createRadialGradient(p.x, p.y, r * 0.88, p.x, p.y, r * 1.26);
    innerAura.addColorStop(0, pal.light);
    innerAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.66;
    ctx.fillStyle = innerAura;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 后段光环弧
    if (showRing) drawRingHalf(ctx, p, pal, false, ringR, ringW);

    // 球体底色 + 表面层次 + 球面明暗与大气边缘高光
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    const body = ctx.createRadialGradient(p.x - r * 0.38, p.y - r * 0.38, r * 0.08, p.x, p.y, r * 1.05);
    body.addColorStop(0, pal.light);
    body.addColorStop(0.42, pal.base);
    body.addColorStop(1, pal.dark);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.clip();

    drawPlanetPattern(ctx, p, pal, r, time, showRing);

    // 统一球面晨昏线阴影，强化立体感
    const shade = ctx.createRadialGradient(p.x - r * 0.36, p.y - r * 0.36, r * 0.35, p.x + r * 0.14, p.y + r * 0.14, r * 1.15);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    shade.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(5, 5, 26, 0.62)');
    ctx.fillStyle = shade;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);

    // 受光大气边缘柔光弧
    ctx.strokeStyle = pal.light;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.96, Math.PI * 0.92, Math.PI * 1.62);
    ctx.stroke();
    ctx.restore();

    // 行星深色轮廓描边
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2.5, Math.min(4.5, r * 0.065));
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // 前段光环弧
    if (showRing) drawRingHalf(ctx, p, pal, true, ringR, ringW);

    // 名字标签：深色描边 + 圆角底衬
    if (showLabel) {
        const name = p.discovered || p.scanned ? p.name : '未知信号 ???';
        const color = p.scanned ? C.SCAN_COMPLETE : (p.discovered ? C.TEXT_HIGHLIGHT : C.TEXT_BODY);
        const border = p.scanned
            ? 'rgba(0, 200, 83, 0.72)'
            : (p.discovered ? 'rgba(255, 214, 0, 0.65)' : 'rgba(130, 177, 255, 0.4)');
        const dotColor = p.scanned ? C.SCAN_COMPLETE : (p.discovered ? C.TEXT_HIGHLIGHT : '#7986cb');
        const labelY = p.y + Math.max(r, showRing ? ringR * 0.42 : r) + 26;
        pillLabel(ctx, name, p.x, labelY, color, 'bold 16px monospace', {
            bg: 'rgba(5, 8, 28, 0.86)',
            border,
            dotColor,
            padX: 11,
            padY: 5
        });
    }
    ctx.restore();
}

// ---------- 空间站 / 小行星 ----------
function drawStation(ctx, s, t) {
    ctx.save();
    ctx.translate(s.x, s.y);

    // 空间站导航辉光
    const halo = ctx.createRadialGradient(0, 0, s.radius * 0.5, 0, 0, s.radius * 2.1);
    halo.addColorStop(0, 'rgba(33, 150, 243, 0.32)');
    halo.addColorStop(1, 'rgba(33, 150, 243, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // 旋转外环与桁架
    ctx.save();
    ctx.rotate(t * 0.22);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#90caf9';
        ctx.fillRect(s.radius * 0.42, -5, s.radius * 0.9, 10);
        ctx.strokeRect(s.radius * 0.42, -5, s.radius * 0.9, 10);
        // 太阳能板翼
        ctx.fillStyle = '#1976d2';
        ctx.fillRect(s.radius * 0.62, -13, s.radius * 0.45, 7);
        ctx.fillRect(s.radius * 0.62, 6, s.radius * 0.45, 7);
    }
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 1.32, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = s.color;
    ctx.stroke();
    ctx.restore();

    // 核心舱
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = '#e3f2fd';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = '#1e88e5';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = Math.sin(t * 4) > 0 ? '#ff5252' : '#00e676';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    pillLabel(ctx, s.name, s.x, s.y + s.radius * 1.35 + 26, C.TEXT_TITLE, 'bold 16px monospace', {
        bg: 'rgba(5, 12, 34, 0.88)',
        border: 'rgba(79, 195, 247, 0.65)',
        dotColor: '#4fc3f7'
    });
}

function drawAsteroid(ctx, a, i) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rotation);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const rr = a.radius * (0.74 + 0.26 * Math.sin(i * 3.1 + k * 2.3));
        if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(-a.radius, -a.radius, a.radius, a.radius);
    g.addColorStop(0, '#9e8fa4');
    g.addColorStop(0.55, '#6b5c70');
    g.addColorStop(1, '#3e3345');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.fillStyle = 'rgba(20, 14, 30, 0.45)';
    ctx.beginPath();
    ctx.arc(a.radius * 0.18, a.radius * 0.12, a.radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

// ---------- 飞船 ----------
function shipPath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(r * 1.15, 0);
    ctx.lineTo(-r * 0.78, -r * 0.74);
    ctx.lineTo(-r * 0.44, -r * 0.18);
    ctx.lineTo(-r * 0.56, 0);
    ctx.lineTo(-r * 0.44, r * 0.18);
    ctx.lineTo(-r * 0.78, r * 0.74);
    ctx.closePath();
}

function orderedTrail(trail) {
    if (!Array.isArray(trail) || trail.length === 0) return [];
    if (trail.length === 1) return [trail[0]];
    const firstA = typeof trail[0].alpha === 'number' ? trail[0].alpha : 1;
    const lastA = typeof trail[trail.length - 1].alpha === 'number' ? trail[trail.length - 1].alpha : 0;
    // 返回从最旧(尾端)到最新(近船)的副本，不改动原数组
    return firstA >= lastA ? [...trail].reverse() : [...trail];
}

export function drawShip(ctx, ship, t, size = 20) {
    const time = t || 0;
    const R = size * 1.35; // 放大白色三角剪影，静帧更有主角存在感
    const vx = ship.velocityX || 0;
    const vy = ship.velocityY || 0;
    const sp = Math.hypot(vx, vy);
    const power = ship.thrustPower || 0;

    // 1. 推力轨迹残影：更长更亮的连续光带 + 飞船残影轮廓 + 尾迹火点
    const pts = orderedTrail(ship.trail);
    const nozzleX = ship.x - Math.cos(ship.rotation) * R * 0.52;
    const nozzleY = ship.y - Math.sin(ship.rotation) * R * 0.52;

    if (pts.length > 0) {
        // 组合轨迹点（最旧 -> 最新 -> 当前喷口）
        const ribbon = pts.map((p, idx) => ({
            x: p.x,
            y: p.y,
            rotation: p.rotation,
            a: typeof p.alpha === 'number' ? Math.max(0.06, Math.min(1, p.alpha)) : (idx + 1) / (pts.length + 1)
        }));
        ribbon.push({ x: nozzleX, y: nozzleY, rotation: ship.rotation, a: 1 });

        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < ribbon.length - 1; i++) {
            const p0 = ribbon[i];
            const p1 = ribbon[i + 1];
            if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 200) continue; // 防止屏幕回绕拉丝
            const u = (i + 1) / Math.max(1, ribbon.length - 1);
            const taper = 0.16 + 0.84 * Math.pow(u, 0.58);
            const boost = Math.pow(p1.a, 0.62) * taper;

            // 外层冰蓝尾迹辉光带（由尾端渐亮至喷口）
            ctx.globalAlpha = boost * 0.48;
            ctx.strokeStyle = C.SHIP_ACCENT;
            ctx.lineWidth = Math.max(2, R * 0.58 * boost);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            // 内层炽金/暖橙/冰蓝渐层核心尾迹
            ctx.globalAlpha = boost * 0.86;
            ctx.strokeStyle = p1.a > 0.72 ? '#ffe082' : (p1.a > 0.42 ? '#ffab40' : '#81d4fa');
            ctx.lineWidth = Math.max(1.2, R * 0.25 * boost);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
        }

        // 沿轨迹叠加半透明飞船剪影残影
        const step = pts.length > 10 ? 2 : 1;
        for (let i = 0; i < pts.length; i += step) {
            const p = pts[i];
            const rawA = typeof p.alpha === 'number' ? p.alpha : (i + 1) / pts.length;
            const boost = Math.pow(Math.max(0.05, Math.min(1, rawA)), 0.6);
            const scale = 0.62 + 0.32 * boost;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            shipPath(ctx, R * scale);
            ctx.globalAlpha = boost * 0.22;
            ctx.fillStyle = C.SHIP_ACCENT;
            ctx.fill();
            ctx.globalAlpha = boost * 0.62;
            ctx.strokeStyle = rawA > 0.5 ? '#e1f5fe' : C.SHIP_ACCENT;
            ctx.lineWidth = Math.max(1.5, R * 0.085);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    } else if (sp > 20 && size >= 16) {
        // 无轨迹缓存但有速度时的静帧漂移尾影兜底
        const dirX = -vx / sp;
        const dirY = -vy / sp;
        const wakeLen = Math.min(125, sp * 0.42);
        ctx.save();
        const wg = ctx.createLinearGradient(nozzleX, nozzleY, nozzleX + dirX * wakeLen, nozzleY + dirY * wakeLen);
        wg.addColorStop(0, 'rgba(255, 171, 64, 0.72)');
        wg.addColorStop(0.45, 'rgba(79, 195, 247, 0.45)');
        wg.addColorStop(1, 'rgba(79, 195, 247, 0)');
        ctx.strokeStyle = wg;
        ctx.lineCap = 'round';
        ctx.lineWidth = R * 0.36;
        ctx.beginPath();
        ctx.moveTo(nozzleX, nozzleY);
        ctx.lineTo(nozzleX + dirX * wakeLen, nozzleY + dirY * wakeLen);
        ctx.stroke();
        ctx.restore();
    }

    // 2. 速度矢量虚线（先于机体或从机体前缘引出，双层描边清晰读出漂移方向）
    if (sp > 5) {
        const vxUnit = vx / sp;
        const vyUnit = vy / sp;
        const vecLen = Math.max(52, Math.min(168, sp * 0.44));
        const sx = ship.x + vxUnit * (R * 0.45);
        const sy = ship.y + vyUnit * (R * 0.45);
        const ex = ship.x + vxUnit * (R * 0.45 + vecLen);
        const ey = ship.y + vyUnit * (R * 0.45 + vecLen);
        const ang = Math.atan2(vy, vx);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.setLineDash([11, 7]);
        ctx.lineDashOffset = -time * 38;

        // 深色外衬保证虚线在亮星云/行星前同样醒目
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // 明亮金黄虚线主体
        ctx.strokeStyle = C.VELOCITY_LINE;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);

        // 矢量末端带描边箭头
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(ang) * 14, ey + Math.sin(ang) * 14);
        ctx.lineTo(ex + Math.cos(ang + 2.55) * 11, ey + Math.sin(ang + 2.55) * 11);
        ctx.lineTo(ex + Math.cos(ang) * 3, ey + Math.sin(ang) * 3);
        ctx.lineTo(ex + Math.cos(ang - 2.55) * 11, ey + Math.sin(ang - 2.55) * 11);
        ctx.closePath();
        ctx.fillStyle = C.VELOCITY_ARROW;
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();

        // 箭头核心高亮
        ctx.fillStyle = '#fff59d';
        ctx.beginPath();
        ctx.arc(ex + Math.cos(ang) * 6, ey + Math.sin(ang) * 6, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 3. 飞船本体与分层橙色尾焰
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.rotation);

    // 橙色尾焰分层（光晕 -> 外焰 -> 中焰 -> 炽白内焰 + 尾喷火星）
    if (power > 0.02) {
        const flicker = 0.88 + 0.12 * Math.sin(time * 42);
        const len = R * (1.55 + power * 1.7) * flicker;
        const nx = -R * 0.5;

        // 尾焰环境热光晕
        const plumeGlow = ctx.createRadialGradient(nx - len * 0.25, 0, R * 0.1, nx - len * 0.35, 0, len * 0.85);
        plumeGlow.addColorStop(0, 'rgba(255, 111, 0, 0.58)');
        plumeGlow.addColorStop(0.55, 'rgba(255, 160, 0, 0.22)');
        plumeGlow.addColorStop(1, 'rgba(255, 87, 34, 0)');
        ctx.fillStyle = plumeGlow;
        ctx.beginPath();
        ctx.arc(nx - len * 0.3, 0, len * 0.85, 0, Math.PI * 2);
        ctx.fill();

        // 外焰（炽橙红）
        const outerGrad = ctx.createLinearGradient(nx, 0, nx - len, 0);
        outerGrad.addColorStop(0, '#ff6d00');
        outerGrad.addColorStop(0.6, '#ff3d00');
        outerGrad.addColorStop(1, 'rgba(255, 61, 0, 0.15)');
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.moveTo(nx, -R * 0.42);
        ctx.quadraticCurveTo(nx - len * 0.48, -R * 0.36, nx - len, 0);
        ctx.quadraticCurveTo(nx - len * 0.48, R * 0.36, nx, R * 0.42);
        ctx.closePath();
        ctx.fill();

        // 中焰（金橙）
        ctx.fillStyle = C.THRUST_MEDIUM;
        ctx.beginPath();
        ctx.moveTo(nx, -R * 0.27);
        ctx.quadraticCurveTo(nx - len * 0.36, -R * 0.22, nx - len * 0.72, 0);
        ctx.quadraticCurveTo(nx - len * 0.36, R * 0.22, nx, R * 0.27);
        ctx.closePath();
        ctx.fill();

        // 内焰（亮白黄核心）
        ctx.fillStyle = '#fffde7';
        ctx.beginPath();
        ctx.moveTo(nx, -R * 0.14);
        ctx.lineTo(nx - len * 0.42, 0);
        ctx.lineTo(nx, R * 0.14);
        ctx.closePath();
        ctx.fill();

        // 确定性等离子火点
        for (let k = 0; k < 3; k++) {
            const p = ((time * 4.5 + k * 0.33) % 1 + 1) % 1;
            const sx = nx - len * (0.45 + p * 0.75);
            const sy = Math.sin(k * 2.4 + time * 18) * R * 0.16;
            ctx.globalAlpha = (1 - p) * 0.9;
            ctx.fillStyle = k === 0 ? '#ffffff' : '#ffab40';
            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(1.2, R * 0.08 * (1 - p * 0.5)), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    } else if (sp > 12 && size >= 16) {
        // 滑行漂移时的微弱姿控喷口余辉
        ctx.fillStyle = 'rgba(79, 195, 247, 0.55)';
        ctx.beginPath();
        ctx.moveTo(-R * 0.52, -R * 0.16);
        ctx.lineTo(-R * 0.88, 0);
        ctx.lineTo(-R * 0.52, R * 0.16);
        ctx.closePath();
        ctx.fill();
    }

    // 尾喷口金属座
    ctx.fillStyle = '#455a64';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1, R * 0.085);
    ctx.fillRect(-R * 0.62, -R * 0.2, R * 0.2, R * 0.4);
    ctx.strokeRect(-R * 0.62, -R * 0.2, R * 0.2, R * 0.4);

    // 白色三角剪影主体（双侧微明暗分层增强立体感）
    shipPath(ctx, R);
    ctx.fillStyle = C.SHIP_BODY;
    ctx.fill();

    // 下翼淡银灰阴影面
    ctx.save();
    shipPath(ctx, R);
    ctx.clip();
    ctx.fillStyle = '#d8e6f5';
    ctx.beginPath();
    ctx.moveTo(R * 1.15, 0);
    ctx.lineTo(-R * 0.85, 0);
    ctx.lineTo(-R * 0.85, R * 0.85);
    ctx.lineTo(R * 1.15, R * 0.85);
    ctx.closePath();
    ctx.fill();

    // 机翼青色识别条纹
    ctx.fillStyle = C.SHIP_ACCENT;
    ctx.fillRect(-R * 0.48, -R * 0.52, R * 0.26, R * 0.1);
    ctx.fillRect(-R * 0.48, R * 0.42, R * 0.26, R * 0.1);
    ctx.restore();

    // 粗实深色外描边
    shipPath(ctx, R);
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.2, R * 0.148);
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // 中脊线条
    ctx.strokeStyle = 'rgba(13, 36, 77, 0.28)';
    ctx.lineWidth = Math.max(0.8, R * 0.045);
    ctx.beginPath();
    ctx.moveTo(R * 0.92, 0);
    ctx.lineTo(-R * 0.42, 0);
    ctx.stroke();

    // 流线型座舱盖 + 明亮白色反光亮点
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(R * 0.16, 0, R * 0.3, R * 0.155, 0, 0, Math.PI * 2);
    const canopy = ctx.createLinearGradient(R * 0.36, -R * 0.14, -R * 0.08, R * 0.14);
    canopy.addColorStop(0, '#e1f5fe');
    canopy.addColorStop(0.45, C.SHIP_ACCENT);
    canopy.addColorStop(1, '#01579b');
    ctx.fillStyle = canopy;
    ctx.fill();
    ctx.lineWidth = Math.max(1, R * 0.075);
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // 座舱高光亮点
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(R * 0.24, -R * 0.045, R * 0.11, R * 0.045, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(R * 0.06, -R * 0.055, R * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
}

// ---------- 扫描圈 / 航线 ----------
function drawScan(ctx, scan, t) {
    const d = scan && (typeof scan.getScanRenderData === 'function' ? scan.getScanRenderData() : scan);
    if (!d || d.x === undefined) return;
    const accent = d.color || C.SCAN_RING;
    const baseR = Math.max(28, d.radius || 28);
    const prog = Math.max(0, Math.min(1, d.progress || 0));

    ctx.save();

    // 扫描辐射面填充
    const rg = ctx.createRadialGradient(d.x, d.y, baseR * 0.15, d.x, d.y, baseR);
    rg.addColorStop(0, 'rgba(0, 229, 255, 0.02)');
    rg.addColorStop(0.75, d.fillColor || C.SCAN_FILL);
    rg.addColorStop(1, d.complete ? 'rgba(0, 200, 83, 0.32)' : 'rgba(0, 229, 255, 0.34)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(d.x, d.y, baseR, 0, Math.PI * 2);
    ctx.fill();

    // 扫描圈双环扩散（相位错开，静帧也清晰可见内外双扩散环）
    for (let k = 0; k < 2; k++) {
        const f = ((t * 0.65 + 0.24 + k * 0.48) % 1 + 1) % 1;
        const waveR = baseR * (0.58 + f * 0.62);
        const waveA = (1 - f) * 0.92;
        // 外晕
        ctx.globalAlpha = waveA * 0.35;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(d.x, d.y, waveR, 0, Math.PI * 2);
        ctx.stroke();
        // 锐利环线
        ctx.globalAlpha = waveA;
        ctx.strokeStyle = k === 0 ? accent : '#e0f7fa';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(d.x, d.y, waveR, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 旋转虚线外校准环
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(t * 0.45);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, baseR * 1.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 进度底轨与高亮进度弧
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(d.x, d.y, baseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(d.x, d.y, baseR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
    ctx.stroke();

    // 进度弧前沿亮点
    const tipAng = -Math.PI / 2 + Math.PI * 2 * prog;
    const tipX = d.x + Math.cos(tipAng) * baseR;
    const tipY = d.y + Math.sin(tipAng) * baseR;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
    ctx.fill();

    // 四向刻度针
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(d.x + Math.cos(a) * (baseR - 8), d.y + Math.sin(a) * (baseR - 8));
        ctx.lineTo(d.x + Math.cos(a) * (baseR + 12), d.y + Math.sin(a) * (baseR + 12));
        ctx.stroke();
    }

    // 目标落点十字标记（中心十字准星 + 四角锁定框）
    const crossIn = 8;
    const crossOut = Math.max(20, Math.min(34, baseR * 0.28));
    const drawCross = () => {
        ctx.beginPath();
        ctx.moveTo(d.x - crossOut, d.y);
        ctx.lineTo(d.x - crossIn, d.y);
        ctx.moveTo(d.x + crossIn, d.y);
        ctx.lineTo(d.x + crossOut, d.y);
        ctx.moveTo(d.x, d.y - crossOut);
        ctx.lineTo(d.x, d.y - crossIn);
        ctx.moveTo(d.x, d.y + crossIn);
        ctx.lineTo(d.x, d.y + crossOut);
        ctx.stroke();
    };
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 6;
    drawCross();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    drawCross();

    // 中心锁定环与落点红/青芯
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(d.x, d.y, crossIn, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = d.complete ? C.SCAN_COMPLETE : '#ffea00';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 四角 L 形锁定框
    const boxR = Math.max(24, Math.min(44, baseR * 0.36));
    const arm = Math.max(8, boxR * 0.35);
    const drawBrackets = () => {
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            ctx.moveTo(d.x + sx * boxR, d.y + sy * (boxR - arm));
            ctx.lineTo(d.x + sx * boxR, d.y + sy * boxR);
            ctx.lineTo(d.x + sx * (boxR - arm), d.y + sy * boxR);
        }
        ctx.stroke();
    };
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    drawBrackets();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    drawBrackets();

    // SCANNING 百分比标签带高对比底衬 + 迷你进度条
    const txt = d.complete ? 'SCAN COMPLETE' : `SCANNING ${Math.round(prog * 100)}%`;
    const tagY = d.y > 20 ? Math.max(52, d.y - baseR - 26) : d.y - baseR - 26;
    ctx.font = 'bold 18px monospace';
    const tw = ctx.measureText(txt).width;
    const bw = tw + 34;
    const bh = 34;
    const bx = d.x - bw / 2;
    const by = tagY - bh / 2;

    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(5, 10, 30, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = accent;
    ctx.stroke();

    // 底衬内底部迷你进度条
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(bx + 8, by + bh - 6, bw - 16, 3);
    ctx.fillStyle = accent;
    ctx.fillRect(bx + 8, by + bh - 6, (bw - 16) * prog, 3);

    // 闪烁状态点 + 文字
    ctx.fillStyle = d.complete ? C.SCAN_COMPLETE : (Math.sin(t * 8) > 0 ? '#ffea00' : accent);
    ctx.beginPath();
    ctx.arc(bx + 13, tagY - 1, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(txt, d.x + 6, tagY - 1);
    ctx.fillStyle = d.complete ? '#b9f6ca' : '#e0f7fa';
    ctx.fillText(txt, d.x + 6, tagY - 1);

    ctx.restore();
}

function drawRoutes(ctx, routes, t, width = 3.5, showChevrons = false) {
    if (!routes || routes.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';

    // 外层金色柔光底线
    ctx.strokeStyle = 'rgba(255, 214, 0, 0.24)';
    ctx.lineWidth = width * 2.6;
    ctx.setLineDash([]);
    for (const r of routes) {
        ctx.beginPath();
        ctx.moveTo(r.from.x, r.from.y);
        ctx.lineTo(r.to.x, r.to.y);
        ctx.stroke();
    }

    // 主航线动态虚线
    ctx.setLineDash([14, 8]);
    ctx.lineDashOffset = -t * 32;
    ctx.lineWidth = width;
    ctx.strokeStyle = '#ffd600';
    for (const r of routes) {
        ctx.beginPath();
        ctx.moveTo(r.from.x, r.from.y);
        ctx.lineTo(r.to.x, r.to.y);
        ctx.stroke();
    }

    // 亮白细芯让虚线在高亮背景上也清晰
    ctx.lineWidth = Math.max(1.2, width * 0.35);
    ctx.strokeStyle = 'rgba(255, 253, 231, 0.78)';
    for (const r of routes) {
        ctx.beginPath();
        ctx.moveTo(r.from.x, r.from.y);
        ctx.lineTo(r.to.x, r.to.y);
        ctx.stroke();
    }
    ctx.setLineDash([]);

    if (showChevrons) {
        for (const r of routes) {
            const mx = (r.from.x + r.to.x) / 2;
            const my = (r.from.y + r.to.y) / 2;
            const ang = Math.atan2(r.to.y - r.from.y, r.to.x - r.from.x);
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(7, 0);
            ctx.lineTo(-5, -6);
            ctx.lineTo(-2, 0);
            ctx.lineTo(-5, 6);
            ctx.closePath();
            ctx.fillStyle = '#fff59d';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = OUTLINE;
            ctx.stroke();
            ctx.restore();
        }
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

    drawRoutes(ctx, getRevealedRoutes(state), t, 3.5, true);
    if (world.homeStation) drawStation(ctx, world.homeStation, t);
    (world.asteroids || []).forEach((a, i) => drawAsteroid(ctx, a, i));
    for (const p of world.planets || []) drawPlanet(ctx, p, t);
    if (state.scan) drawScan(ctx, state.scan, t);
    if (state.ship) drawShip(ctx, state.ship, t);
    ctx.restore();
}

// ---------- 入口：星系全图 ----------
export function drawChart(ctx, state) {
    const t = nowSec(state);
    const world = state.world;

    // 暗化全屏背景，保留右侧日志面板空间（x > 930 留白不重叠）
    ctx.fillStyle = 'rgba(4, 6, 22, 0.88)';
    ctx.fillRect(0, 0, W, H);

    // 图表主框：完全避开左上舰桥面板（y <= 252）与右上发现日志面板（x >= 860）
    const mx = 16;
    const my = 264;
    const mw = 828;
    const mh = 440;
    const headerH = 44;
    const legendH = 60;
    const mapX = mx + 12;
    const mapY = my + headerH + 8;
    const mapW = mw - 24;
    const mapH = mh - headerH - legendH - 22;

    // 主框底板与发光描边
    ctx.save();
    roundRectPath(ctx, mx, my, mw, mh, 12);
    ctx.fillStyle = '#090d2a';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.HUD_BORDER;
    ctx.stroke();

    // 内部标题栏（位于图表区内安全位置，不被任何面板遮挡）
    roundRectPath(ctx, mx + 2, my + 2, mw - 4, headerH, 10);
    const hdrGrad = ctx.createLinearGradient(mx, my, mx + mw, my);
    hdrGrad.addColorStop(0, 'rgba(13, 40, 108, 0.92)');
    hdrGrad.addColorStop(0.5, 'rgba(20, 56, 138, 0.92)');
    hdrGrad.addColorStop(1, 'rgba(13, 40, 108, 0.92)');
    ctx.fillStyle = hdrGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(79, 195, 247, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx + 12, my + headerH + 2);
    ctx.lineTo(mx + mw - 12, my + headerH + 2);
    ctx.stroke();

    label(ctx, 'GALAXY CHART · 星系全图', mx + mw / 2, my + headerH / 2 + 2, C.TEXT_TITLE, 'bold 24px monospace');

    // 标题栏左右导航摘要
    const totalPlanets = world && world.planets ? world.planets.length : 0;
    const scannedCount = world && world.planets ? world.planets.filter(p => p.scanned).length : 0;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#82b1ff';
    ctx.fillText('NAV · SECTOR 01', mx + 18, my + headerH / 2 + 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = scannedCount === totalPlanets && totalPlanets > 0 ? C.SCAN_COMPLETE : C.TEXT_HIGHLIGHT;
    ctx.fillText(`已扫描 ${scannedCount}/${totalPlanets}`, mx + mw - 18, my + headerH / 2 + 2);

    // 地图视口底板
    roundRectPath(ctx, mapX, mapY, mapW, mapH, 8);
    ctx.fillStyle = '#060920';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(92, 107, 192, 0.55)';
    ctx.stroke();
    ctx.restore();

    if (world) {
        // 映射整个可飞区域（含外圈行星轨道与标签留白）
        const PAD = 175;
        const s = Math.min(mapW / (W + PAD * 2), mapH / (H + PAD * 2)) * 0.94;
        const ox = mapX + (mapW - (W + PAD * 2) * s) / 2 + PAD * s;
        const oy = mapY + (mapH - (H + PAD * 2) * s) / 2 + PAD * s;
        const map = (o) => ({ x: ox + o.x * s, y: oy + o.y * s });

        ctx.save();
        roundRectPath(ctx, mapX, mapY, mapW, mapH, 8);
        ctx.clip();

        // 战术坐标网格
        ctx.strokeStyle = 'rgba(79, 195, 247, 0.08)';
        ctx.lineWidth = 1;
        for (let gx = mapX + 60; gx < mapX + mapW; gx += 60) {
            ctx.beginPath();
            ctx.moveTo(gx, mapY);
            ctx.lineTo(gx, mapY + mapH);
            ctx.stroke();
        }
        for (let gy = mapY + 60; gy < mapY + mapH; gy += 60) {
            ctx.beginPath();
            ctx.moveTo(mapX, gy);
            ctx.lineTo(mapX + mapW, gy);
            ctx.stroke();
        }

        // 中心轨道参考同心圆
        if (world.homeStation) {
            const hc = map(world.homeStation);
            ctx.strokeStyle = 'rgba(130, 177, 255, 0.14)';
            ctx.setLineDash([4, 6]);
            for (const p of world.planets || []) {
                if (!p.orbitDistance) continue;
                ctx.beginPath();
                ctx.arc(hc.x, hc.y, p.orbitDistance * s, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.setLineDash([]);
        }

        // 醒目航线虚线 + 方向箭头
        const mappedRoutes = getRevealedRoutes(state).map(r => ({ from: map(r.from), to: map(r.to) }));
        drawRoutes(ctx, mappedRoutes, t, 4.5, true);

        // 母星空间站图标
        if (world.homeStation) {
            const h = map(world.homeStation);
            const hGlow = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, 26);
            hGlow.addColorStop(0, 'rgba(33, 150, 243, 0.55)');
            hGlow.addColorStop(1, 'rgba(33, 150, 243, 0)');
            ctx.fillStyle = hGlow;
            ctx.beginPath();
            ctx.arc(h.x, h.y, 26, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(h.x, h.y);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = world.homeStation.color;
            ctx.fillRect(-10, -10, 20, 20);
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#ffffff';
            ctx.strokeRect(-10, -10, 20, 20);
            ctx.restore();
            pillLabel(ctx, 'HOME 母星', h.x, h.y + 27, C.TEXT_TITLE, 'bold 13px monospace', {
                border: 'rgba(79, 195, 247, 0.7)', padX: 7, padY: 3
            });
        }

        // 星系行星
        for (const p of world.planets || []) {
            const m = map(p);
            const cr = Math.max(13, Math.min(28, p.radius * s * 0.72));
            const rr = cr * 1.75;
            const rw = Math.max(4, cr * 0.36);

            // 已扫描/已发现状态外环
            if (p.scanned || p.discovered) {
                ctx.save();
                ctx.strokeStyle = p.scanned ? C.SCAN_COMPLETE : C.TEXT_HIGHLIGHT;
                ctx.globalAlpha = 0.75;
                ctx.lineWidth = 2.5;
                ctx.setLineDash(p.scanned ? [] : [5, 4]);
                ctx.beginPath();
                ctx.arc(m.x, m.y, cr + 7, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            drawPlanet(ctx, {
                ...p,
                x: m.x,
                y: m.y,
                radius: cr,
                ringRadius: rr,
                ringWidth: rw
            }, t, false);

            const known = p.discovered || p.scanned;
            const shortName = known ? (p.name || '行星').split(' ')[0] : '???';
            const ly = Math.min(mapY + mapH - 16, m.y + cr + 18);
            const lx = Math.max(mapX + 46, Math.min(mapX + mapW - 46, m.x));
            pillLabel(ctx, shortName, lx, ly, p.scanned ? C.SCAN_COMPLETE : (known ? C.TEXT_HIGHLIGHT : C.TEXT_BODY), 'bold 13px monospace', {
                bg: 'rgba(5, 8, 28, 0.88)',
                border: p.scanned ? 'rgba(0, 200, 83, 0.72)' : 'rgba(130, 177, 255, 0.38)',
                padX: 7,
                padY: 3
            });
        }

        // 醒目飞船位置标记（双脉冲信标环 + 十字方位刻度 + 白色飞船 + 底衬标牌）
        if (state.ship) {
            const m = map(state.ship);
            const p1 = 22 + Math.sin(t * 5) * 5;
            const p2 = 34 + Math.cos(t * 3.5) * 4;

            const sGlow = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, 38);
            sGlow.addColorStop(0, 'rgba(255, 214, 0, 0.45)');
            sGlow.addColorStop(0.55, 'rgba(0, 229, 255, 0.2)');
            sGlow.addColorStop(1, 'rgba(0, 229, 255, 0)');
            ctx.fillStyle = sGlow;
            ctx.beginPath();
            ctx.arc(m.x, m.y, 38, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.arc(m.x, m.y, p2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.strokeStyle = C.TEXT_HIGHLIGHT;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(m.x, m.y, p1, 0, Math.PI * 2);
            ctx.stroke();

            // 飞船标记四向准星小刻度
            for (let i = 0; i < 4; i++) {
                const a = (i * Math.PI) / 2;
                ctx.beginPath();
                ctx.moveTo(m.x + Math.cos(a) * (p1 + 3), m.y + Math.sin(a) * (p1 + 3));
                ctx.lineTo(m.x + Math.cos(a) * (p1 + 10), m.y + Math.sin(a) * (p1 + 10));
                ctx.stroke();
            }
            ctx.restore();

            drawShip(ctx, { x: m.x, y: m.y, rotation: state.ship.rotation, trail: [] }, t, 12);

            const tagY = m.y - 30 > mapY + 18 ? m.y - 32 : m.y + 34;
            pillLabel(ctx, '飞船 SHIP', Math.max(mapX + 54, Math.min(mapX + mapW - 54, m.x)), tagY, '#fff59d', 'bold 12px monospace', {
                bg: 'rgba(12, 18, 46, 0.92)',
                border: '#ffd600',
                padX: 7,
                padY: 3
            });
        }

        ctx.restore();
    }

    // 底部图例横条（完全画在图表区内部，绝不与右侧日志面板重叠）
    drawBottomLegend(ctx, mx + 12, my + mh - legendH - 8, mw - 24, legendH);
}

function drawBottomLegend(ctx, x, y, w, h) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fillStyle = 'rgba(12, 20, 56, 0.94)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = C.LOG_BORDER;
    ctx.stroke();

    // 左侧“图例”标签块
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = C.TEXT_HIGHLIGHT;
    ctx.fillText('图例', x + 14, y + 19);
    ctx.fillStyle = '#82b1ff';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('LEGEND', x + 12, y + 43);

    ctx.strokeStyle = 'rgba(130, 177, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 66, y + 8);
    ctx.lineTo(x + 66, y + h - 8);
    ctx.stroke();

    // 第一行：7 类行星色标
    const planetItems = [
        ['lava', '熔岩'], ['ice', '冰原'], ['gas', '气态'], ['crystal', '晶漠'],
        ['green', '绿雾'], ['ocean', '海洋'], ['desert', '沙漠']
    ];
    const startX = x + 78;
    const usableW = w - 88;
    const pSlot = usableW / planetItems.length;
    const row1Y = y + 19;

    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    planetItems.forEach(([id, name], i) => {
        const ix = startX + i * pSlot;
        const pal = PALETTES[id];
        ctx.fillStyle = pal.base;
        ctx.beginPath();
        ctx.arc(ix + 10, row1Y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = OUTLINE;
        ctx.stroke();
        // 气态图标补一笔微光环
        if (id === 'gas') {
            ctx.save();
            ctx.translate(ix + 10, row1Y);
            ctx.rotate(-0.25);
            ctx.scale(1, 0.35);
            ctx.strokeStyle = pal.light;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        ctx.fillStyle = C.LOG_TEXT;
        ctx.fillText(name, ix + 25, row1Y + 0.5);
    });

    // 第二行：空间站 / 飞船 / 航线 / 已扫描标记
    const row2Y = y + 45;
    const navSlot = usableW / 4;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // 1) 母星空间站
    let nx = startX;
    ctx.save();
    ctx.translate(nx + 10, row2Y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#2196f3';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-6, -6, 12, 12);
    ctx.restore();
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('母星空间站', nx + 26, row2Y + 0.5);

    // 2) 飞船位置
    nx = startX + navSlot;
    ctx.strokeStyle = C.TEXT_HIGHLIGHT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nx + 12, row2Y, 10, 0, Math.PI * 2);
    ctx.stroke();
    drawShip(ctx, { x: nx + 12, y: row2Y, rotation: 0, trail: [] }, 0, 6);
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('飞船位置', nx + 29, row2Y + 0.5);

    // 3) 已揭示航线
    nx = startX + navSlot * 2;
    drawRoutes(ctx, [{ from: { x: nx + 2, y: row2Y }, to: { x: nx + 34, y: row2Y } }], 0, 3, false);
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('已揭示航线', nx + 42, row2Y + 0.5);

    // 4) 已扫描行星
    nx = startX + navSlot * 3;
    ctx.strokeStyle = C.SCAN_COMPLETE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(nx + 10, row2Y, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = C.SCAN_COMPLETE;
    ctx.beginPath();
    ctx.arc(nx + 10, row2Y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.LOG_TEXT;
    ctx.fillText('已扫描星球', nx + 26, row2Y + 0.5);

    ctx.restore();
}

// ---------- 入口：地表横版场景 ----------
function drawMountainLayer(ctx, baseY, color, rimColor, freq, amp, seed, jagged, alpha = 1) {
    ctx.save();
    const pts = [];
    const step = jagged ? 28 : 36;
    for (let x = 0; x <= W + step; x += step) {
        const px = Math.min(W, x);
        const w1 = Math.sin(px * 0.0045 * freq + seed);
        const w2 = Math.sin(px * 0.013 * freq + seed * 2.1) * 0.45;
        const ridge = jagged ? (1 - Math.abs(Math.sin(px * 0.0085 * freq + seed * 1.4))) * 0.9 - 0.35 : 0;
        pts.push([px, baseY + (w1 + w2 + ridge) * amp]);
    }

    ctx.beginPath();
    ctx.moveTo(0, H);
    for (const [px, py] of pts) ctx.lineTo(px, py);
    ctx.lineTo(W, H);
    ctx.closePath();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    // 沿山脊线叠一层受光亮脊，强化分层远山轮廓层次
    if (rimColor && pts.length > 1) {
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = rimColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1] + 2);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1] + 2);
        ctx.stroke();
    }
    ctx.restore();
}

export function drawSurfaceScene(ctx, state) {
    const sf = state.surface;
    if (!sf) return;
    const d = typeof sf.getRenderData === 'function' ? sf.getRenderData() : sf;
    const t = nowSec(state);
    const planet = sf.planet || d.planet || {};
    const pal = paletteOf(planet);
    const hy = d.horizonY ?? H * 0.5;
    const seed = hashSeed(planet.name || (planet.type && planet.type.id) || 'surface') * 12;

    // 1. 异星深空渐层天空
    const sky = ctx.createLinearGradient(0, 0, 0, hy + 20);
    sky.addColorStop(0, '#040518');
    sky.addColorStop(0.45, pal.skyTint || '#12133a');
    sky.addColorStop(0.84, pal.dark);
    sky.addColorStop(1, pal.base);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, hy + 24);

    // 地平线大气柔辉带
    const horGlow = ctx.createLinearGradient(0, hy - 90, 0, hy + 15);
    horGlow.addColorStop(0, 'rgba(0, 0, 0, 0)');
    horGlow.addColorStop(0.75, pal.glow);
    horGlow.addColorStop(1, pal.light);
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = horGlow;
    ctx.fillRect(0, hy - 90, W, 105);
    ctx.restore();

    // 补充高空微星点（确定性排布，保证天空永远繁星清透）
    for (let i = 0; i < 65; i++) {
        const sx = ((i * 197.3 + seed * 83) % W + W) % W;
        const sy = ((i * 71.7 + seed * 41) % (hy * 0.78) + hy * 0.78) % (hy * 0.78);
        const fade = Math.max(0.12, 1 - sy / (hy * 0.85));
        const tw = 0.65 + 0.35 * Math.sin(t * (1.2 + (i % 5) * 0.4) + i);
        ctx.globalAlpha = fade * tw * 0.85;
        ctx.fillStyle = i % 7 === 0 ? C.STAR_TWINKLE : C.STAR_BRIGHT;
        const sz = i % 11 === 0 ? 2.6 : 1.5;
        ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.globalAlpha = 1;

    // 渲染场景天空元素（星点 / 母星 / 远景带环行星）
    let hasDistantRinged = false;
    for (const e of d.skyElements || []) {
        if (e.type === 'star') {
            const tw = 0.7 + 0.3 * Math.sin(t * (e.twinkleSpeed || 1.5) + (e.twinklePhase || 0));
            ctx.globalAlpha = Math.min(1, (e.brightness ?? 0.8) * tw);
            ctx.fillStyle = (e.radius || 1) > 1.4 ? C.STAR_TWINKLE : C.STAR_BRIGHT;
            const sr = Math.max(1.5, (e.radius || 1) * 1.5);
            ctx.beginPath();
            ctx.arc(e.x, e.y, sr * 0.65, 0, Math.PI * 2);
            ctx.fill();
            if (sr > 2.3) {
                ctx.globalAlpha *= 0.55;
                ctx.fillRect(e.x - sr * 2.2, e.y - 0.5, sr * 4.4, 1);
                ctx.fillRect(e.x - 0.5, e.y - sr * 2.2, 1, sr * 4.4);
            }
        } else if (e.type === 'homestar') {
            const hg = ctx.createRadialGradient(e.x, e.y, e.radius * 0.7, e.x, e.y, (e.glowRadius || e.radius * 1.7) * 1.4);
            hg.addColorStop(0, e.color || '#4fc3f7');
            hg.addColorStop(1, 'rgba(79, 195, 247, 0)');
            ctx.globalAlpha = 0.48;
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.arc(e.x, e.y, (e.glowRadius || e.radius * 1.7) * 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 0.92;
            drawPlanet(ctx, { x: e.x, y: e.y, radius: e.radius, type: { id: 'ocean' }, name: 'Home' }, t, false);
        } else if (e.type === 'ring') {
            hasDistantRinged = true;
            ctx.globalAlpha = 0.88;
            drawPlanet(ctx, {
                x: e.x,
                y: e.y,
                radius: e.radius * 0.48,
                type: { id: 'gas' },
                name: 'GasNeighbor',
                hasRings: true,
                ringRadius: e.radius,
                ringWidth: e.width
            }, t, false);
        }
        ctx.globalAlpha = 1;
    }

    // 若该行星无自带天空环元素，在左天际补一颗柔和远景带环巨行星与微月，增强太空奇观感
    if (!hasDistantRinged) {
        ctx.save();
        ctx.globalAlpha = 0.84;
        drawPlanet(ctx, {
            x: W * 0.19,
            y: hy * 0.55,
            radius: 34,
            type: { id: 'gas' },
            name: 'SkyGiant',
            hasRings: true,
            ringRadius: 68,
            ringWidth: 14
        }, t, false);
        ctx.restore();
    }
    // 远景小卫星（中右高空）
    ctx.save();
    drawPlanet(ctx, {
        x: W * 0.64,
        y: hy * 0.34,
        radius: 13,
        type: { id: 'ice' },
        name: 'SkyMoon',
        hasRings: false
    }, t, false);
    // 轻度大气薄纱让远景天体自然融入异星天空
    const skyVeil = ctx.createLinearGradient(0, 0, 0, hy);
    skyVeil.addColorStop(0, 'rgba(6, 8, 28, 0.08)');
    skyVeil.addColorStop(1, pal.skyTint || '#12133a');
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = skyVeil;
    ctx.fillRect(0, 0, W, hy);
    ctx.restore();

    // 2. 四层远山与地表地貌剪影（远雾剪影 -> 峻岭山脊 -> 中景丘陵 -> 近景可驶台地）
    drawMountainLayer(ctx, hy - 54, '#141538', pal.glow, 0.75, 48, seed + 1.2, true, 0.78);

    // 山脚大气薄雾隔离远山与中景
    const mist = ctx.createLinearGradient(0, hy - 55, 0, hy + 20);
    mist.addColorStop(0, 'rgba(0, 0, 0, 0)');
    mist.addColorStop(0.7, pal.glow);
    mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = mist;
    ctx.fillRect(0, hy - 55, W, 75);
    ctx.restore();

    drawMountainLayer(ctx, hy - 14, pal.dark, pal.light, 1.15, 34, seed + 3.4, true, 0.96);
    drawMountainLayer(ctx, hy + 28, pal.base, pal.light, 1.45, 22, seed + 5.7, false, 1);

    // 前景行车平原（立体深度渐变 + 地面肌理线）
    const fgGrad = ctx.createLinearGradient(0, hy + 60, 0, H);
    fgGrad.addColorStop(0, pal.base);
    fgGrad.addColorStop(0.35, pal.dark);
    fgGrad.addColorStop(1, '#120e22');
    drawMountainLayer(ctx, hy + 78, fgGrad, pal.glow, 1.85, 14, seed + 8.1, false, 1);

    // 前景微弱地形等高肌理线
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 2;
    for (let li = 0; li < 4; li++) {
        const yBase = hy + 115 + li * 62;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 64) {
            const y = yBase + Math.sin(x * 0.008 + li * 1.7 + seed) * 10;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    ctx.restore();

    // 3. 按 Y 深度排序绘制地表特征与样本晶簇（不修改原数组）
    const features = [...(d.features || [])].sort((a, b) => a.y - b.y);
    for (const f of features) drawFeature(ctx, f, pal, t);

    const samples = [...(d.samplePoints || [])].sort((a, b) => a.y - b.y);
    for (const sp of samples) drawCrystalCluster(ctx, sp, t);

    // 4. 探测车（放大约 1.6 倍且完整入画）
    if (d.rover) drawRover(ctx, d.rover, t);

    // 5. 地表抬头与采集进度条（居中于左右 HUD 面板之间的安全区 x=392..860）
    const n = d.rover ? d.rover.samples : 0;
    const max = d.rover ? d.rover.maxSamples : 0;
    const topCx = 626;
    pillLabel(ctx, `地表探测 · ${planet.name || ''}`, topCx, 32, C.TEXT_TITLE, 'bold 18px monospace', {
        bg: 'rgba(5, 10, 30, 0.86)',
        border: 'rgba(79, 195, 247, 0.65)',
        padX: 14,
        padY: 6
    });
    pillLabel(ctx, `样本 ${n}/${max}   点击地面驱动探测车`, topCx, 68, C.TEXT_HIGHLIGHT, 'bold 15px monospace', {
        bg: 'rgba(5, 10, 30, 0.8)',
        border: 'rgba(255, 214, 0, 0.5)',
        padX: 12,
        padY: 4
    });

    const prog = Math.max(0, Math.min(1, sf.progress ?? 0));
    const barW = 420;
    const barH = 18;
    const barX = W / 2 - barW / 2;
    const barY = H - 34;
    ctx.save();
    roundRectPath(ctx, barX, barY, barW, barH, 9);
    ctx.fillStyle = 'rgba(5, 8, 28, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.7)';
    ctx.stroke();

    if (prog > 0.005) {
        roundRectPath(ctx, barX + 3, barY + 3, Math.max(8, (barW - 6) * prog), barH - 6, 6);
        const bg = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        bg.addColorStop(0, C.SCAN_RING);
        bg.addColorStop(1, C.SCAN_COMPLETE);
        ctx.fillStyle = bg;
        ctx.fill();
    }
    ctx.restore();
}

function drawCrystalPrisms(ctx, x, y, scaleR, mainCol, lightCol, darkCol, count, t, sparkle) {
    // 地面柔光与投影
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, scaleR * 1.15, scaleR * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const n = Math.max(4, Math.min(7, count));
    for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; // -1..1
        const centerBoost = 1 - Math.abs(u) * 0.42;
        const tilt = u * 0.42;
        const h = scaleR * (1.25 + centerBoost * 1.15) * (0.88 + 0.16 * Math.abs(Math.sin(i * 2.3)));
        const w = scaleR * (0.26 + centerBoost * 0.14);
        const bx = x + u * scaleR * 0.58;
        const by = y + Math.abs(u) * 3;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(tilt);

        // 左受光晶面
        ctx.fillStyle = lightCol;
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(-w, -h * 0.22);
        ctx.lineTo(-w * 0.72, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        // 右侧主体晶面
        ctx.fillStyle = i % 2 === 0 ? mainCol : darkCol;
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(w, -h * 0.22);
        ctx.lineTo(w * 0.72, 0);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();

        // 晶棱外描边
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = OUTLINE;
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(w, -h * 0.22);
        ctx.lineTo(w * 0.72, 0);
        ctx.lineTo(-w * 0.72, 0);
        ctx.lineTo(-w, -h * 0.22);
        ctx.closePath();
        ctx.stroke();

        // 中心明脊高光
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -h + 2);
        ctx.lineTo(0, -2);
        ctx.stroke();
        ctx.restore();
    }

    if (sparkle) {
        const sp = 0.55 + 0.45 * Math.sin(t * 4.2 + x * 0.1);
        ctx.save();
        ctx.globalAlpha = sp;
        ctx.fillStyle = '#ffffff';
        const sy = y - scaleR * 2.15;
        ctx.fillRect(x - 7, sy - 1, 14, 2);
        ctx.fillRect(x - 1, sy - 7, 2, 14);
        ctx.restore();
    }
}

function drawFeature(ctx, f, pal, t) {
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = OUTLINE;

    if (f.type === 'lava') {
        const rx = Math.max(18, f.radius * 1.15);
        const ry = rx * 0.38;
        const glowAmt = 0.6 + (f.glow ?? 0.6) * 0.4;

        // 宽范围地面熔岩热光晕
        const aura = ctx.createRadialGradient(f.x, f.y, rx * 0.2, f.x, f.y, rx * 1.95);
        aura.addColorStop(0, 'rgba(255, 145, 0, 0.58)');
        aura.addColorStop(0.5, 'rgba(255, 61, 0, 0.28)');
        aura.addColorStop(1, 'rgba(255, 61, 0, 0)');
        ctx.globalAlpha = glowAmt;
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, rx * 1.95, ry * 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // 焦黑火山岩池沿
        ctx.fillStyle = '#2d0c05';
        ctx.beginPath();
        ctx.ellipse(f.x, f.y + 2, rx * 1.1, ry * 1.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 熔岩分层液面（炽红 -> 金橙 -> 亮黄核心）
        const poolGrad = ctx.createRadialGradient(f.x, f.y, rx * 0.08, f.x, f.y, rx);
        poolGrad.addColorStop(0, '#fff9c4');
        poolGrad.addColorStop(0.4, '#ffab00');
        poolGrad.addColorStop(0.78, '#ff5722');
        poolGrad.addColorStop(1, '#b71c1c');
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 表面流动炽黄光斑
        ctx.globalAlpha = 0.78 * glowAmt;
        ctx.fillStyle = '#fffde7';
        const drift = Math.sin(t * 2 + f.x * 0.05) * rx * 0.16;
        ctx.beginPath();
        ctx.ellipse(f.x + drift, f.y, rx * 0.42, ry * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();

        // 上升火星微粒
        for (let k = 0; k < 3; k++) {
            const p = ((t * 0.7 + k * 0.33 + f.x * 0.01) % 1 + 1) % 1;
            const ex = f.x + Math.sin(p * 6 + k * 2) * rx * 0.45;
            const ey = f.y - p * (28 + rx * 0.5);
            ctx.globalAlpha = (1 - p) * 0.9;
            ctx.fillStyle = k === 0 ? '#fff59d' : '#ff9100';
            ctx.beginPath();
            ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (f.type === 'crystal' || f.type === 'ice') {
        const isIce = f.type === 'ice';
        const scaleR = Math.max(16, (f.radius || 24) * 0.62);
        const glowCol = isIce ? 'rgba(0, 229, 255, 0.32)' : 'rgba(255, 214, 0, 0.32)';
        const aura = ctx.createRadialGradient(f.x, f.y - scaleR * 0.7, 4, f.x, f.y - scaleR * 0.5, scaleR * 1.85);
        aura.addColorStop(0, glowCol);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(f.x, f.y - scaleR * 0.6, scaleR * 1.85, 0, Math.PI * 2);
        ctx.fill();

        drawCrystalPrisms(
            ctx,
            f.x,
            f.y,
            scaleR,
            isIce ? '#4fc3f7' : (f.color || '#ffd600'),
            isIce ? '#e1f5fe' : '#fffde7',
            isIce ? '#0288d1' : '#f57f17',
            f.segments || f.crystalCount || 5,
            t,
            true
        );
    } else if (f.type === 'spore') {
        const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.radius * 1.3);
        g.addColorStop(0, '#b9f6ca');
        g.addColorStop(0.5, f.color || pal.glow);
        g.addColorStop(1, 'rgba(105, 240, 174, 0)');
        ctx.globalAlpha = (f.density ?? 0.6) * 0.65;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius * 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#e8f5e9';
        for (let k = 0; k < 3; k++) {
            const ang = t * 0.8 + k * 2.1 + f.x * 0.05;
            ctx.beginPath();
            ctx.arc(f.x + Math.cos(ang) * f.radius * 0.45, f.y + Math.sin(ang) * f.radius * 0.35, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (f.type === 'geyser') {
        ctx.fillStyle = pal.dark;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.radius * 1.15, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const h = (f.height || 50) * Math.max(0.15, Math.sin((f.eruptionProgress ?? 0.5) * Math.PI));
        const plume = ctx.createLinearGradient(f.x, f.y, f.x, f.y - h);
        plume.addColorStop(0, '#4fc3f7');
        plume.addColorStop(0.6, '#e1f5fe');
        plume.addColorStop(1, 'rgba(255, 255, 255, 0.25)');
        ctx.fillStyle = plume;
        ctx.beginPath();
        ctx.moveTo(f.x - 6, f.y);
        ctx.lineTo(f.x - 14, f.y - h);
        ctx.lineTo(f.x + 14, f.y - h);
        ctx.lineTo(f.x + 6, f.y);
        ctx.closePath();
        ctx.fill();
    } else if (f.type === 'dune') {
        const dw = (f.width || 70) / 2;
        const dh = f.height || 22;
        const dg = ctx.createLinearGradient(f.x - dw, f.y - dh, f.x + dw, f.y);
        dg.addColorStop(0, pal.light);
        dg.addColorStop(0.6, pal.base);
        dg.addColorStop(1, pal.dark);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, dw, dh, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.fillStyle = f.color || '#795548';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

// 样本晶簇簇团 + 采样标记光圈
function drawCrystalCluster(ctx, sp, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4 + (sp.pulse || 0));
    const r = Math.max(11, (sp.radius || 12) * 1.15);

    ctx.save();
    if (!sp.collected) {
        // 采样标记：地面双光圈（透视椭圆外扩散圈 + 实线内圈）
        const ringR = r * (2.25 + pulse * 0.45);
        ctx.globalAlpha = 0.26 + pulse * 0.22;
        ctx.fillStyle = C.SURFACE_SAMPLE;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 2, r * 2.1, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.72 - pulse * 0.35;
        ctx.strokeStyle = C.SCAN_RING;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 2, ringR, ringR * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = C.SURFACE_SAMPLE;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 2, r * 1.7, r * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 晶簇上方体积柔光
        const aura = ctx.createRadialGradient(sp.x, sp.y - r * 1.1, 3, sp.x, sp.y - r * 1.1, r * 2.4);
        aura.addColorStop(0, 'rgba(255, 238, 88, 0.55)');
        aura.addColorStop(0.55, 'rgba(0, 229, 255, 0.18)');
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = 0.8 + pulse * 0.2;
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y - r * 1.1, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // 五棱璀璨晶簇簇团
        drawCrystalPrisms(ctx, sp.x, sp.y, r, C.SURFACE_SAMPLE, '#fffde7', '#ff8f00', 5, t, true);

        // 悬浮菱形采样信标 + 光圈
        const bobY = sp.y - r * 2.85 - Math.sin(t * 3.8 + (sp.pulse || 0)) * 5;
        ctx.strokeStyle = C.SCAN_RING;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.55 + pulse * 0.4;
        ctx.beginPath();
        ctx.arc(sp.x, bobY, 10 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fff59d';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sp.x, bobY - 7);
        ctx.lineTo(sp.x + 6, bobY);
        ctx.lineTo(sp.x, bobY + 7);
        ctx.lineTo(sp.x - 6, bobY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        // 已采集样本：低饱和晶座 + 淡绿完成圈
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = C.SCAN_COMPLETE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 2, r * 1.45, r * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.78;
        drawCrystalPrisms(ctx, sp.x, sp.y, r * 0.65, '#607d8b', '#90a4ae', '#37474f', 4, t, false);
    }
    ctx.restore();
}

// 探测车：放大至约现版 1.6 倍，安全入画夹紧，细节精修
function drawRover(ctx, r, t) {
    const S = 1.6;
    // 仅夹紧绘制坐标保证整车（含天线、机械臂与投影）完整入画且不压底部进度条，不改动 r.x / r.y 状态
    const rx = Math.max(76, Math.min(W - 76, r.x));
    const ry = Math.max(115, Math.min(H - 64, r.y));
    const facingLeft = r.targetX < r.x - 0.5;

    ctx.save();

    // 移动目标点标靶与引导虚线
    if (r.moving) {
        ctx.save();
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -t * 28;
        ctx.strokeStyle = 'rgba(255, 214, 0, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(r.targetX, r.targetY);
        ctx.stroke();

        ctx.strokeStyle = C.TEXT_HIGHLIGHT;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(r.targetX, r.targetY, 18, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fff59d';
        ctx.beginPath();
        ctx.arc(r.targetX, r.targetY, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 车载采样扫描范围地面椭圆光圈
    const scanR = Math.max(46, (r.scanRadius || 30) * 1.45);
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = C.SCAN_RING;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(rx, ry + 8, scanR, scanR * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 车体主坐标系（按 1.6× 缩放）
    ctx.translate(rx, ry);
    if (facingLeft) ctx.scale(-1, 1);

    // 贴地投影
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(0, 7 * S, 36 * S, 8 * S, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 前照灯锥形柔光束
    const beam = ctx.createLinearGradient(28 * S, -16 * S, 92 * S, 6 * S);
    beam.addColorStop(0, 'rgba(179, 229, 252, 0.45)');
    beam.addColorStop(1, 'rgba(179, 229, 252, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(28 * S, -18 * S);
    ctx.lineTo(88 * S, -28 * S);
    ctx.lineTo(88 * S, 10 * S);
    ctx.lineTo(28 * S, -10 * S);
    ctx.closePath();
    ctx.fill();

    // 行驶时后轮扬尘
    if (r.moving) {
        for (let k = 0; k < 3; k++) {
            const p = ((t * 2.2 + k * 0.33) % 1 + 1) % 1;
            ctx.globalAlpha = (1 - p) * 0.38;
            ctx.fillStyle = '#cfd8dc';
            ctx.beginPath();
            ctx.arc(-28 * S - p * 28, 3 * S - p * 12, (3.5 + p * 5) * S, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';

    // 后部能源/样本舱
    ctx.fillStyle = '#78909c';
    roundRectPath(ctx, -33 * S, -29 * S, 14 * S, 18 * S, 4);
    ctx.fill();
    ctx.stroke();

    // 天线桅杆与向上抛物面卫星小锅
    ctx.beginPath();
    ctx.moveTo(-18 * S, -28 * S);
    ctx.lineTo(-18 * S, -49 * S);
    ctx.stroke();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath();
    ctx.arc(-18 * S, -47 * S, 8 * S, Math.PI * 0.15, Math.PI * 0.85, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 天线顶闪烁信标与辉光
    const beaconHot = Math.sin(t * 6) > 0;
    const beaconCol = beaconHot ? '#ff5252' : C.TEXT_HIGHLIGHT;
    const bg = ctx.createRadialGradient(-18 * S, -52 * S, 2, -18 * S, -52 * S, 14 * S);
    bg.addColorStop(0, beaconCol);
    bg.addColorStop(1, 'rgba(255, 214, 0, 0)');
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(-18 * S, -52 * S, 14 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = beaconCol;
    ctx.beginPath();
    ctx.arc(-18 * S, -52 * S, 4.2 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 探测车主体车厢（斜切装甲风 + 橙金任务饰条）
    ctx.beginPath();
    ctx.moveTo(-29 * S, -8 * S);
    ctx.lineTo(-29 * S, -26 * S);
    ctx.lineTo(-14 * S, -31 * S);
    ctx.lineTo(18 * S, -31 * S);
    ctx.lineTo(31 * S, -20 * S);
    ctx.lineTo(31 * S, -8 * S);
    ctx.closePath();
    const hullGrad = ctx.createLinearGradient(0, -31 * S, 0, -8 * S);
    hullGrad.addColorStop(0, '#f5f7fa');
    hullGrad.addColorStop(0.55, C.SURFACE_ROVER);
    hullGrad.addColorStop(1, '#90a4ae');
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.stroke();

    // 车身橙色任务条纹
    ctx.fillStyle = '#ff8f00';
    ctx.fillRect(-25 * S, -14 * S, 52 * S, 3.8 * S);

    // 驾驶观测窗 + 高光反光
    ctx.fillStyle = '#0288d1';
    ctx.beginPath();
    ctx.moveTo(4 * S, -28 * S);
    ctx.lineTo(16 * S, -28 * S);
    ctx.lineTo(25 * S, -20 * S);
    ctx.lineTo(25 * S, -16 * S);
    ctx.lineTo(4 * S, -16 * S);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#e1f5fe';
    ctx.beginPath();
    ctx.moveTo(8 * S, -26 * S);
    ctx.lineTo(15 * S, -26 * S);
    ctx.lineTo(19 * S, -22 * S);
    ctx.lineTo(11 * S, -22 * S);
    ctx.closePath();
    ctx.fill();

    // 前置折叠采样机械臂
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(29 * S, -13 * S);
    ctx.lineTo(37 * S, -17 * S);
    ctx.lineTo(40 * S, -9 * S);
    ctx.stroke();
    ctx.fillStyle = C.SCAN_RING;
    ctx.beginPath();
    ctx.arc(40 * S, -8 * S, 3 * S, 0, Math.PI * 2);
    ctx.fill();

    // 摇臂悬架连杆
    ctx.strokeStyle = '#546e7a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-21 * S, -2 * S);
    ctx.lineTo(-10 * S, -9 * S);
    ctx.lineTo(0, -2 * S);
    ctx.lineTo(10 * S, -9 * S);
    ctx.lineTo(21 * S, -2 * S);
    ctx.stroke();

    // 三组大尺寸越野车轮（胎纹 / 轮毂 / 旋转辐条）
    const spin = r.moving ? t * 8 : 0;
    const wheelR = 9 * S;
    for (const wx of [-21 * S, 0, 21 * S]) {
        const wy = -1.5 * S;
        ctx.fillStyle = '#263238';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 金属轮圈
        ctx.fillStyle = '#607d8b';
        ctx.beginPath();
        ctx.arc(wx, wy, wheelR * 0.56, 0, Math.PI * 2);
        ctx.fill();

        // 旋转十字辐条
        ctx.strokeStyle = '#cfd8dc';
        ctx.lineWidth = 2.4;
        for (let k = 0; k < 2; k++) {
            const a = spin + k * (Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(wx - Math.cos(a) * wheelR * 0.5, wy - Math.sin(a) * wheelR * 0.5);
            ctx.lineTo(wx + Math.cos(a) * wheelR * 0.5, wy + Math.sin(a) * wheelR * 0.5);
            ctx.stroke();
        }

        // 中心轴栓
        ctx.fillStyle = '#ffd600';
        ctx.beginPath();
        ctx.arc(wx, wy, 2.4 * S, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}
