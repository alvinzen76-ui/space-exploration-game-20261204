// 键盘+鼠标+触屏输入处理
import { CONFIG } from './config.js';

const JOY_DEADZONE_ON = 16;          // 触控摇杆启动死区（画布像素，越过此值才激活）
const JOY_DEADZONE_OFF = 10;         // 触控摇杆释放死区（画布像素，回落到此值以下才释放）
const JOY_MAX_RADIUS = 44;           // 摇杆视觉偏移最大半径（画布像素）
const TAP_MAX_MS = 300;              // 判定为点按的最大时长（毫秒）
const TAP_MAX_DIST = 14;             // 判定为点按的最大位移（画布像素）
const SECOND_TAP_MIN_X_RATIO = 0.6;  // 摇杆按住时，副指针落在右侧 40% 画布（x >= 60% 宽度）触发点按
const CLICK_DURATION_MS = 100;       // 点击标志自动清零延迟（毫秒）
const TOUCH_BTN_MIN_HOLD_MS = 90;    // 触控按钮最短按压锁存时长（毫秒），避免极快点按在同一帧内按下并松开被边沿检测吞掉

export class InputManager {
    constructor() {
        this.keys = {};
        this.mouse = {
            x: 0,
            y: 0,
            left: false,
            right: false,
            clicked: false,
            target: null // 鼠标点击的目标（行星或UI）
        };

        this.joy = {
            active: false,
            pointerId: null,
            ox: 0,
            oy: 0,
            dx: 0,
            dy: 0
        };

        this.actions = {
            thrust: false,
            left: false,
            right: false,
            up: false,
            down: false,
            scan: false,
            toggleMap: false,
            toggleSurface: false,
            pause: false,
            toggleMute: false,
            restart: false,
            fullscreen: false,
            zoomIn: false,
            zoomOut: false
        };

        // 摇杆四个方向的迟滞激活状态（越过启动死区激活，回落到释放死区以下才释放）
        this._joyDir = {
            left: false,
            right: false,
            up: false,
            down: false
        };
        this._joyStartTime = 0;
        this._joyMaxDist = 0;
        this._clickTimer = null;
        this._touchReleaseTimers = new Map(); // 触控按钮待释放定时器表（按 key 独立管理）
        this._touchPressTimes = new Map();    // 触控按钮最近一次按下时间戳（按 key 独立记录）
        this._listeners = [];

        this.bindEvents();
    }

    // 注册事件并保存引用，便于 destroy 时清理
    addListener(target, type, handler) {
        target.addEventListener(type, handler);
        this._listeners.push([target, type, handler]);
    }

    // 绑定输入事件
    bindEvents() {
        // 键盘事件
        this.addListener(window, 'keydown', this.onKeyDown.bind(this));
        this.addListener(window, 'keyup', this.onKeyUp.bind(this));

        // 鼠标与触屏事件
        const canvas = document.getElementById('game');
        if (canvas) {
            this.addListener(canvas, 'mousemove', this.onMouseMove.bind(this));
            this.addListener(canvas, 'mousedown', this.onMouseDown.bind(this));
            this.addListener(canvas, 'mouseup', this.onMouseUp.bind(this));
            this.addListener(canvas, 'click', this.onMouseClick.bind(this));
            this.addListener(canvas, 'contextmenu', (e) => {
                e.preventDefault(); // 阻止右键菜单
            });

            // 防止鼠标拖拽选中文本
            this.addListener(canvas, 'selectstart', (e) => {
                e.preventDefault();
            });

            // 触控摇杆与点按（仅处理 touch / pen，鼠标走原有监听）
            this.addListener(canvas, 'pointerdown', this.onPointerDown.bind(this));
            this.addListener(canvas, 'pointermove', this.onPointerMove.bind(this));
            this.addListener(canvas, 'pointerup', this.onPointerUp.bind(this));
            this.addListener(canvas, 'pointercancel', this.onPointerCancel.bind(this));
        }

        // 屏幕触控按钮绑定（带 .touch-btn 与 data-key）
        this.bindTouchButtons();

        // 失去焦点时重置所有按键与摇杆
        this.addListener(window, 'blur', this.resetAll.bind(this));
    }

    // 绑定屏幕上的触控按键（支持触控与桌面鼠标调试）
    // 说明：主程序固定步长主循环按帧采样 actions 边沿（pressed），若极快点按导致按下与松开落在同一帧内，
    // 瞬时动作（如星图/暂停）会被整帧吞掉；因此对每个按钮/键做最短 90ms 按压锁存，确保至少被采样到一帧。
    bindTouchButtons() {
        const buttons = document.querySelectorAll('.touch-btn[data-key]');
        buttons.forEach((btn) => {
            const rawKey = (btn.dataset && btn.dataset.key) || (btn.getAttribute && btn.getAttribute('data-key')) || '';
            const key = rawKey.toLowerCase();
            if (!key) return;

            const doRelease = () => {
                this._touchReleaseTimers.delete(key);
                this._touchPressTimes.delete(key);
                this.keys[key] = false;
                this.updateActions();
            };

            const press = (e) => {
                e.preventDefault();
                // 锁存等待释放期间若再次按下同一键，取消残留待释放定时器并按本次按下重新计时
                const pendingTimer = this._touchReleaseTimers.get(key);
                if (pendingTimer !== undefined) {
                    clearTimeout(pendingTimer);
                    this._touchReleaseTimers.delete(key);
                }
                this._touchPressTimes.set(key, performance.now());
                this.keys[key] = true;
                this.updateActions();
            };

            const release = () => {
                // 先清掉该键可能已排队的待释放定时器，避免 pointerup 与 mouseup/leave 连续触发留下重复定时器
                const pendingTimer = this._touchReleaseTimers.get(key);
                if (pendingTimer !== undefined) {
                    clearTimeout(pendingTimer);
                    this._touchReleaseTimers.delete(key);
                }

                const pressedAt = this._touchPressTimes.get(key);
                if (pressedAt !== undefined) {
                    const remaining = TOUCH_BTN_MIN_HOLD_MS - (performance.now() - pressedAt);
                    if (remaining > 0) {
                        // 距按下不足 90ms，推迟到满 90ms 时刻再释放，防止快点被主循环吞帧
                        const timerId = setTimeout(doRelease, Math.ceil(remaining));
                        this._touchReleaseTimers.set(key, timerId);
                        return;
                    }
                }

                doRelease();
            };

            this.addListener(btn, 'pointerdown', press);
            this.addListener(btn, 'pointerup', release);
            this.addListener(btn, 'pointerleave', release);
            this.addListener(btn, 'pointercancel', release);

            // 桌面调试用鼠标同口径绑定，复用同一套 press/release 锁存逻辑
            this.addListener(btn, 'mousedown', press);
            this.addListener(btn, 'mouseup', release);
            this.addListener(btn, 'mouseleave', release);
        });
    }

    // 清理所有触控按钮待释放定时器与按下时间戳，防止失焦或销毁后残留定时器改乱按键状态
    _clearTouchReleaseTimers() {
        this._touchReleaseTimers.forEach((timerId) => {
            clearTimeout(timerId);
        });
        this._touchReleaseTimers.clear();
        this._touchPressTimes.clear();
    }

    // 判断是否为触控或手写笔指针
    isTouchPointer(e) {
        return e.pointerType === 'touch' || e.pointerType === 'pen';
    }

    // 客户端坐标换算回画布像素坐标
    clientToCanvas(e, canvas) {
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (canvas.width / (rect.width || canvas.width));
        const y = (e.clientY - rect.top) * (canvas.height / (rect.height || canvas.height));
        return { x, y, rect };
    }

    // 触发一次画布点击（100ms 后自动清零）
    triggerClick() {
        this.mouse.clicked = true;
        if (this._clickTimer) clearTimeout(this._clickTimer);
        this._clickTimer = setTimeout(() => {
            this.mouse.clicked = false;
            this._clickTimer = null;
        }, CLICK_DURATION_MS);
    }

    // 键盘按下
    onKeyDown(e) {
        const key = e.key.toLowerCase();
        this.keys[key] = true;

        // 防止默认行为（空格滚动、F11全屏等）
        if ([' ', 'f11', 'tab', 'escape'].includes(key)) {
            e.preventDefault();
        }

        this.updateActions();
    }

    // 键盘抬起
    onKeyUp(e) {
        const key = e.key.toLowerCase();
        this.keys[key] = false;
        this.updateActions();
    }

    // 鼠标移动
    onMouseMove(e) {
        const canvas = document.getElementById('game');
        if (!canvas) return;

        // 画布 CSS 尺寸可能被缩放，换算回画布像素坐标
        const { x, y } = this.clientToCanvas(e, canvas);
        this.mouse.x = x;
        this.mouse.y = y;
    }

    // 鼠标按下
    onMouseDown(e) {
        this.onMouseMove(e);
        if (e.button === 0) { // 左键
            this.mouse.left = true;
        } else if (e.button === 2) { // 右键
            this.mouse.right = true;
            e.preventDefault();
        }
        this.updateActions(); // 左键按住=推力，需刷新动作
    }

    // 鼠标抬起
    onMouseUp(e) {
        if (e.button === 0) {
            this.mouse.left = false;
        } else if (e.button === 2) {
            this.mouse.right = false;
        }
        this.updateActions();
    }

    // 鼠标点击
    onMouseClick(e) {
        this.onMouseMove(e);
        this.triggerClick();
    }

    // 触控按下：首个指针建立摇杆原点；摇杆按住时副指针落在画布右侧 40% 直接合成点按
    onPointerDown(e) {
        if (!this.isTouchPointer(e)) return;
        e.preventDefault();

        const canvas = document.getElementById('game');
        if (!canvas) return;

        // 多点触控兜底：摇杆主指针仍在按住时，保留主指针跟踪不被覆盖
        if (this.joy.active) {
            // 第二个（非摇杆）触控指针落在画布右侧 40%（x >= 60% 宽度）时，直接合成一次该点的 click，
            // 让玩家可边拖摇杆边点右侧目标/按钮区；其后续 move/up/cancel 会被 pointerId 守卫忽略
            if (e.pointerId !== this.joy.pointerId && canvas.width > 0) {
                const { x, y } = this.clientToCanvas(e, canvas);
                if (x >= canvas.width * SECOND_TAP_MIN_X_RATIO) {
                    this.mouse.x = x;
                    this.mouse.y = y;
                    this.triggerClick();
                }
            }
            return;
        }

        const { x, y, rect } = this.clientToCanvas(e, canvas);
        this.joy.active = true;
        this.joy.pointerId = e.pointerId;
        this.joy.ox = x;
        this.joy.oy = y;
        this.joy.dx = 0;
        this.joy.dy = 0;
        this._joyDir.left = false;
        this._joyDir.right = false;
        this._joyDir.up = false;
        this._joyDir.down = false;
        this._joyStartTime = Date.now();
        this._joyMaxDist = 0;

        this.mouse.x = x;
        this.mouse.y = y;

        // 捕获指针，避免手指拖出画布边缘后丢失抬起事件
        if (canvas.setPointerCapture) {
            try {
                canvas.setPointerCapture(e.pointerId);
            } catch (_) {
                // 合成事件或无活跃指针时忽略
            }
        }

        this.updateJoyVisual(canvas, rect);
        this.updateActions();
    }

    // 触控移动：更新摇杆位移与当前触点坐标
    onPointerMove(e) {
        if (!this.isTouchPointer(e)) return;
        e.preventDefault();

        // 仅跟踪摇杆主指针；副指针（含右侧点按兜底）的 move 忽略，不影响摇杆
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;

        const canvas = document.getElementById('game');
        if (!canvas) return;

        const { x, y, rect } = this.clientToCanvas(e, canvas);
        // 若当前有尚未消费的合成点击（如副指针刚点按右侧），避免被摇杆移动覆盖点击坐标
        if (!this.mouse.clicked) {
            this.mouse.x = x;
            this.mouse.y = y;
        }

        this.joy.dx = x - this.joy.ox;
        this.joy.dy = y - this.joy.oy;
        const dist = Math.hypot(this.joy.dx, this.joy.dy);
        if (dist > this._joyMaxDist) {
            this._joyMaxDist = dist;
        }

        this.updateJoyVisual(canvas, rect);
        this.updateActions();
    }

    // 触控抬起：短时小位移视为点击，随后清零摇杆
    onPointerUp(e) {
        if (!this.isTouchPointer(e)) return;
        e.preventDefault();

        // 仅响应摇杆主指针抬起；副指针抬起不影响摇杆跟踪
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;

        const canvas = document.getElementById('game');
        let endX = this.joy.ox + this.joy.dx;
        let endY = this.joy.oy + this.joy.dy;
        if (canvas) {
            const pos = this.clientToCanvas(e, canvas);
            endX = pos.x;
            endY = pos.y;
            if (!this.mouse.clicked) {
                this.mouse.x = endX;
                this.mouse.y = endY;
            }
        }

        const elapsed = Date.now() - this._joyStartTime;
        const endDist = Math.hypot(endX - this.joy.ox, endY - this.joy.oy);
        const totalDist = Math.max(this._joyMaxDist, endDist);

        // 300ms 内结束且位移 < 14 画布像素，按点击处理
        if (elapsed <= TAP_MAX_MS && totalDist < TAP_MAX_DIST) {
            this.mouse.x = endX;
            this.mouse.y = endY;
            this.triggerClick();
        }

        this.resetJoy();
        this.updateActions();
    }

    // 触控取消：清零摇杆并刷新动作
    onPointerCancel(e) {
        if (!this.isTouchPointer(e)) return;
        e.preventDefault();

        // 仅响应摇杆主指针取消；副指针取消不影响摇杆跟踪
        if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;

        this.resetJoy();
        this.updateActions();
    }

    // 更新摇杆视觉元素（防御式：缺少对应 DOM 时静默跳过）
    updateJoyVisual(canvas, rect) {
        const base = document.getElementById('joy-base');
        const nub = document.getElementById('joy-nub');

        if (!this.joy.active) {
            if (base) base.classList.remove('on');
            if (nub) nub.style.transform = 'translate(calc(-50% + 0px), calc(-50% + 0px))';
            return;
        }

        if (!base || !nub) return;

        const targetCanvas = canvas || document.getElementById('game');
        if (!targetCanvas || !targetCanvas.width || !targetCanvas.height) return;

        const box = rect || targetCanvas.getBoundingClientRect();
        base.classList.add('on');
        base.style.left = `${(this.joy.ox / targetCanvas.width) * 100}%`;
        base.style.top = `${(this.joy.oy / targetCanvas.height) * 100}%`;

        // 将摇杆位移钳制在最大半径内
        let cx = this.joy.dx;
        let cy = this.joy.dy;
        const dist = Math.hypot(cx, cy);
        if (dist > JOY_MAX_RADIUS) {
            const ratio = JOY_MAX_RADIUS / dist;
            cx *= ratio;
            cy *= ratio;
        }

        // 按画布显示缩放比将画布像素位移换算为 CSS 像素
        const scale = (box.width || targetCanvas.width) / targetCanvas.width;
        const xPx = Number((cx * scale).toFixed(2));
        const yPx = Number((cy * scale).toFixed(2));
        nub.style.transform = `translate(calc(-50% + ${xPx}px), calc(-50% + ${yPx}px))`;
    }

    // 清零触控摇杆状态与视觉
    resetJoy() {
        this.joy.active = false;
        this.joy.pointerId = null;
        this.joy.ox = 0;
        this.joy.oy = 0;
        this.joy.dx = 0;
        this.joy.dy = 0;
        this._joyDir.left = false;
        this._joyDir.right = false;
        this._joyDir.up = false;
        this._joyDir.down = false;
        this._joyStartTime = 0;
        this._joyMaxDist = 0;
        this.updateJoyVisual();
    }

    // 单方向迟滞死区判定：未激活需越过启动死区(16)，已激活回落到释放死区(10)以下才释放
    _evalJoyDir(wasActive, displacement) {
        return wasActive ? displacement >= JOY_DEADZONE_OFF : displacement > JOY_DEADZONE_ON;
    }

    // 更新动作状态
    updateActions() {
        if (this.joy.active) {
            this._joyDir.left = this._evalJoyDir(this._joyDir.left, -this.joy.dx);
            this._joyDir.right = this._evalJoyDir(this._joyDir.right, this.joy.dx);
            this._joyDir.up = this._evalJoyDir(this._joyDir.up, -this.joy.dy);
            this._joyDir.down = this._evalJoyDir(this._joyDir.down, this.joy.dy);
        } else {
            this._joyDir.left = false;
            this._joyDir.right = false;
            this._joyDir.up = false;
            this._joyDir.down = false;
        }

        const joyLeft = this._joyDir.left;
        const joyRight = this._joyDir.right;
        const joyUp = this._joyDir.up;
        const joyDown = this._joyDir.down;

        // 方向控制：WASD / 方向键 / 鼠标左键 / 触控摇杆
        this.actions.thrust = !!(this.keys['w'] || this.keys['arrowup'] || this.mouse.left || joyUp);
        this.actions.left = !!(this.keys['a'] || this.keys['arrowleft'] || joyLeft);
        this.actions.right = !!(this.keys['d'] || this.keys['arrowright'] || joyRight);
        this.actions.up = !!(this.keys['w'] || this.keys['arrowup'] || joyUp);
        this.actions.down = !!(this.keys['s'] || this.keys['arrowdown'] || joyDown);

        // 功能键
        this.actions.scan = !!(this.keys['e'] || this.keys[' ']); // E 或 空格
        this.actions.toggleMap = !!(this.keys['m'] || this.keys['tab']);
        this.actions.toggleSurface = !!this.keys['f']; // 临时使用F键，实际应在合适场景激活
        this.actions.pause = !!(this.keys['p'] || this.keys['escape']);
        this.actions.toggleMute = !!this.keys['n'];
        this.actions.restart = !!this.keys['r'];
        this.actions.fullscreen = !!this.keys['f11'];

        // 缩放控制
        this.actions.zoomIn = !!(this.keys['+'] || this.keys['=']);
        this.actions.zoomOut = !!(this.keys['-'] || this.keys['_']);
    }

    // 重置所有输入状态
    resetAll() {
        this._clearTouchReleaseTimers();
        this.keys = {};
        this.mouse.left = false;
        this.mouse.right = false;
        this.mouse.clicked = false;
        if (this._clickTimer) {
            clearTimeout(this._clickTimer);
            this._clickTimer = null;
        }
        this.resetJoy();
        this.updateActions();
    }

    // 获取鼠标位置（相对于画布）
    getMousePos() {
        return {
            x: this.mouse.x,
            y: this.mouse.y
        };
    }

    // 检查鼠标是否在某个区域内
    isMouseInRect(x, y, width, height) {
        return this.mouse.x >= x &&
               this.mouse.x <= x + width &&
               this.mouse.y >= y &&
               this.mouse.y <= y + height;
    }

    // 检查鼠标点击是否在某个区域内
    isClickInRect(x, y, width, height) {
        if (!this.mouse.clicked) return false;

        const inRect = this.isMouseInRect(x, y, width, height);
        if (inRect) {
            this.mouse.clicked = false; // 消耗点击
        }
        return inRect;
    }

    // 获取当前输入摘要（用于调试）
    getInputSummary() {
        const activeKeys = Object.entries(this.keys)
            .filter(([_, pressed]) => pressed)
            .map(([key]) => key);

        return {
            keys: activeKeys,
            mouse: {
                x: Math.floor(this.mouse.x),
                y: Math.floor(this.mouse.y),
                left: this.mouse.left,
                right: this.mouse.right,
                clicked: this.mouse.clicked
            },
            joy: {
                active: this.joy.active,
                dx: Math.round(this.joy.dx) || 0,
                dy: Math.round(this.joy.dy) || 0
            },
            actions: { ...this.actions }
        };
    }

    // 清除特定动作（避免重复触发）
    clearAction(actionName) {
        if (this.actions.hasOwnProperty(actionName)) {
            this.actions[actionName] = false;
        }

        // 清除对应的键状态
        const keyMap = {
            scan: ['e', ' '],
            toggleMap: ['m', 'tab'],
            pause: ['p', 'escape'],
            toggleMute: ['n'],
            restart: ['r']
        };

        if (keyMap[actionName]) {
            keyMap[actionName].forEach(key => {
                this.keys[key] = false;
            });
        }
    }

    // 设置鼠标目标（行星等）
    setMouseTarget(target) {
        this.mouse.target = target;
    }

    // 获取鼠标目标
    getMouseTarget() {
        return this.mouse.target;
    }

    // 清除鼠标目标
    clearMouseTarget() {
        this.mouse.target = null;
    }

    // 检查是否有任何输入
    hasAnyInput() {
        return Object.values(this.actions).some(v => v) ||
               this.mouse.left ||
               this.mouse.right ||
               this.mouse.clicked ||
               this.joy.active;
    }

    // 销毁（清理事件监听器）
    destroy() {
        this._listeners.forEach(([target, type, handler]) => {
            target.removeEventListener(type, handler);
        });
        this._listeners = [];

        this._clearTouchReleaseTimers();
        if (this._clickTimer) {
            clearTimeout(this._clickTimer);
            this._clickTimer = null;
        }
        this.resetJoy();
    }
}

// 全局输入实例
export const inputManager = new InputManager();
