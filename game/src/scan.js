// 扫描系统：扫描圈动画、扫描进度、发现生成
import { CONFIG } from './config.js';

export class ScanSystem {
    constructor() {
        this.reset();
    }

    reset() {
        this.activeScan = null;
        this.scanComplete = false;
        this.discoveryMade = false;
    }

    // 开始扫描行星
    startScan(planet, worldTime) {
        if (!planet || planet.scanned || !planet.canScan) {
            return false;
        }

        this.activeScan = {
            planet: planet,
            startTime: worldTime,
            progress: 0,
            radius: 0,
            maxRadius: planet.radius * 2,
            complete: false,
            discoveryText: ''
        };

        this.scanComplete = false;
        this.discoveryMade = false;
        return true;
    }

    // 更新扫描进度
    update(deltaTime, worldTime) {
        if (!this.activeScan) return;

        const scan = this.activeScan;
        const scanDuration = CONFIG.GAMEPLAY.SCAN_TIME;

        // 更新扫描进度
        scan.progress = Math.min(1.0, (worldTime - scan.startTime) / scanDuration);

        // 更新扫描圈半径
        scan.radius = scan.progress * scan.maxRadius;

        // 检查是否完成扫描
        if (scan.progress >= 1.0 && !scan.complete) {
            this.completeScan();
        }
    }

    // 完成扫描
    completeScan() {
        if (!this.activeScan) return;

        const scan = this.activeScan;
        scan.complete = true;
        scan.planet.scanned = true;
        scan.planet.discovered = true;

        // 生成发现文本
        const planetType = scan.planet.type;
        const discoveryTexts = planetType.discoveryTexts;
        const randomIndex = Math.floor(Math.random() * discoveryTexts.length);
        scan.discoveryText = discoveryTexts[randomIndex];

        // 计算资源奖励
        const samples = Math.floor(
            CONFIG.RESOURCES.PLANET_SAMPLES_MIN +
            Math.random() * (CONFIG.RESOURCES.PLANET_SAMPLES_MAX - CONFIG.RESOURCES.PLANET_SAMPLES_MIN)
        );

        const data = Math.floor(
            CONFIG.RESOURCES.PLANET_DATA_MIN +
            Math.random() * (CONFIG.RESOURCES.PLANET_DATA_MAX - CONFIG.RESOURCES.PLANET_DATA_MIN)
        );

        scan.samplesReward = samples;
        scan.dataReward = data;
        scan.planet.samplesCollected = samples;
        scan.planet.dataCollected = data;

        this.scanComplete = true;
        this.discoveryMade = true;

        // 如果是岩石行星，标记可以进入地表模式
        if (planetType.id !== 'gas') {
            scan.planet.canSurface = true;
        }
    }

    // 结束扫描（手动取消或离开）
    endScan() {
        if (this.activeScan && !this.activeScan.complete) {
            this.activeScan.planet.scanProgress = this.activeScan.progress;
        }
        this.activeScan = null;
        this.scanComplete = false;
    }

    // 获取当前扫描状态
    getScanState() {
        if (!this.activeScan) return null;

        return {
            planet: this.activeScan.planet,
            progress: this.activeScan.progress,
            radius: this.activeScan.radius,
            complete: this.activeScan.complete,
            discoveryText: this.activeScan.discoveryText,
            samplesReward: this.activeScan.samplesReward,
            dataReward: this.activeScan.dataReward
        };
    }

    // 检查是否有活跃扫描
    isScanning() {
        return !!this.activeScan;
    }

    // 检查扫描是否完成
    isScanComplete() {
        return this.scanComplete;
    }

    // 获取发现结果
    getDiscoveryResult() {
        if (!this.activeScan || !this.scanComplete) {
            return null;
        }

        return {
            planetName: this.activeScan.planet.name,
            planetType: this.activeScan.planet.type.id,
            discoveryText: this.activeScan.discoveryText,
            samples: this.activeScan.samplesReward,
            data: this.activeScan.dataReward,
            timestamp: Date.now(),
            // 为下一颗行星生成线索
            nextClue: this.generateNextClue(this.activeScan.planet)
        };
    }

    // 为截图模式生成预设扫描状态
    setupForShot(shotType, planet) {
        this.reset();

        if (shotType === 'cover') {
            // cover 场景：扫描圈正亮起
            this.activeScan = {
                planet: planet,
                startTime: 0,
                progress: 0.6, // 60% 进度
                radius: planet.radius * 1.2,
                maxRadius: planet.radius * 2,
                complete: false,
                discoveryText: '正在扫描气态巨行星大气成分...',
                samplesReward: 0,
                dataReward: 0
            };
            this.scanComplete = false;
        } else if (shotType === 'surface') {
            // surface 场景：扫描已完成，可以进入地表
            this.activeScan = {
                planet: planet,
                startTime: 0,
                progress: 1.0,
                radius: planet.radius * 2,
                maxRadius: planet.radius * 2,
                complete: true,
                discoveryText: '检测到熔岩行星地表活动',
                samplesReward: 5,
                dataReward: 12
            };
            this.scanComplete = true;
            planet.canSurface = true;
            planet.scanned = true;
            planet.discovered = true;
        }
    }

    // 生成下一颗行星的线索
    generateNextClue(currentPlanet) {
        const clues = [
            `根据 ${currentPlanet.name} 的引力数据，推测下一颗行星位于相对方位 ${Math.floor(Math.random() * 360)}°`,
            `${currentPlanet.name} 的大气成分分析揭示了附近存在富含 ${['硅', '碳', '氮', '氧'][Math.floor(Math.random() * 4)]} 的行星`,
            `从 ${currentPlanet.name} 观测到的光谱异常指向了邻近的恒星系`,
            `${currentPlanet.name} 的轨道扰动表明存在另一颗质量相似的行星`,
            `根据 ${currentPlanet.name} 的磁场读数，绘制出了前往资源丰富区域的航线`
        ];

        return clues[Math.floor(Math.random() * clues.length)];
    }

    // 获取扫描消耗（燃料/时间）
    getScanResourceCost() {
        if (!this.activeScan) return 0;
        return CONFIG.RESOURCES.FUEL_CONSUMPTION_IDLE * 2;
    }

    // 检查是否在扫描范围内
    isInScanRange(shipX, shipY, planet) {
        if (!planet) return false;

        const dx = shipX - planet.x;
        const dy = shipY - planet.y;
        const distance = Math.sqrt(dx * dx + dy * dy) - planet.radius;

        return distance <= CONFIG.PHYSICS.PLANET_SCAN_DISTANCE;
    }

    // 获取行星扫描状态文本
    getPlanetScanStatus(planet) {
        if (!planet) return '未知';

        if (planet.scanned) {
            return '已扫描';
        } else if (planet.discovered) {
            return '已发现';
        } else {
            return '未探索';
        }
    }

    // 获取扫描圈绘制数据
    getScanRenderData() {
        if (!this.activeScan) return null;

        const scan = this.activeScan;
        const colors = CONFIG.COLORS;

        return {
            x: scan.planet.x,
            y: scan.planet.y,
            radius: scan.radius,
            progress: scan.progress,
            complete: scan.complete,
            color: scan.complete ? colors.SCAN_COMPLETE : colors.SCAN_RING,
            fillColor: scan.complete ?
                `rgba(0, 200, 83, ${0.1 + scan.progress * 0.2})` :
                `rgba(0, 229, 255, ${0.1 + scan.progress * 0.2})`,
            pulse: Math.sin(Date.now() / 200) * 0.2 + 0.8,
            segments: 32
        };
    }
}