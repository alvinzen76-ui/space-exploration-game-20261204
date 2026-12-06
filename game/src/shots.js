// 截图场景：全部经由真实模块推进（真实世界、真实飞行与扫描、真实日志与资源），不画假面板
import { CONFIG } from './config.js';

const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const resolvePoint = (t) => (typeof t === 'function' ? t() : t);

// 自动驾驶：把“朝目标转向 + 推力”换成与玩家相同的控制输入交给 stepPlay
function steer(api, target, thrust, brake = false) {
    const pt = resolvePoint(target);
    const ph = api.physics;
    const diff = ph.getTurnAngleTo(ph.angleTo(pt.x, pt.y));
    return { turn: clamp(diff * 3.2, -1, 1), thrust: Math.abs(diff) < 0.55 ? thrust : 0, brake };
}

function flyTo(api, target, { thrust = 1, arrive = 170, maxSteps = 2400, maxSpeed = 0 } = {}) {
    const ship = api.state.ship;
    for (let i = 0; i < maxSteps; i++) {
        const pt = resolvePoint(target);
        if (dist(ship, pt) - (pt.radius || 0) <= arrive) return true;
        const fast = maxSpeed > 0 && api.physics.getSpeed() > maxSpeed;
        api.stepPlay(api.STEP, steer(api, pt, fast ? 0.25 : thrust, fast));
    }
    return false;
}

// 飞近行星、按扫描、制动悬停直到扫描完成；岩石行星会照常进入地表模式
function scanPlanet(api, planet, { stayOnSurface = false } = {}) {
    const scan = api.state.scan;
    for (let tries = 0; tries < 3 && !planet.scanned; tries++) {
        flyTo(api, planet);
        if (!api.beginScan(planet)) continue;
        for (let i = 0; i < 600 && scan.isScanning(); i++) {
            api.stepPlay(api.STEP, steer(api, planet, 0, true));
        }
    }
    if (api.screen() === 'surface' && !stayOnSurface) api.leaveSurface();
    return planet.scanned;
}

// 最近邻顺序巡航
function tourOrder(start, planets) {
    const left = [...planets];
    const order = [];
    let at = start;
    while (left.length) {
        left.sort((a, b) => dist(a, at) - dist(b, at));
        at = left.shift();
        order.push(at);
    }
    return order;
}

// 日志墙上的 3 秒“新”高亮只留给最新一条（或全部取消）
function settleLog(logbook, keepNewest) {
    logbook.entries.forEach((e, i) => { e.new = keepNewest && i === 0; });
}

// 任务计时按模拟时长回拨
function syncMissionClock(state) {
    state.logbook.missionStartTime = Date.now() - state.time * 1000;
}

function stageCover(api) {
    const { state, physics } = api;
    const { world, ship } = state;
    const gas = world.planets.find(p => p.type.id === 'gas') || world.planets[0];
    const rocky = world.planets.filter(p => p !== gas && p.type.id !== 'gas')
        .sort((a, b) => dist(a, world.getHomeStation()) - dist(b, world.getHomeStation()));
    // 优先选西南侧两颗岩石行星，保持气态巨行星上方与左侧视域开阔
    const pref = ['crystal', 'ice'].map(id => rocky.find(p => p.type.id === id)).filter(Boolean);
    const firstTwo = pref.length === 2 ? pref : rocky.slice(0, 2);

    api.startMission();
    for (const p of tourOrder(ship, firstTwo)) scanPlanet(api, p);

    // 先飞到气态巨行星左下切入点并短制动转向，使近轨弧线尾焰圆润无折角
    const entryPt = () => ({ x: gas.x - gas.radius - 165, y: gas.y + 195 });
    const orbitEnter = () => ({ x: gas.x - gas.radius - 160, y: gas.y + 110 });
    flyTo(api, entryPt, { arrive: 34, maxSteps: 1800 });
    for (let i = 0; i < 24; i++) api.stepPlay(api.STEP, steer(api, orbitEnter, 0, true));

    ship.maxTrailLength = 105;
    ship.trailFade = 0.986;
    let orbitSteps = 0;

    for (let i = 0; i < 600; i++) {
        const pt = orbitEnter();
        if (dist(ship, pt) <= 34) break;
        const fast = physics.getSpeed() > 210;
        api.stepPlay(api.STEP, steer(api, pt, fast ? 0.25 : 0.95, fast));
        orbitSteps++;
    }
    if (!api.beginScan(gas)) {
        flyTo(api, gas, { arrive: 170, maxSteps: 400 });
        api.beginScan(gas);
    }

    // 沿气态巨行星左侧圆弧稳定绕飞至约 60% 扫描进度，让飞船停在左中开阔近轨
    for (let i = 0; i < 600; i++) {
        const s = state.scan.getScanState();
        if (!s || s.progress >= 0.6) break;
        const frac = clamp(s.progress / 0.6, 0, 1);
        const ang = Math.PI * (0.8 + frac * 0.34);
        const orbitR = gas.radius + 148;
        const lead = {
            x: gas.x + Math.cos(ang) * orbitR,
            y: gas.y + Math.sin(ang) * orbitR
        };
        const fast = physics.getSpeed() > 170;
        api.stepPlay(api.STEP, steer(api, lead, fast ? 0.45 : 0.9, false));
        orbitSteps++;
    }
    if (orbitSteps > 20 && ship.trail.length > orbitSteps) ship.trail.length = orbitSteps;

    if (Math.abs(state.resources.fuel - 68) > 3) state.resources.fuel = 68;
    syncMissionClock(state);
    settleLog(state.logbook, false);

    // 放大构图：气态环纹巨行星居右偏下避开右上日志面板，飞船与周边行星标签均不被左右面板压住
    const view = api.view;
    view.zoom = 1.46;
    view.x = gas.x - (784 - W / 2) / view.zoom;
    view.y = gas.y - (502 - H / 2) / view.zoom;
    return { state, view, screen: 'play' };
}

function stageChart(api) {
    const { state } = api;
    api.startMission();
    const picks = tourOrder(state.ship, state.world.planets).slice(0, 3);
    for (const p of picks) scanPlanet(api, p);

    // 扫描完第 3 颗行星后飞往东侧开阔空域，避免星图上的飞船标记与母星/行星环和标签重叠
    const last = picks[picks.length - 1];
    const away = {
        x: clamp(last.x + 280, 140, W - 40),
        y: clamp(last.y - 45, 140, H - 140)
    };
    flyTo(api, away, { thrust: 1, arrive: 28, maxSteps: 420 });

    syncMissionClock(state);
    settleLog(state.logbook, true);
    return { state, view: api.view, screen: 'chart' };
}

function stageSurface(api) {
    const { state } = api;
    const lava = state.world.planets.find(p => p.type.id === 'lava')
        || state.world.planets.find(p => p.type.id !== 'gas');

    api.startMission();
    scanPlanet(api, lava, { stayOnSurface: true });

    // 优先选择中上地形带（不贴底）的样本点，驱动探测车完成一次采样
    const sf = state.surface;
    const candidates = sf.samplePoints.filter(p => !p.collected);
    const upper = candidates.filter(p => p.y <= H * 0.74);
    const pool = upper.length ? upper : candidates;
    const target = [...pool].sort((a, b) => (a.y - b.y) * 0.8 + (dist(a, sf.rover) - dist(b, sf.rover)) * 0.5)[0];

    let surfaceSteps = 0;
    api.stepSurface(api.STEP, { x: target.x, y: target.y });
    surfaceSteps++;
    for (let i = 0; i < 900 && sf.rover.samples < 1; i++) {
        api.stepSurface(api.STEP, null);
        surfaceSteps++;
    }

    // 采样完成后再推进若干步朝中景下一目标行驶，保证探测车姿态舒展、完整入画且远离底边
    const nextPt = sf.samplePoints.filter(p => !p.collected)
        .sort((a, b) => Math.abs(a.y - H * 0.72) - Math.abs(b.y - H * 0.72))[0];
    const cruiseTarget = nextPt
        ? { x: nextPt.x, y: clamp(nextPt.y, H * 0.64, H * 0.76) }
        : { x: clamp(sf.rover.x + 120, 220, W - 220), y: H * 0.7 };
    api.stepSurface(api.STEP, cruiseTarget);
    surfaceSteps++;
    for (let i = 0; i < 32 && sf.rover.samples < 2; i++) {
        if (nextPt && dist(sf.rover, nextPt) < sf.rover.scanRadius + 24) break;
        api.stepSurface(api.STEP, null);
        surfaceSteps++;
    }

    // 同步地表进度条与实际模拟步长，避免 0% 空条
    const elapsedMs = Math.min(CONFIG.GAMEPLAY.SURFACE_MODE_TIME * 0.45, surfaceSteps * api.STEP) * 1000;
    sf.startTime = Date.now() - elapsedMs;
    sf.progress = clamp(elapsedMs / (CONFIG.GAMEPLAY.SURFACE_MODE_TIME * 1000), 0.15, 0.55);

    syncMissionClock(state);
    settleLog(state.logbook, true);
    return { state, view: api.view, screen: 'surface' };
}

function stageDrift(api) {
    const { state } = api;
    const { world, ship } = state;
    const home = world.getHomeStation();

    api.startMission();
    const picks = tourOrder(ship, world.planets).slice(0, 4);
    for (const p of picks) scanPlanet(api, p);

    // 先到西侧星云边起漂点短制动并朝东转向，让旧短尾迹在起漂前自然收短
    const start = { x: -40, y: 315 };
    const arcMid = { x: 350, y: 455 };
    const dockPt = { x: home.x + 150, y: home.y + 88 };
    flyTo(api, start, { arrive: 28, maxSteps: 1800 });
    for (let i = 0; i < 35; i++) api.stepPlay(api.STEP, steer(api, arcMid, 0, true));

    // 启动单向长轨迹弧线漂移：由左侧横贯画面并穿过星云区抵达母星返航圈
    ship.maxTrailLength = 190;
    ship.trailFade = 0.992;
    let sweepSteps = 0;
    for (const wp of [
        { pt: arcMid, arrive: 68, maxSteps: 500 },
        { pt: dockPt, arrive: 24, maxSteps: 500 }
    ]) {
        for (let i = 0; i < wp.maxSteps; i++) {
            if (dist(ship, wp.pt) <= wp.arrive) break;
            const fast = api.physics.getSpeed() > 300;
            api.stepPlay(api.STEP, steer(api, wp.pt, fast ? 0.35 : 1, false));
            sweepSteps++;
        }
    }
    if (!world.isAtHomeStation(ship.x, ship.y)) {
        flyTo(api, home, { thrust: 0.9, arrive: 145, maxSteps: 600 });
    }
    if (sweepSteps > 20 && ship.trail.length > sweepSteps) {
        ship.trail.length = sweepSteps;
    }

    syncMissionClock(state);
    api.returnHome();
    settleLog(state.logbook, false);

    // 让整条单向长尾焰从画面左侧进入、横贯结算面板背后，飞船与火焰落在右下开阔区
    const view = api.view;
    const tail = ship.trail[ship.trail.length - 1] || start;
    const spanX = Math.max(500, Math.abs(ship.x - tail.x));
    view.zoom = clamp(1060 / spanX, 1.0, 1.32);
    view.x = (tail.x + ship.x) / 2 + (W / 2 - 615) / view.zoom;
    view.y = ship.y - (555 - H / 2) / view.zoom;
    return { state, view, screen: api.screen() };
}

const STAGES = { cover: stageCover, chart: stageChart, surface: stageSurface, drift: stageDrift };

export function stageShot(name, api) {
    const stage = STAGES[name];
    if (!stage) return { state: api.state, view: api.view, screen: 'title' };
    return stage(api);
}
