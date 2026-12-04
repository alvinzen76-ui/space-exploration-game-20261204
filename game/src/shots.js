// 截图场景：全部经由真实模块推进（真实世界、真实飞行与扫描、真实日志与资源），不画假面板
import { CONFIG } from './config.js';

const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 自动驾驶：把“朝目标转向 + 推力”换成与玩家相同的控制输入交给 stepPlay
function steer(api, target, thrust, brake = false) {
    const ph = api.physics;
    const diff = ph.getTurnAngleTo(ph.angleTo(target.x, target.y));
    return { turn: clamp(diff * 3, -1, 1), thrust: Math.abs(diff) < 0.5 ? thrust : 0, brake };
}

function flyTo(api, target, { thrust = 1, arrive = 170, maxSteps = 2400 } = {}) {
    const ship = api.state.ship;
    for (let i = 0; i < maxSteps; i++) {
        if (dist(ship, target) - (target.radius || 0) <= arrive) return true;
        api.stepPlay(api.STEP, steer(api, target, thrust));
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
    const { world } = state;
    const gas = world.planets.find(p => p.type.id === 'gas');
    const rocky = world.planets.filter(p => p !== gas && p.type.id !== 'gas')
        .sort((a, b) => dist(a, gas) - dist(b, gas));

    api.startMission();
    for (const p of tourOrder(state.ship, rocky.slice(0, 2))) scanPlanet(api, p);

    // 加长尾焰残影，全速飞向气态巨行星，进入扫描范围即开扫，随后小推力 + 制动停在近轨
    state.ship.maxTrailLength = 140;
    state.ship.trailFade = 0.985;
    flyTo(api, gas, { arrive: 140 });
    api.beginScan(gas);
    for (let i = 0; i < 600; i++) {
        const s = state.scan.getScanState();
        if (!s || s.progress >= 0.6) break;
        const gap = dist(state.ship, gas) - gas.radius;
        api.stepPlay(api.STEP, steer(api, gas, 0.6, gap < 90 || physics.getSpeed() > 200));
    }

    state.resources.fuel = 68;
    syncMissionClock(state);
    settleLog(state.logbook, false);
    const view = api.view;
    view.x = (state.ship.x + gas.x) / 2;
    view.y = (state.ship.y + gas.y) / 2 - 30;
    view.zoom = 1;
    return { state, view, screen: 'play' };
}

function stageChart(api) {
    const { state } = api;
    api.startMission();
    const picks = tourOrder(state.ship, state.world.planets).slice(0, 3);
    for (const p of picks) scanPlanet(api, p);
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

    // 点击最近的样本点，让探测车开过去完成一次采样
    const sf = state.surface;
    const target = sf.samplePoints.filter(p => !p.collected)
        .sort((a, b) => dist(a, sf.rover) - dist(b, sf.rover))[0];
    api.stepSurface(api.STEP, { x: target.x, y: target.y });
    for (let i = 0; i < 900 && sf.rover.samples < 1; i++) api.stepSurface(api.STEP, null);

    syncMissionClock(state);
    settleLog(state.logbook, true);
    return { state, view: api.view, screen: 'surface' };
}

function stageDrift(api) {
    const { state } = api;
    const { world } = state;
    const home = world.getHomeStation();

    api.startMission();
    const picks = tourOrder(state.ship, world.planets).slice(0, 4);
    for (const p of picks) scanPlanet(api, p);

    // 漂移起点：离母星最远的可达星云（限 400 以内，落在星云范围里）
    const inBounds = (n) => n.x > -60 && n.x < W + 60 && n.y > -60 && n.y < H + 60;
    const nebula = [...world.nebulas].sort((a, b) =>
        (inBounds(b) - inBounds(a)) || (dist(b, home) - dist(a, home)))[0];
    const d = Math.max(1, dist(nebula, home));
    const reach = Math.min(d, 400);
    const start = { x: home.x + ((nebula.x - home.x) / d) * reach, y: home.y + ((nebula.y - home.y) / d) * reach };
    flyTo(api, start, { arrive: 30 });

    // 长轨迹残影，从星云漂回母星
    state.ship.maxTrailLength = 120;
    state.ship.trailFade = 0.975;
    flyTo(api, home, { arrive: 70 });
    for (let i = 0; i < 20; i++) api.stepPlay(api.STEP, { thrust: 0, turn: 0, brake: false });

    syncMissionClock(state);
    api.returnHome();
    settleLog(state.logbook, false);

    // 结算面板占据画面中央：把轨迹放到左侧空白带
    const view = api.view;
    view.zoom = 0.8;
    const mid = { x: (start.x + home.x) / 2, y: (start.y + home.y) / 2 };
    view.x = mid.x - (170 - W / 2) / view.zoom;
    view.y = mid.y - (420 - H / 2) / view.zoom;
    return { state, view, screen: api.screen() };
}

const STAGES = { cover: stageCover, chart: stageChart, surface: stageSurface, drift: stageDrift };

export function stageShot(name, api) {
    const stage = STAGES[name];
    if (!stage) return { state: api.state, view: api.view, screen: 'title' };
    return stage(api);
}
