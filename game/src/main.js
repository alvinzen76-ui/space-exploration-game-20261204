// 主程序：装配世界/飞船/扫描/日志/地表/输入/音频，固定步长主循环与屏幕状态机
import { CONFIG } from './config.js';
import { Mulberry32 } from './random.js';
import { World } from './world.js';
import { PhysicsSystem } from './physics.js';
import { ScanSystem } from './scan.js';
import { Logbook } from './logbook.js';
import { SurfaceMode } from './surface.js';
import { inputManager } from './input.js';
import { audioEngine } from './audio.js';
import { drawWorld, drawChart, drawSurfaceScene } from './render.js';
import { drawHud, drawTitlePanel, drawPausePanel, drawSettlementPanel, drawButtons, hitButton } from './hud.js';
import { stageShot } from './shots.js';

const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;
const R = CONFIG.RESOURCES;
const STEP = CONFIG.PHYSICS.TIME_STEP;
const MAX_FRAME = 0.25;      // 单帧最多补算 0.25s，防止卡顿后死亡螺旋
const FUEL_RATE = 4;         // 配置中的消耗值按“每秒 × 4”结算
const BRAKE = 3;             // S/↓ 制动强度（每秒抵消速度的比例）
const SHIP_RADIUS = 16;
const HIT_COOLDOWN = 1.0;    // 撞击后无敌时间，避免同一颗小行星连续扣血
const HIT_IMPULSE = 180;
const DEFAULT_ZOOM = 0.85;
const DEFAULT_SEED = 1;

const params = new URLSearchParams(window.location.search);
const seedParam = parseInt(params.get('seed') ?? '', 10);
const SEED = Number.isFinite(seedParam) ? seedParam : DEFAULT_SEED;
const SHOT = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = inputManager;
const audio = audioEngine;

let S = null; // 当前会话
let prevActions = {};

function announce(msg) {
    if (statusEl) statusEl.textContent = msg;
}

// ---------- 会话 ----------
function createSession(seed) {
    const physics = new PhysicsSystem();
    const world = new World(seed);
    const home = world.getHomeStation();
    physics.setShipPosition(home.x, home.y - home.radius * 2.5, -Math.PI / 2);

    const state = {
        world,
        ship: physics.ship,
        scan: new ScanSystem(),
        surface: new SurfaceMode(),
        logbook: new Logbook(),
        resources: { fuel: R.START_FUEL, hull: R.START_HULL, samples: R.START_SAMPLES, data: R.START_DATA },
        time: 0,
        routes: [],
        navTarget: null
    };

    return {
        seed,
        physics,
        state,
        view: { x: physics.ship.x, y: physics.ship.y, zoom: DEFAULT_ZOOM },
        screen: 'title',
        prevScreen: 'play',
        lastNode: home,
        hitTimer: 0,
        fuelWarned: false,
        surfaceDoneNotified: false,
        thrustSound: false,
        pausedAt: 0
    };
}

function startMission() {
    S.state.logbook.startMissionTimer();
    S.screen = 'play';
    announce('任务开始：WASD 推进转向，靠近行星按 E 扫描');
}

function restart() {
    audio.stopThrust();
    S = createSession(S.seed);
    startMission();
}

// ---------- 查询 ----------
function nearbyScanTarget() {
    const { world, ship } = S.state;
    const p = world.getNearestPlanet(ship.x, ship.y);
    return p && !p.scanned ? p : null;
}

function atHome() {
    const { world, ship } = S.state;
    return world.isAtHomeStation(ship.x, ship.y);
}

function canReturn() {
    return atHome() && S.state.logbook.totalDiscoveries > 0;
}

// ---------- 动作 ----------
function beginScan(planet) {
    const { scan } = S.state;
    if (scan.isScanning() || !scan.startScan(planet, S.state.time)) return false;
    audio.playScan(0);
    announce(`开始扫描 ${planet.name}`);
    return true;
}

function returnHome() {
    if (!canReturn()) {
        announce(atHome() ? '至少完成一次发现再返航' : '需要回到母星空间站附近才能返航');
        return false;
    }
    endMission('return');
    return true;
}

// E/空格：母星附近且有发现则返航，否则扫描附近行星
function primaryAction() {
    if (S.state.scan.isScanning()) {
        announce('扫描进行中，保持在行星附近');
        return;
    }
    if (canReturn()) {
        endMission('return');
        return;
    }
    const target = nearbyScanTarget();
    if (target) beginScan(target);
    else if (atHome()) announce('至少完成一次发现再返航');
    else announce('附近没有可扫描的行星');
}

function completeDiscovery() {
    const { scan, logbook, resources, routes } = S.state;
    const result = scan.getDiscoveryResult();
    const planet = scan.getScanState().planet;
    logbook.addDiscovery(result.planetName, result.discoveryText, result.samples, result.data, result.nextClue);
    resources.samples += result.samples;
    resources.data += result.data;
    routes.push({ from: S.lastNode, to: planet });
    S.lastNode = planet;
    scan.endScan();
    if (S.state.navTarget === planet) S.state.navTarget = null;
    audio.playScan(1, true);
    audio.playDiscovery();
    announce(`发现 ${result.planetName}：${result.discoveryText}（样本 +${result.samples}，数据 +${result.data}）`);
    if (planet.canSurface) enterSurface(planet);
}

function enterSurface(planet) {
    if (!S.state.surface.enter(planet)) return false;
    S.screen = 'surface';
    S.surfaceDoneNotified = false;
    stopThrustSound();
    announce(`降落 ${planet.name}：点击地面或用方向键驱动探测车，采完按 E 返回`);
    return true;
}

function leaveSurface() {
    const sf = S.state.surface;
    const planet = sf.planet;
    const n = sf.exit();
    if (planet) planet.surfaceVisited = true;
    S.screen = 'play';
    announce(`返回轨道，探测车带回 ${n} 份样本`);
}

function endMission(reason) {
    const { logbook } = S.state;
    if (reason === 'fuel') logbook.addSystemMessage('燃料耗尽，拖船接回母星', true);
    if (reason === 'hull') logbook.addSystemMessage('船体损毁，紧急弹射返航', true);
    logbook.endMissionTimer();
    S.state.scan.endScan();
    stopThrustSound();
    S.screen = 'over';
    const r = logbook.getRatingStats();
    const why = { fuel: '燃料耗尽', hull: '船体损毁', return: '返航成功' }[reason] || '任务结束';
    announce(`${why}：评级 ${r.rating}，${r.score} 分，发现 ${r.discoveries}，样本 ${r.samples}，数据 ${r.data}`);
}

function stopThrustSound() {
    if (S.thrustSound) {
        audio.stopThrust();
        S.thrustSound = false;
    }
}

// ---------- 模拟步进 ----------
// ctl: { thrust: 0..1, turn: -1..1, brake: bool }
function stepPlay(dt, ctl) {
    const { state, physics } = S;
    const { world, ship, scan, resources } = state;
    state.time += dt;
    world.update(dt);

    const thrust = resources.fuel > 0 ? ctl.thrust : 0;
    physics.update(dt, thrust, ctl.turn, world.getGravityAt(ship.x, ship.y));
    if (ctl.brake) physics.applyImpulse(-ship.velocityX * BRAKE * dt, -ship.velocityY * BRAKE * dt);

    const burn = physics.getThrustFuelConsumption() + R.FUEL_CONSUMPTION_IDLE + scan.getScanResourceCost();
    resources.fuel = Math.max(0, resources.fuel - burn * FUEL_RATE * dt);

    if (ship.thrusting && !S.thrustSound) {
        audio.playThrust(0.8);
        S.thrustSound = true;
    } else if (!ship.thrusting) {
        stopThrustSound();
    }

    S.hitTimer = Math.max(0, S.hitTimer - dt);
    if (S.hitTimer === 0) {
        const hit = world.checkAsteroidCollision(ship.x, ship.y, SHIP_RADIUS);
        if (hit.collided) {
            resources.hull = Math.max(0, resources.hull - hit.damage);
            S.hitTimer = HIT_COOLDOWN;
            const dx = ship.x - hit.asteroid.x, dy = ship.y - hit.asteroid.y;
            const d = Math.hypot(dx, dy) || 1;
            physics.applyImpulse((dx / d) * HIT_IMPULSE, (dy / d) * HIT_IMPULSE);
            audio.playCollision(0.7);
            announce(`撞上小行星！船体 ${Math.round(resources.hull)}`);
        }
    }

    if (scan.isScanning()) {
        const planet = scan.getScanState().planet;
        if (!scan.isInScanRange(ship.x, ship.y, planet)) {
            scan.endScan();
            announce('飞离扫描范围，扫描中断');
        } else {
            scan.update(dt, state.time);
            if (scan.isScanComplete()) completeDiscovery();
        }
    }

    if (!S.fuelWarned && resources.fuel <= R.FUEL_WARNING) {
        S.fuelWarned = true;
        audio.playFuelWarning();
        state.logbook.addSystemMessage('燃料偏低，建议返航', true);
        announce('燃料偏低，建议返航');
    }

    if (S.screen === 'over') return;
    if (resources.hull <= 0) endMission('hull');
    else if (resources.fuel <= 0) endMission('fuel');
}

// click: { x, y } 画布坐标或 null；drive: { x, y } 方向键驱动 -1..1
function stepSurface(dt, click, drive = { x: 0, y: 0 }) {
    const { state } = S;
    const sf = state.surface;
    state.time += dt;

    let target = click;
    if (!target && (drive.x || drive.y)) target = { x: sf.rover.x + drive.x * 60, y: sf.rover.y + drive.y * 60 };
    if (target) {
        const tx = Math.max(30, Math.min(W - 30, target.x));
        const ty = Math.max(H * 0.55, Math.min(H * 0.92, target.y));
        sf.update(dt, tx, ty, true);
    } else {
        sf.update(dt, 0, 0, false);
    }

    for (const p of sf.samplePoints) {
        if (!p.collected || p.logged) continue;
        p.logged = true;
        state.resources.samples += p.value;
        state.logbook.addSurfaceFinding(sf.planet.name,
            `${sf.planet.type.surfaceFeature}旁采得地表样本 ×${p.value}`, p.value);
        audio.playDiscovery();
        announce(`采集地表样本 ×${p.value}（${sf.rover.samples}/${sf.rover.maxSamples}）`);
    }

    if (sf.shouldExit() && !S.surfaceDoneNotified) {
        S.surfaceDoneNotified = true;
        announce('地表探测完成，按 E 返回轨道');
    }
}

function followCamera(dt) {
    const { view, state } = S;
    const k = Math.min(1, dt * 4);
    view.x += (state.ship.x - view.x) * k;
    view.y += (state.ship.y - view.y) * k;
}

function screenToWorld(x, y) {
    const v = S.view;
    return { x: (x - W / 2) / v.zoom + v.x, y: (y - H / 2) / v.zoom + v.y };
}

function planetAt(x, y) {
    const p = screenToWorld(x, y);
    return S.state.world.planets.find(pl => Math.hypot(pl.x - p.x, pl.y - p.y) <= pl.radius * 1.2) || null;
}

// ---------- 按钮 ----------
function buttonsFor(screen) {
    const bw = 160, bh = 48;
    if (screen === 'title') return [{ id: 'start', label: '开始任务', x: W / 2 - bw / 2, y: H - 92, w: bw, h: bh }];
    if (screen === 'over') return [{ id: 'restart', label: '重新开始', x: W / 2 - bw / 2, y: H - 108, w: bw, h: bh }];
    if (screen === 'play') {
        const scanning = S.state.scan.isScanning();
        return [
            { id: 'scan', label: scanning ? '扫描中…' : '扫描 E', x: 16, y: H - bh - 16, w: bw, h: bh,
                enabled: !scanning && !!nearbyScanTarget() },
            { id: 'return', label: '返航', x: 32 + bw, y: H - bh - 16, w: bw, h: bh, enabled: canReturn() }
        ];
    }
    return [];
}

function pressButton(id) {
    if (id === 'start') startMission();
    else if (id === 'restart') restart();
    else if (id === 'scan') {
        const t = nearbyScanTarget();
        if (t) beginScan(t);
    } else if (id === 'return') returnHome();
}

// ---------- 实时更新（屏幕状态机） ----------
function takeClick() {
    if (!input.mouse.clicked) return null;
    input.mouse.clicked = false;
    return { x: input.mouse.x, y: input.mouse.y };
}

function setPaused(on) {
    if (on) {
        S.prevScreen = S.screen;
        S.screen = 'paused';
        S.pausedAt = Date.now();
        stopThrustSound();
        announce('已暂停');
    } else {
        // 地表计时基于 Date.now，恢复时扣掉暂停时长
        if (S.prevScreen === 'surface') S.state.surface.startTime += Date.now() - S.pausedAt;
        S.screen = S.prevScreen;
        announce('继续');
    }
}

function update(dt) {
    const a = input.actions;
    const pressed = (k) => a[k] && !prevActions[k];
    const click = takeClick();
    const button = click ? hitButton(buttonsFor(S.screen), click.x, click.y) : null;

    if (pressed('toggleMute')) announce(audio.toggleMute() ? '声音开启' : '已静音');
    if (a.zoomIn) S.view.zoom = Math.min(1.4, S.view.zoom + dt * 0.8);
    if (a.zoomOut) S.view.zoom = Math.max(0.5, S.view.zoom - dt * 0.8);

    switch (S.screen) {
        case 'title':
            S.state.time += dt;
            if (button) pressButton(button.id);
            else if (pressed('scan') || click) startMission();
            break;

        case 'play': {
            if (pressed('pause')) { setPaused(true); break; }
            if (pressed('toggleMap')) { S.screen = 'chart'; stopThrustSound(); announce('星系全图'); break; }
            if (button) pressButton(button.id);
            else if (click) {
                const p = planetAt(click.x, click.y);
                if (p) {
                    S.state.navTarget = p;
                    announce(`导航目标：${p.discovered ? p.name : '未知信号'}`);
                }
            }
            if (pressed('scan')) primaryAction();
            if (S.screen !== 'play') break;
            const turn = (a.right ? 1 : 0) - (a.left ? 1 : 0);
            stepPlay(dt, { thrust: a.thrust ? 1 : 0, turn, brake: !!a.down });
            followCamera(dt);
            break;
        }

        case 'chart':
            S.state.time += dt;
            if (pressed('pause')) setPaused(true);
            else if (pressed('toggleMap')) { S.screen = 'play'; announce('返回飞行视图'); }
            break;

        case 'surface': {
            if (pressed('pause')) { setPaused(true); break; }
            if (pressed('scan')) { leaveSurface(); break; }
            const drive = { x: (a.right ? 1 : 0) - (a.left ? 1 : 0), y: (a.down ? 1 : 0) - (a.up ? 1 : 0) };
            stepSurface(dt, click, drive);
            break;
        }

        case 'paused':
            if (pressed('pause')) setPaused(false);
            break;

        case 'over':
            S.state.time += dt;
            if (button) pressButton(button.id);
            else if (pressed('scan') || pressed('restart') || click) restart();
            break;
    }

    prevActions = { ...a };
}

// ---------- 绘制 ----------
function render(state, view, screen, buttons) {
    const base = screen === 'paused' ? S.prevScreen : screen;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (base === 'chart') drawChart(ctx, state);
    else if (base === 'surface') drawSurfaceScene(ctx, state);
    else drawWorld(ctx, state, view);
    drawHud(ctx, state);
    if (screen === 'title') drawTitlePanel(ctx, state);
    else if (screen === 'paused') drawPausePanel(ctx);
    else if (screen === 'over') drawSettlementPanel(ctx, state);
    drawButtons(ctx, buttons);
}

function frameLoop() {
    let last = performance.now();
    let acc = 0;
    function frame(now) {
        acc += Math.min(MAX_FRAME, (now - last) / 1000);
        last = now;
        while (acc >= STEP) {
            update(STEP);
            acc -= STEP;
        }
        render(S.state, S.view, S.screen, buttonsFor(S.screen));
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}

// ---------- 截图模式 ----------
function applyShotModeDOM() {
    document.body.classList.add('shot-mode');
    document.body.style.padding = '0';
    document.body.style.margin = '0';
    document.body.style.cursor = 'none';
    canvas.style.cursor = 'none';
    for (const el of document.querySelectorAll('.title, .subtitle, .start-hint, .controls, #status, .touch-ui')) {
        el.style.display = 'none';
    }
    const container = canvas.parentElement;
    if (container) {
        container.style.border = '0';
        container.style.borderRadius = '0';
        container.style.width = `${W}px`;
        container.style.height = `${H}px`;
    }
}

function runShot(name) {
    applyShotModeDOM();
    // 扫描奖励、地表布局用 Math.random，截图时换成种子化随机保证可重现
    const rng = new Mulberry32(SEED * 7919 + 17);
    Math.random = () => rng.next();
    if (!audio.isMuted()) audio.toggleMute(); // 截图无用户手势，静音避免 AudioContext 告警刷屏
    S = createSession(SEED);

    const api = {
        CONFIG,
        seed: SEED,
        state: S.state,
        view: S.view,
        physics: S.physics,
        draw: { drawWorld, drawChart, drawSurfaceScene, drawHud, drawTitlePanel, drawPausePanel, drawSettlementPanel },
        STEP,
        startMission,
        stepPlay,
        stepSurface,
        beginScan,
        nearbyScanTarget,
        primaryAction,
        enterSurface,
        leaveSurface,
        returnHome,
        endMission,
        screen: () => S.screen
    };

    const staged = stageShot(name, api);
    S.screen = staged.screen;
    const buttons = buttonsFor(staged.screen);
    let frames = 0;
    function frame() {
        render(staged.state, staged.view, staged.screen, buttons);
        if (++frames < 2) requestAnimationFrame(frame);
        else window.__shotReady = true;
    }
    requestAnimationFrame(frame);
}

// ---------- 启动 ----------
function boot() {
    // 浏览器要求用户手势后才能出声
    const unlock = () => audio.resume();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);

    if (SHOT) {
        runShot(SHOT);
        return;
    }
    S = createSession(SEED);
    announce('STARFALL DRIFT：按空格或点击开始');
    frameLoop();
}

boot();
