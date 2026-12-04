// 世界生成与状态管理：星系、行星、星云、小行星
import { CONFIG, PLANET_TYPES } from './config.js';
import { createRandom, generateNebulaPositions, generateStars, generateAsteroidBelt } from './random.js';

export class World {
    constructor(seed = 1) {
        this.random = createRandom(seed);
        this.width = CONFIG.WIDTH;
        this.height = CONFIG.HEIGHT;
        this.center = { x: this.width / 2, y: this.height / 2 };

        this.planets = [];
        this.stars = [];
        this.nebulas = [];
        this.asteroids = [];
        this.homeStation = null;

        this.generateGalaxy();
    }

    // 生成整个星系
    generateGalaxy() {
        // 生成背景星星
        this.stars = generateStars(this.random, 200, this.width, this.height);

        // 生成星云
        this.nebulas = generateNebulaPositions(this.random, 3, this.width, this.height);

        // 生成母星空间站（起始点）
        this.homeStation = {
            x: this.center.x,
            y: this.center.y,
            radius: 40,
            type: 'station',
            name: '母星空间站 Home Station',
            color: '#2196f3',
            docked: true
        };

        // 生成行星
        const planetCount = CONFIG.GAMEPLAY.PLANET_COUNT;
        const minDistance = 300;
        const maxAttempts = 400;

        // 类型按种子洗牌后轮流取用，保证星系里各类型都出现
        const typeOrder = [...PLANET_TYPES];
        for (let i = typeOrder.length - 1; i > 0; i--) {
            const j = this.random.int(0, i);
            [typeOrder[i], typeOrder[j]] = [typeOrder[j], typeOrder[i]];
        }

        // 按等分角度槽位加抖动放置，纯随机拒绝采样在 350~440 的环带里常放不下 7 颗
        const slotOffset = this.random.next() * Math.PI * 2;
        const slotWidth = (Math.PI * 2) / planetCount;
        // 全星系共用一个公转角速度：各自转速不同会让行星随时间互相穿插重叠
        const systemSpin = this.random.range(0.02, 0.05) * (this.random.chance() ? 1 : -1);

        for (let i = 0; i < planetCount; i++) {
            let placed = false;
            let attempts = 0;

            while (!placed && attempts < maxAttempts) {
                attempts++;

                // 计算行星位置（避免重叠）
                const distanceFromCenter = this.random.range(250, this.width / 2 - 200);
                const angle = attempts <= maxAttempts / 2
                    ? slotOffset + i * slotWidth + this.random.range(-0.15, 0.15) * slotWidth
                    : this.random.next() * Math.PI * 2;

                const x = this.center.x + Math.cos(angle) * distanceFromCenter;
                const y = this.center.y + Math.sin(angle) * distanceFromCenter;

                // 检查是否与其他行星或空间站太近
                let tooClose = false;

                // 与空间站的距离检查
                const dx = x - this.homeStation.x;
                const dy = y - this.homeStation.y;
                const distToStation = Math.sqrt(dx * dx + dy * dy);
                if (distToStation < 350) {
                    tooClose = true;
                }

                // 与其他行星的距离检查
                for (const planet of this.planets) {
                    const dx2 = x - planet.x;
                    const dy2 = y - planet.y;
                    const distToPlanet = Math.sqrt(dx2 * dx2 + dy2 * dy2);
                    if (distToPlanet < minDistance) {
                        tooClose = true;
                        break;
                    }
                }

                if (!tooClose) {
                    const planetType = typeOrder[this.planets.length % typeOrder.length];
                    const radius = this.random.range(
                        CONFIG.PHYSICS.PLANET_MIN_RADIUS,
                        CONFIG.PHYSICS.PLANET_MAX_RADIUS
                    );

                    // 确定是否已被发现
                    const discovered = false;

                    this.planets.push({
                        x,
                        y,
                        radius,
                        type: planetType,
                        name: planetType.name,
                        color: planetType.color,
                        atmosphere: planetType.atmosphere,
                        hasRings: planetType.hasRings && this.random.chance(0.6),
                        ringRadius: radius * 1.8,
                        ringWidth: radius * 0.4,
                        discovered,
                        scanned: false,
                        surfaceVisited: false,
                        samplesCollected: 0,
                        dataCollected: 0,
                        // 扫描相关信息
                        canScan: true,
                        scanProgress: 0,
                        // 轨道信息
                        orbitAngle: angle,
                        orbitDistance: distanceFromCenter,
                        orbitSpeed: systemSpin,
                        // 重力场
                        gravityRadius: radius * 3
                    });

                    placed = true;
                }
            }

            if (!placed) {
                console.warn(`无法放置行星 ${i + 1}`);
            }
        }

        // 生成小行星带（围绕母星）
        this.asteroids = generateAsteroidBelt(
            this.random,
            this.center.x,
            this.center.y,
            400,
            600,
            CONFIG.PHYSICS.ASTEROID_COUNT
        );

        // 为每个行星生成小行星卫星
        for (const planet of this.planets) {
            if (this.random.chance(0.4)) { // 40%的行星有小行星卫星
                const satelliteCount = this.random.int(2, 5);
                const satelliteBelt = generateAsteroidBelt(
                    this.random,
                    planet.x,
                    planet.y,
                    planet.radius + 30,
                    planet.radius + 80,
                    satelliteCount
                );
                for (const a of satelliteBelt) a.host = planet; // 卫星随行星公转
                this.asteroids.push(...satelliteBelt);
            }
        }
    }

    // 更新行星轨道
    update(deltaTime) {
        for (const planet of this.planets) {
            if (Math.abs(planet.orbitSpeed) > 0.001) {
                planet.orbitAngle += planet.orbitSpeed * deltaTime;
                planet.x = this.center.x + Math.cos(planet.orbitAngle) * planet.orbitDistance;
                planet.y = this.center.y + Math.sin(planet.orbitAngle) * planet.orbitDistance;
            }
        }

        // 更新小行星
        // 绕各自的轨道中心（母星或宿主行星）按轨道半径公转
        for (const asteroid of this.asteroids) {
            const cx = asteroid.host ? asteroid.host.x : asteroid.cx;
            const cy = asteroid.host ? asteroid.host.y : asteroid.cy;
            asteroid.angle += (asteroid.speed / asteroid.distance) * deltaTime;
            asteroid.x = cx + Math.cos(asteroid.angle) * asteroid.distance;
            asteroid.y = cy + Math.sin(asteroid.angle) * asteroid.distance;
            asteroid.rotation += asteroid.rotationSpeed * deltaTime;
        }
    }

    // 获取最近的行星
    getNearestPlanet(x, y, maxDistance = CONFIG.PHYSICS.PLANET_SCAN_DISTANCE) {
        let nearest = null;
        let nearestDist = Infinity;

        for (const planet of this.planets) {
            const dx = planet.x - x;
            const dy = planet.y - y;
            const distance = Math.sqrt(dx * dx + dy * dy) - planet.radius;

            if (distance < maxDistance && distance < nearestDist) {
                nearestDist = distance;
                nearest = planet;
            }
        }

        return nearest;
    }

    // 获取空间站
    getHomeStation() {
        return this.homeStation;
    }

    // 检查是否在空间站范围内（可返航）
    isAtHomeStation(x, y, maxDistance = CONFIG.GAMEPLAY.RETURN_DISTANCE) {
        const dx = x - this.homeStation.x;
        const dy = y - this.homeStation.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        return distance <= maxDistance;
    }

    // 获取重力影响
    getGravityAt(x, y) {
        let totalGravity = { x: 0, y: 0 };

        // 行星重力
        for (const planet of this.planets) {
            const dx = planet.x - x;
            const dy = planet.y - y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < planet.gravityRadius && distance > planet.radius) {
                const strength = CONFIG.PHYSICS.PLANET_GRAVITY_STRENGTH *
                    (1 - (distance - planet.radius) / (planet.gravityRadius - planet.radius));

                const gravityX = (dx / distance) * strength;
                const gravityY = (dy / distance) * strength;

                totalGravity.x += gravityX;
                totalGravity.y += gravityY;
            }
        }

        // 空间站微弱重力
        const dx = this.homeStation.x - x;
        const dy = this.homeStation.y - y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 200 && distance > this.homeStation.radius) {
            const strength = 50 * (1 - distance / 200);
            totalGravity.x += (dx / distance) * strength;
            totalGravity.y += (dy / distance) * strength;
        }

        return totalGravity;
    }

    // 检查小行星碰撞
    checkAsteroidCollision(x, y, radius) {
        for (const asteroid of this.asteroids) {
            const dx = asteroid.x - x;
            const dy = asteroid.y - y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < asteroid.radius + radius) {
                return {
                    collided: true,
                    asteroid,
                    damage: CONFIG.PHYSICS.ASTEROID_DAMAGE
                };
            }
        }

        return { collided: false };
    }

    // 获取已发现的行星数量
    getDiscoveredPlanetCount() {
        return this.planets.filter(p => p.discovered).length;
    }

    // 获取已扫描的行星数量
    getScannedPlanetCount() {
        return this.planets.filter(p => p.scanned).length;
    }

    // 获取所有行星
    getAllPlanets() {
        return this.planets;
    }

    // 获取所有小行星
    getAllAsteroids() {
        return this.asteroids;
    }

    // 获取所有星星
    getAllStars() {
        return this.stars;
    }

    // 获取所有星云
    getAllNebulas() {
        return this.nebulas;
    }

    // 重置世界（保持种子）
    reset() {
        this.planets = [];
        this.stars = [];
        this.nebulas = [];
        this.asteroids = [];
        this.homeStation = null;

        this.generateGalaxy();
    }
}