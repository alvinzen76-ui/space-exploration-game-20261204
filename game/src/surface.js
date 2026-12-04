// 地表探测模式：行星地表特写场景
import { CONFIG } from './config.js';

export class SurfaceMode {
    constructor() {
        this.reset();
    }

    reset() {
        this.active = false;
        this.planet = null;
        this.startTime = 0;
        this.progress = 0;
        this.complete = false;

        // 探测车状态
        this.rover = {
            x: 0,
            y: 0,
            targetX: 0,
            targetY: 0,
            moving: false,
            speed: 2,
            samples: 0,
            maxSamples: 3,
            scanRadius: 30
        };

        // 地表样本点
        this.samplePoints = [];

        // 地表特征
        this.features = [];

        // 天空元素
        this.skyElements = [];
    }

    // 进入地表模式
    enter(planet) {
        if (!planet || planet.type.id === 'gas') {
            return false; // 气态行星没有地表
        }

        this.active = true;
        this.planet = planet;
        this.startTime = Date.now();
        this.progress = 0;
        this.complete = false;

        // 初始化探测车位置（屏幕中央）
        this.rover.x = CONFIG.WIDTH / 2;
        this.rover.y = CONFIG.HEIGHT * 0.7;
        this.rover.targetX = this.rover.x;
        this.rover.targetY = this.rover.y;
        this.rover.moving = false;
        this.rover.samples = 0;

        // 生成样本点
        this.generateSamplePoints();

        // 生成地表特征
        this.generateFeatures(planet);

        // 生成天空元素
        this.generateSkyElements(planet);

        return true;
    }

    // 退出地表模式
    exit() {
        this.active = false;
        this.complete = true;

        // 返回采集的样本数
        return this.rover.samples;
    }

    // 更新地表模式
    update(deltaTime, mouseX, mouseY, mouseClick) {
        if (!this.active) return;

        // 更新进度
        const elapsed = (Date.now() - this.startTime) / 1000;
        this.progress = Math.min(1.0, elapsed / CONFIG.GAMEPLAY.SURFACE_MODE_TIME);

        // 检查是否超时完成
        if (this.progress >= 1.0 && !this.complete) {
            this.complete = true;
        }

        // 处理鼠标点击设置目标
        if (mouseClick) {
            this.rover.targetX = mouseX;
            this.rover.targetY = mouseY;
            this.rover.moving = true;
        }

        // 移动探测车
        if (this.rover.moving) {
            const dx = this.rover.targetX - this.rover.x;
            const dy = this.rover.targetY - this.rover.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance > 1) {
                this.rover.x += (dx / distance) * this.rover.speed;
                this.rover.y += (dy / distance) * this.rover.speed;
            } else {
                this.rover.moving = false;
            }
        }

        // 检查样本采集
        for (let i = this.samplePoints.length - 1; i >= 0; i--) {
            const point = this.samplePoints[i];
            if (point.collected) continue;

            const dx = point.x - this.rover.x;
            const dy = point.y - this.rover.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < this.rover.scanRadius) {
                point.collected = true;
                this.rover.samples++;
                point.collectTime = Date.now();

                // 如果收集了足够样本，标记完成
                if (this.rover.samples >= this.rover.maxSamples) {
                    this.complete = true;
                }
            }
        }

        // 更新特征动画
        this.updateFeatures(deltaTime);

        // 更新天空元素动画
        this.updateSkyElements(deltaTime);
    }

    // 生成样本点
    generateSamplePoints() {
        this.samplePoints = [];
        const count = this.rover.maxSamples + 2; // 额外2个作为可选

        for (let i = 0; i < count; i++) {
            // 在探测车周围合理区域生成点
            const angle = (i / count) * Math.PI * 2;
            const distance = 100 + Math.random() * 150;

            // 纵向压扁，保证样本点都落在地平线以下、画面以内
            this.samplePoints.push({
                x: CONFIG.WIDTH / 2 + Math.cos(angle) * distance,
                y: CONFIG.HEIGHT * 0.7 + Math.sin(angle) * distance * 0.35,
                radius: 8 + Math.random() * 8,
                value: 1 + Math.floor(Math.random() * 3),
                collected: false,
                collectTime: 0,
                pulse: Math.random() * Math.PI * 2
            });
        }
    }

    // 生成地表特征（基于行星类型）
    generateFeatures(planet) {
        this.features = [];
        const type = planet.type.id;
        const featureCount = 8 + Math.floor(Math.random() * 5);

        for (let i = 0; i < featureCount; i++) {
            const x = Math.random() * CONFIG.WIDTH;
            const y = CONFIG.HEIGHT * 0.5 + Math.random() * (CONFIG.HEIGHT * 0.4);

            let feature;

            switch (type) {
                case 'lava':
                    feature = {
                        type: 'lava',
                        x,
                        y,
                        radius: 10 + Math.random() * 30,
                        color: planet.color,
                        glow: 0.5 + Math.random() * 0.5,
                        pulseSpeed: 0.5 + Math.random() * 1.5,
                        pulsePhase: Math.random() * Math.PI * 2
                    };
                    break;

                case 'ice':
                    feature = {
                        type: 'ice',
                        x,
                        y,
                        radius: 15 + Math.random() * 40,
                        color: planet.atmosphere,
                        crystalCount: 3 + Math.floor(Math.random() * 5),
                        rotation: Math.random() * Math.PI * 2,
                        rotationSpeed: -0.2 + Math.random() * 0.4
                    };
                    break;

                case 'crystal':
                    feature = {
                        type: 'crystal',
                        x,
                        y,
                        radius: 20 + Math.random() * 50,
                        color: planet.color,
                        height: 20 + Math.random() * 60,
                        segments: 4 + Math.floor(Math.random() * 4),
                        sparkle: Math.random() > 0.7
                    };
                    break;

                case 'green':
                    feature = {
                        type: 'spore',
                        x,
                        y,
                        radius: 12 + Math.random() * 25,
                        color: planet.atmosphere,
                        density: 0.3 + Math.random() * 0.7,
                        driftX: -1 + Math.random() * 2,
                        driftY: -0.5 + Math.random() * 1
                    };
                    break;

                case 'ocean':
                    feature = {
                        type: 'geyser',
                        x,
                        y,
                        radius: 8 + Math.random() * 20,
                        color: planet.color,
                        height: 30 + Math.random() * 70,
                        eruptionProgress: Math.random(),
                        eruptionSpeed: 0.2 + Math.random() * 0.5
                    };
                    break;

                case 'desert':
                    feature = {
                        type: 'dune',
                        x,
                        y,
                        radius: 25 + Math.random() * 60,
                        color: planet.color,
                        width: 40 + Math.random() * 80,
                        height: 10 + Math.random() * 30,
                        windSpeed: 0.1 + Math.random() * 0.3
                    };
                    break;

                default:
                    feature = {
                        type: 'rock',
                        x,
                        y,
                        radius: 10 + Math.random() * 25,
                        color: '#795548'
                    };
            }

            this.features.push(feature);
        }
    }

    // 生成天空元素（母星等）
    generateSkyElements(planet) {
        this.skyElements = [];

        // 母星（在背景中）
        this.skyElements.push({
            type: 'homestar',
            x: CONFIG.WIDTH * 0.8,
            y: CONFIG.HEIGHT * 0.2,
            radius: 40,
            color: '#4fc3f7',
            glow: true,
            glowRadius: 60,
            pulseSpeed: 0.3
        });

        // 小星星
        const starCount = 30 + Math.floor(Math.random() * 20);
        for (let i = 0; i < starCount; i++) {
            this.skyElements.push({
                type: 'star',
                x: Math.random() * CONFIG.WIDTH,
                y: Math.random() * (CONFIG.HEIGHT * 0.4),
                radius: 0.5 + Math.random() * 1.5,
                brightness: 0.5 + Math.random() * 0.5,
                twinkleSpeed: 0.5 + Math.random() * 2,
                twinklePhase: Math.random() * Math.PI * 2
            });
        }

        // 行星光环（如果行星有光环）
        if (planet.hasRings) {
            this.skyElements.push({
                type: 'ring',
                x: CONFIG.WIDTH * 0.2,
                y: CONFIG.HEIGHT * 0.3,
                radius: 80,
                width: 20,
                color: CONFIG.COLORS.RING_COLOR,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: 0.02
            });
        }
    }

    // 更新特征动画
    updateFeatures(deltaTime) {
        for (const feature of this.features) {
            switch (feature.type) {
                case 'lava':
                    feature.pulsePhase += feature.pulseSpeed * deltaTime;
                    feature.glow = 0.5 + Math.sin(feature.pulsePhase) * 0.3;
                    break;

                case 'ice':
                    feature.rotation += feature.rotationSpeed * deltaTime;
                    break;

                case 'geyser':
                    feature.eruptionProgress += feature.eruptionSpeed * deltaTime;
                    if (feature.eruptionProgress > 1) {
                        feature.eruptionProgress = 0;
                    }
                    break;

                case 'spore':
                    feature.x += feature.driftX * deltaTime;
                    feature.y += feature.driftY * deltaTime;

                    // 边界回绕
                    if (feature.x < -50) feature.x = CONFIG.WIDTH + 50;
                    if (feature.x > CONFIG.WIDTH + 50) feature.x = -50;
                    if (feature.y < CONFIG.HEIGHT * 0.5) feature.y = CONFIG.HEIGHT * 0.9;
                    if (feature.y > CONFIG.HEIGHT * 0.9) feature.y = CONFIG.HEIGHT * 0.5;
                    break;

                case 'dune':
                    feature.x += feature.windSpeed * deltaTime;
                    if (feature.x > CONFIG.WIDTH + 100) {
                        feature.x = -100;
                    }
                    break;
            }
        }
    }

    // 更新天空元素动画
    updateSkyElements(deltaTime) {
        for (const element of this.skyElements) {
            switch (element.type) {
                case 'homestar':
                    element.pulsePhase = (element.pulsePhase || 0) + element.pulseSpeed * deltaTime;
                    element.glowRadius = 60 + Math.sin(element.pulsePhase) * 10;
                    break;

                case 'star':
                    element.twinklePhase += element.twinkleSpeed * deltaTime;
                    element.brightness = 0.5 + Math.sin(element.twinklePhase) * 0.3;
                    break;

                case 'ring':
                    element.rotation += element.rotationSpeed * deltaTime;
                    break;
            }
        }
    }

    // 获取当前状态
    getState() {
        return {
            active: this.active,
            planet: this.planet,
            progress: this.progress,
            complete: this.complete,
            rover: { ...this.rover },
            samplePoints: [...this.samplePoints],
            features: [...this.features],
            skyElements: [...this.skyElements],
            timeRemaining: Math.max(0, CONFIG.GAMEPLAY.SURFACE_MODE_TIME - (Date.now() - this.startTime) / 1000)
        };
    }

    // 检查是否应该退出（完成或超时）
    shouldExit() {
        return this.complete || this.progress >= 1.0;
    }

    // 获取采集的样本数
    getCollectedSamples() {
        return this.rover.samples;
    }

    // 为截图模式设置预设地表场景
    setupForShot(planet) {
        this.reset();
        this.enter(planet);

        // 模拟采集了一些样本
        this.rover.samples = 2;
        this.samplePoints[0].collected = true;
        this.samplePoints[1].collected = true;
        this.samplePoints[0].collectTime = Date.now() - 1000;
        this.samplePoints[1].collectTime = Date.now() - 500;

        // 设置探测车在移动
        this.rover.moving = true;
        this.rover.targetX = CONFIG.WIDTH * 0.6;
        this.rover.targetY = CONFIG.HEIGHT * 0.65;
        this.rover.x = CONFIG.WIDTH * 0.4;
        this.rover.y = CONFIG.HEIGHT * 0.7;

        // 设置进度
        this.progress = 0.6;
        this.startTime = Date.now() - (CONFIG.GAMEPLAY.SURFACE_MODE_TIME * 0.6 * 1000);
    }

    // 获取用于渲染的数据
    getRenderData() {
        return {
            rover: this.rover,
            samplePoints: this.samplePoints,
            features: this.features,
            skyElements: this.skyElements,
            horizonY: CONFIG.HEIGHT * 0.5,
            backgroundColor: this.planet ? this.planet.color + '20' : CONFIG.COLORS.SPACE_BG,
            planetColor: this.planet ? this.planet.color : '#ffffff',
            atmosphereColor: this.planet ? this.planet.atmosphere : '#ffffff'
        };
    }
}