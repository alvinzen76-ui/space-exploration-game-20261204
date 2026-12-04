// Mulberry32 伪随机数生成器（固定种子保证可重现）
export class Mulberry32 {
    constructor(seed) {
        this.seed = seed;
    }

    next() {
        this.seed += 0x6D2B79F5;
        let t = this.seed;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    // 生成范围 [min, max) 的随机数
    range(min, max) {
        return min + this.next() * (max - min);
    }

    // 生成范围 [min, max] 的整数
    int(min, max) {
        return Math.floor(min + this.next() * (max - min + 1));
    }

    // 随机选择数组元素
    choice(array) {
        return array[Math.floor(this.next() * array.length)];
    }

    // 生成随机位置在给定边界内
    position(minX, minY, maxX, maxY) {
        return {
            x: this.range(minX, maxX),
            y: this.range(minY, maxY)
        };
    }

    // 生成随机速度向量
    velocity(minSpeed, maxSpeed) {
        const speed = this.range(minSpeed, maxSpeed);
        const angle = this.next() * Math.PI * 2;
        return {
            x: Math.cos(angle) * speed,
            y: Math.sin(angle) * speed
        };
    }

    // 生成随机颜色（基于配置中的颜色数组）
    color(colors) {
        return this.choice(colors);
    }

    // 随机布尔值，给定概率
    chance(probability = 0.5) {
        return this.next() < probability;
    }

    // 生成高斯分布随机数（Box-Muller变换）
    gaussian(mean = 0, stdDev = 1) {
        let u = 0, v = 0;
        while (u === 0) u = this.next();
        while (v === 0) v = this.next();

        const z0 = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
        return mean + z0 * stdDev;
    }

    // 重置为特定种子
    reset(newSeed) {
        this.seed = newSeed;
    }

    // 获取当前种子状态
    getState() {
        return this.seed;
    }
}

// 全局随机实例（使用URL参数中的种子或默认种子）
export function createRandom(seed = 1) {
    // 从URL参数获取种子
    const urlParams = new URLSearchParams(window.location.search);
    const urlSeed = parseInt(urlParams.get('seed') ?? '', 10);
    const finalSeed = Number.isFinite(urlSeed) ? urlSeed : seed;

    return new Mulberry32(finalSeed);
}

// 辅助函数：生成星云位置
export function generateNebulaPositions(random, count, width, height) {
    const nebulas = [];
    for (let i = 0; i < count; i++) {
        nebulas.push({
            x: random.range(-width * 0.2, width * 1.2),
            y: random.range(-height * 0.2, height * 1.2),
            radius: random.range(100, 400),
            colorIndex: random.int(0, 2),
            density: random.range(0.3, 0.7)
        });
    }
    return nebulas;
}

// 辅助函数：生成星星位置
export function generateStars(random, count, width, height) {
    const stars = [];
    for (let i = 0; i < count; i++) {
        stars.push({
            x: random.range(0, width),
            y: random.range(0, height),
            radius: random.range(0.5, 2.5),
            brightness: random.range(0.5, 1.0),
            twinkleSpeed: random.range(0.5, 3.0),
            twinklePhase: random.next() * Math.PI * 2
        });
    }
    return stars;
}

// 辅助函数：生成小行星带
export function generateAsteroidBelt(random, centerX, centerY, minRadius, maxRadius, count) {
    const asteroids = [];
    for (let i = 0; i < count; i++) {
        const angle = random.next() * Math.PI * 2;
        const distance = random.range(minRadius, maxRadius);
        const speed = random.range(50, 150);

        asteroids.push({
            x: centerX + Math.cos(angle) * distance,
            y: centerY + Math.sin(angle) * distance,
            cx: centerX,
            cy: centerY,
            distance,
            radius: random.range(10, 25),
            angle: angle,
            speed: speed,
            rotation: random.next() * Math.PI * 2,
            rotationSpeed: random.range(-0.5, 0.5)
        });
    }
    return asteroids;
}