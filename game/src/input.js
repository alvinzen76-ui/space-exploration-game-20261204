// 键盘+鼠标输入处理
import { CONFIG } from './config.js';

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

        this.bindEvents();
    }

    // 绑定输入事件
    bindEvents() {
        // 键盘事件
        window.addEventListener('keydown', this.onKeyDown.bind(this));
        window.addEventListener('keyup', this.onKeyUp.bind(this));

        // 鼠标事件
        const canvas = document.getElementById('game');
        if (canvas) {
            canvas.addEventListener('mousemove', this.onMouseMove.bind(this));
            canvas.addEventListener('mousedown', this.onMouseDown.bind(this));
            canvas.addEventListener('mouseup', this.onMouseUp.bind(this));
            canvas.addEventListener('click', this.onMouseClick.bind(this));
            canvas.addEventListener('contextmenu', (e) => {
                e.preventDefault(); // 阻止右键菜单
            });

            // 防止鼠标拖拽选中文本
            canvas.addEventListener('selectstart', (e) => {
                e.preventDefault();
            });
        }

        // 失去焦点时重置所有按键
        window.addEventListener('blur', this.resetAll.bind(this));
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
        const rect = canvas.getBoundingClientRect();
        this.mouse.x = (e.clientX - rect.left) * (canvas.width / (rect.width || canvas.width));
        this.mouse.y = (e.clientY - rect.top) * (canvas.height / (rect.height || canvas.height));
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
        this.mouse.clicked = true;
        setTimeout(() => {
            this.mouse.clicked = false;
        }, 100); // 重置点击标志
    }

    // 更新动作状态
    updateActions() {
        // 方向控制：WASD 或 方向键
        this.actions.thrust = this.keys['w'] || this.keys['arrowup'] || this.mouse.left;
        this.actions.left = this.keys['a'] || this.keys['arrowleft'];
        this.actions.right = this.keys['d'] || this.keys['arrowright'];
        this.actions.up = this.keys['w'] || this.keys['arrowup'];
        this.actions.down = this.keys['s'] || this.keys['arrowdown'];

        // 功能键
        this.actions.scan = this.keys['e'] || this.keys[' ']; // E 或 空格
        this.actions.toggleMap = this.keys['m'] || this.keys['tab'];
        this.actions.toggleSurface = this.keys['f']; // 临时使用F键，实际应在合适场景激活
        this.actions.pause = this.keys['p'] || this.keys['escape'];
        this.actions.toggleMute = this.keys['n'];
        this.actions.restart = this.keys['r'];
        this.actions.fullscreen = this.keys['f11'];

        // 缩放控制
        this.actions.zoomIn = this.keys['+'] || this.keys['='];
        this.actions.zoomOut = this.keys['-'] || this.keys['_'];
    }

    // 重置所有输入状态
    resetAll() {
        this.keys = {};
        this.mouse.left = false;
        this.mouse.right = false;
        this.mouse.clicked = false;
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
               this.mouse.clicked;
    }

    // 销毁（清理事件监听器）
    destroy() {
        // 注意：这里只移除我们添加的事件监听器
        // 在实际应用中，需要保存对回调函数的引用
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('blur', this.resetAll);

        const canvas = document.getElementById('game');
        if (canvas) {
            canvas.removeEventListener('mousemove', this.onMouseMove);
            canvas.removeEventListener('mousedown', this.onMouseDown);
            canvas.removeEventListener('mouseup', this.onMouseUp);
            canvas.removeEventListener('click', this.onMouseClick);
        }
    }
}

// 全局输入实例
export const inputManager = new InputManager();