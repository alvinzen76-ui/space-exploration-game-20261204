// 游戏配置常量：数值与配色
export const CONFIG = {
    // 画布
    WIDTH: 1280,
    HEIGHT: 720,
    SCALE: 1,

    // 颜色
    COLORS: {
        // 深空背景
        SPACE_BG: '#0a0a2a',
        SPACE_NEBULA_1: '#1a237e',
        SPACE_NEBULA_2: '#4a148c',
        SPACE_NEBULA_3: '#311b92',

        // 星星
        STAR_BRIGHT: '#ffffff',
        STAR_DIM: '#bbbbbb',
        STAR_TWINKLE: '#e3f2fd',

        // 行星
        PLANET_LAVA: '#ff6f00',
        PLANET_ICE: '#4fc3f7',
        PLANET_GAS: '#9c27b0',
        PLANET_CRYSTAL: '#ffd600',
        PLANET_GREEN: '#4caf50',
        PLANET_OCEAN: '#1565c0',
        PLANET_DESERT: '#ff9800',

        // 行星光环
        RING_COLOR: '#8e99f3',
        RING_INNER: '#5c6bc0',
        RING_OUTER: '#3949ab',

        // 飞船
        SHIP_BODY: '#ffffff',
        SHIP_ACCENT: '#4fc3f7',
        THRUST_HOT: '#ff6f00',
        THRUST_MEDIUM: '#ffd600',
        THRUST_COOL: '#4fc3f7',

        // HUD界面
        HUD_BG: 'rgba(13, 71, 161, 0.8)',
        HUD_BORDER: '#2962ff',
        HUD_TEXT: '#bbdefb',
        HUD_VALUE: '#ffffff',
        HUD_WARNING: '#ff6f00',
        HUD_CRITICAL: '#d32f2f',
        HUD_GOOD: '#4caf50',

        // 发现日志
        LOG_BG: 'rgba(26, 35, 126, 0.85)',
        LOG_BORDER: '#5c6bc0',
        LOG_TEXT: '#e8eaf6',
        LOG_TIMESTAMP: '#82b1ff',
        LOG_PLANET: '#c5cae9',
        LOG_NEW: '#ffd600',

        // 扫描圈
        SCAN_RING: '#00e5ff',
        SCAN_FILL: 'rgba(0, 229, 255, 0.2)',
        SCAN_COMPLETE: '#00c853',

        // 轨迹残影
        TRAIL_FADE: 'rgba(79, 195, 247, 0.3)',

        // 速度矢量
        VELOCITY_LINE: '#ffd600',
        VELOCITY_ARROW: '#ff6f00',

        // 航线
        ROUTE_DASHED: 'rgba(139, 195, 74, 0.6)',
        ROUTE_REVEALED: 'rgba(255, 215, 0, 0.7)',

        // 地表模式
        SURFACE_BG: 'rgba(0, 0, 0, 0.7)',
        SURFACE_ROVER: '#e0e0e0',
        SURFACE_SAMPLE: '#ffd600',

        // UI文本
        TEXT_TITLE: '#4fc3f7',
        TEXT_SUBTITLE: '#e1bee7',
        TEXT_BODY: '#bbdefb',
        TEXT_HIGHLIGHT: '#ffd600'
    },

    // 字体
    FONTS: {
        TITLE: 'bold 48px monospace',
        SUBTITLE: 'bold 32px monospace',
        HUD_LABEL: 'bold 20px monospace',
        HUD_VALUE: '24px monospace',
        LOG_ENTRY: '16px monospace',
        LOG_TIMESTAMP: '14px monospace',
        BUTTON: 'bold 18px monospace',
        INSTRUCTION: '18px monospace'
    },

    // 物理
    PHYSICS: {
        TIME_STEP: 1/60,
        SHIP_TURN_SPEED: 3.5,
        SHIP_MAX_THRUST: 800,
        SHIP_THRUST_ACCEL: 400,
        SHIP_FRICTION: 0.98,
        SHIP_MAX_SPEED: 1200,
        SHIP_TRAIL_LENGTH: 20,
        SHIP_TRAIL_FADE: 0.85,

        // 行星
        PLANET_MIN_RADIUS: 60,
        PLANET_MAX_RADIUS: 120,
        PLANET_SCAN_DISTANCE: 250,
        PLANET_GRAVITY_RANGE: 400,
        PLANET_GRAVITY_STRENGTH: 100,

        // 小行星
        ASTEROID_COUNT: 15,
        ASTEROID_MIN_RADIUS: 15,
        ASTEROID_MAX_RADIUS: 40,
        ASTEROID_SPEED: 100,
        ASTEROID_DAMAGE: 10
    },

    // 资源
    RESOURCES: {
        START_FUEL: 100,
        MAX_FUEL: 100,
        FUEL_CONSUMPTION_THRUST: 0.5,
        FUEL_CONSUMPTION_IDLE: 0.05,
        FUEL_REFILL_RATE: 10,

        START_HULL: 100,
        MAX_HULL: 100,
        HULL_REPAIR_RATE: 5,

        START_SAMPLES: 0,
        START_DATA: 0,

        // 每颗行星奖励
        PLANET_SAMPLES_MIN: 3,
        PLANET_SAMPLES_MAX: 8,
        PLANET_DATA_MIN: 5,
        PLANET_DATA_MAX: 15,

        // 燃料告警阈值
        FUEL_WARNING: 30,
        FUEL_CRITICAL: 10
    },

    // 游戏流程
    GAMEPLAY: {
        PLANET_COUNT: 7,
        REQUIRED_DISCOVERIES: 5,
        SCAN_TIME: 3.0,
        SURFACE_MODE_TIME: 4.0,
        GAME_TIME_LIMIT: 300, // 5分钟
        RETURN_DISTANCE: 200,

        // 评级
        RATING_THRESHOLDS: {
            S: 90,
            A: 75,
            B: 60,
            C: 40,
            D: 20
        }
    },

    // 音效
    AUDIO: {
        VOLUME: 0.3,
        THRUST_FREQ: 220,
        THRUST_GAIN: 0.1,
        SCAN_FREQ: 440,
        SCAN_GAIN: 0.2,
        DISCOVERY_FREQ: 880,
        DISCOVERY_GAIN: 0.3,
        COLLISION_FREQ: 110,
        COLLISION_GAIN: 0.4,
        FUEL_WARNING_FREQ: 330,
        FUEL_WARNING_GAIN: 0.15
    }
};

// 行星类型定义
export const PLANET_TYPES = [
    {
        id: 'lava',
        name: '熔岩星球 Lava Planet',
        color: CONFIG.COLORS.PLANET_LAVA,
        atmosphere: '#ff8a65',
        hasRings: false,
        surfaceFeature: '火山喷发',
        discoveryTexts: [
            '检测到极端地热活动，表面温度超过800°C',
            '发现稀有矿物：熔岩晶体，可用于高级能源系统',
            '大气成分：硫化物、二氧化碳，不适合生命',
            '火山活动揭示了地下岩浆通道网络'
        ]
    },
    {
        id: 'ice',
        name: '冰原星球 Ice Planet',
        color: CONFIG.COLORS.PLANET_ICE,
        atmosphere: '#b3e5fc',
        hasRings: true,
        surfaceFeature: '冰层裂缝',
        discoveryTexts: [
            '表面被数公里厚的冰层覆盖，冰下可能存在液态海洋',
            '检测到有机化合物痕迹，可能有地下微生物',
            '极地风速超过200km/h，形成独特的冰晶风暴',
            '冰层反射率极高，影响局部气候平衡'
        ]
    },
    {
        id: 'gas',
        name: '气态巨行星 Gas Giant',
        color: CONFIG.COLORS.PLANET_GAS,
        atmosphere: '#e1bee7',
        hasRings: true,
        surfaceFeature: '风暴气旋',
        discoveryTexts: [
            '巨大氢氦大气层，压力随深度指数增长',
            '发现周期性巨型风暴，直径超过地球',
            '大气中检测到稀有气体氙和氪的异常浓度',
            '强磁场影响周边行星际空间'
        ]
    },
    {
        id: 'crystal',
        name: '晶漠星球 Crystal Desert',
        color: CONFIG.COLORS.PLANET_CRYSTAL,
        atmosphere: '#fff59d',
        hasRings: false,
        surfaceFeature: '水晶森林',
        discoveryTexts: [
            '表面覆盖硅基晶体结构，形成独特地质构造',
            '晶体反射特定光谱，可能用于光学计算',
            '检测到微弱电磁脉冲，晶体可能具有压电效应',
            '风蚀形成晶体沙丘，高度超过百米'
        ]
    },
    {
        id: 'green',
        name: '绿雾星球 Green Mist',
        color: CONFIG.COLORS.PLANET_GREEN,
        atmosphere: '#a5d6a7',
        hasRings: false,
        surfaceFeature: '孢子云',
        discoveryTexts: [
            '大气富含甲烷和有机气溶胶，形成浓密绿雾',
            '检测到复杂有机分子，可能预示原始生命',
            '雾层厚度变化与行星自转周期相关',
            '地表可能存在液氨湖泊'
        ]
    },
    {
        id: 'ocean',
        name: '深蓝海洋星球 Deep Ocean',
        color: CONFIG.COLORS.PLANET_OCEAN,
        atmosphere: '#90caf9',
        hasRings: true,
        surfaceFeature: '深海热泉',
        discoveryTexts: [
            '全球性海洋覆盖，平均深度超过10公里',
            '检测到海底火山活动和热液喷口',
            '海洋盐度分布异常，可能存在洋流系统',
            '压力传感器读数表明可能存在深海峡谷'
        ]
    },
    {
        id: 'desert',
        name: '沙漠星球 Desert Planet',
        color: CONFIG.COLORS.PLANET_DESERT,
        atmosphere: '#ffcc80',
        hasRings: false,
        surfaceFeature: '沙尘暴',
        discoveryTexts: [
            '极度干旱环境，大气湿度低于0.1%',
            '沙丘移动规律显示行星风向模式',
            '发现远古河床痕迹，表明曾有液态水',
            '日间温差超过100°C，形成热应力裂缝'
        ]
    }
];