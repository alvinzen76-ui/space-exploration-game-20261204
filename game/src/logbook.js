// 发现日志系统：数据存储与条目管理
import { CONFIG } from './config.js';

export class Logbook {
    constructor() {
        this.entries = [];
        this.maxEntries = 20;
        this.nextClue = null;
        this.totalDiscoveries = 0;
        this.totalSamples = 0;
        this.totalData = 0;
        this.missionStartTime = null;
        this.missionEndTime = null;
    }

    // 添加发现条目
    addDiscovery(planetName, discoveryText, samples = 0, data = 0, nextClue = null) {
        const timestamp = Date.now();
        const timeString = this.formatTime(timestamp);

        const entry = {
            id: this.entries.length + 1,
            timestamp,
            timeString,
            planetName,
            discoveryText,
            samples,
            data,
            new: true
        };

        this.entries.unshift(entry); // 新的在最上面
        this.totalDiscoveries++;
        this.totalSamples += samples;
        this.totalData += data;

        // 存储下一线索
        if (nextClue) {
            this.nextClue = nextClue;
        }

        // 限制条目数量
        if (this.entries.length > this.maxEntries) {
            this.entries = this.entries.slice(0, this.maxEntries);
        }

        // 标记旧条目为非新
        setTimeout(() => {
            if (entry.new) {
                entry.new = false;
            }
        }, 3000);

        return entry;
    }

    // 添加地表发现：计入样本总数，但不计入行星发现数（任务进度只数行星）
    addSurfaceFinding(planetName, findingText, samples = 0) {
        const timestamp = Date.now();
        const entry = {
            id: this.entries.length + 1,
            timestamp,
            timeString: this.formatTime(timestamp),
            planetName: `${planetName} · 地表`,
            discoveryText: findingText,
            samples,
            data: 0,
            surface: true,
            new: true
        };

        this.entries.unshift(entry);
        this.totalSamples += samples;

        if (this.entries.length > this.maxEntries) {
            this.entries = this.entries.slice(0, this.maxEntries);
        }

        setTimeout(() => {
            entry.new = false;
        }, 3000);

        return entry;
    }

    // 添加系统消息（非发现）
    addSystemMessage(message, isWarning = false) {
        const timestamp = Date.now();
        const timeString = this.formatTime(timestamp);

        const entry = {
            id: this.entries.length + 1,
            timestamp,
            timeString,
            planetName: '系统',
            discoveryText: message,
            samples: 0,
            data: 0,
            system: true,
            warning: isWarning,
            new: true
        };

        this.entries.unshift(entry);

        if (this.entries.length > this.maxEntries) {
            this.entries = this.entries.slice(0, this.maxEntries);
        }

        setTimeout(() => {
            if (entry.new) {
                entry.new = false;
            }
        }, 3000);

        return entry;
    }

    // 格式化时间
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const seconds = date.getSeconds().toString().padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    }

    // 获取所有条目
    getAllEntries() {
        return this.entries;
    }

    // 获取最近的N个条目
    getRecentEntries(count = 5) {
        return this.entries.slice(0, count);
    }

    // 获取未读条目数量
    getUnreadCount() {
        return this.entries.filter(entry => entry.new).length;
    }

    // 标记所有为已读
    markAllAsRead() {
        this.entries.forEach(entry => {
            entry.new = false;
        });
    }

    // 获取统计数据
    getStats() {
        return {
            totalDiscoveries: this.totalDiscoveries,
            totalSamples: this.totalSamples,
            totalData: this.totalData,
            missionTime: this.getMissionTime()
        };
    }

    // 开始任务计时
    startMissionTimer() {
        this.missionStartTime = Date.now();
        this.missionEndTime = null;
        this.addSystemMessage('任务开始：星尘远航探索任务启动');
    }

    // 结束任务计时
    endMissionTimer() {
        this.missionEndTime = Date.now();
        const missionTime = this.getMissionTime();
        this.addSystemMessage(`任务完成：总耗时 ${missionTime}`);
    }

    // 获取任务时间
    getMissionTime() {
        if (!this.missionStartTime) return '00:00';

        const endTime = this.missionEndTime || Date.now();
        const totalSeconds = Math.floor((endTime - this.missionStartTime) / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    // 获取下一线索
    getNextClue() {
        return this.nextClue;
    }

    // 清空日志
    clear() {
        this.entries = [];
        this.totalDiscoveries = 0;
        this.totalSamples = 0;
        this.totalData = 0;
        this.nextClue = null;
        this.missionStartTime = null;
        this.missionEndTime = null;
    }

    // 为截图模式设置预设日志
    setupForShot(shotType) {
        this.clear();

        if (shotType === 'cover') {
            // cover 场景：已有2条发现
            this.startMissionTimer();
            this.missionStartTime = Date.now() - 120000; // 2分钟前开始

            this.addDiscovery(
                '冰原星球 Ice Planet',
                '检测到有机化合物痕迹，可能有地下微生物',
                4,
                8,
                '冰层反射率分析揭示了邻近气态巨行星'
            );

            this.addDiscovery(
                '晶漠星球 Crystal Desert',
                '表面覆盖硅基晶体结构，形成独特地质构造',
                6,
                12,
                '晶体光谱指向富含矿物的邻近区域'
            );

            // 添加系统消息
            this.addSystemMessage('扫描气态巨行星：大气成分分析中...');

        } else if (shotType === 'chart') {
            // chart 场景：已有3条发现
            this.startMissionTimer();
            this.missionStartTime = Date.now() - 180000; // 3分钟前开始

            this.addDiscovery(
                '熔岩星球 Lava Planet',
                '检测到极端地热活动，表面温度超过800°C',
                5,
                10,
                '火山活动揭示了地下岩浆通道网络'
            );

            this.addDiscovery(
                '绿雾星球 Green Mist',
                '大气富含甲烷和有机气溶胶，形成浓密绿雾',
                3,
                7,
                '雾层分析表明存在液氨湖泊可能性'
            );

            this.addDiscovery(
                '深蓝海洋星球 Deep Ocean',
                '全球性海洋覆盖，平均深度超过10公里',
                7,
                15,
                '海底地形扫描完成，绘制出航线图'
            );

            this.addSystemMessage('星系全图已更新，显示所有已发现行星');

        } else if (shotType === 'surface') {
            // surface 场景：刚弹出新发现
            this.startMissionTimer();
            this.missionStartTime = Date.now() - 150000; // 2.5分钟前开始

            this.addDiscovery(
                '冰原星球 Ice Planet',
                '检测到有机化合物痕迹，可能有地下微生物',
                4,
                8
            );

            this.addDiscovery(
                '晶漠星球 Crystal Desert',
                '表面覆盖硅基晶体结构，形成独特地质构造',
                6,
                12
            );

            // 最新发现（熔岩行星）
            const newDiscovery = this.addDiscovery(
                '熔岩星球 Lava Planet',
                '发现稀有矿物：熔岩晶体，可用于高级能源系统',
                5,
                10
            );
            newDiscovery.new = true; // 标记为新

            this.addSystemMessage('准备进入地表探测模式...');

        } else if (shotType === 'drift') {
            // drift 场景：任务完成，显示结算
            this.startMissionTimer();
            this.missionStartTime = Date.now() - 240000; // 4分钟前开始
            this.endMissionTimer();

            this.addDiscovery(
                '熔岩星球 Lava Planet',
                '检测到极端地热活动，表面温度超过800°C',
                5,
                10
            );

            this.addDiscovery(
                '冰原星球 Ice Planet',
                '检测到有机化合物痕迹，可能有地下微生物',
                4,
                8
            );

            this.addDiscovery(
                '气态巨行星 Gas Giant',
                '巨大氢氦大气层，压力随深度指数增长',
                0,
                15
            );

            this.addDiscovery(
                '晶漠星球 Crystal Desert',
                '表面覆盖硅基晶体结构，形成独特地质构造',
                6,
                12
            );

            this.addDiscovery(
                '绿雾星球 Green Mist',
                '大气富含甲烷和有机气溶胶，形成浓密绿雾',
                3,
                7
            );

            this.addSystemMessage('任务完成！正在返航...', true);
            this.addSystemMessage('评级计算中...');
        }
    }

    // 获取用于评级的统计
    getRatingStats() {
        const missionTime = this.getMissionTime();
        const [minutes, seconds] = missionTime.split(':').map(Number);
        const totalSeconds = minutes * 60 + seconds;

        const timeScore = Math.max(0, 100 - (totalSeconds / 3)); // 时间越短分越高
        const discoveryScore = (this.totalDiscoveries / CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES) * 50;
        const sampleScore = Math.min(50, (this.totalSamples / 30) * 50);

        const totalScore = Math.min(100, timeScore + discoveryScore + sampleScore);

        // 确定评级
        let rating = 'F';
        const thresholds = CONFIG.GAMEPLAY.RATING_THRESHOLDS;

        if (totalScore >= thresholds.S) rating = 'S';
        else if (totalScore >= thresholds.A) rating = 'A';
        else if (totalScore >= thresholds.B) rating = 'B';
        else if (totalScore >= thresholds.C) rating = 'C';
        else if (totalScore >= thresholds.D) rating = 'D';

        return {
            score: Math.round(totalScore),
            rating,
            discoveries: this.totalDiscoveries,
            samples: this.totalSamples,
            data: this.totalData,
            time: missionTime,
            details: {
                timeScore: Math.round(timeScore),
                discoveryScore: Math.round(discoveryScore),
                sampleScore: Math.round(sampleScore)
            }
        };
    }

    // 导出日志数据（用于保存）
    exportData() {
        return {
            entries: this.entries,
            stats: this.getStats(),
            rating: this.getRatingStats(),
            timestamp: Date.now()
        };
    }

    // 导入日志数据
    importData(data) {
        if (data.entries) {
            this.entries = data.entries;
        }
        if (data.stats) {
            this.totalDiscoveries = data.stats.totalDiscoveries || 0;
            this.totalSamples = data.stats.totalSamples || 0;
            this.totalData = data.stats.totalData || 0;
        }
        if (data.timestamp) {
            this.missionStartTime = data.timestamp;
        }
    }

    // 检查任务是否完成（达到要求发现数）
    isMissionComplete() {
        return this.totalDiscoveries >= CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES;
    }

    // 获取任务进度
    getMissionProgress() {
        return {
            current: this.totalDiscoveries,
            required: CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES,
            percent: Math.min(100, (this.totalDiscoveries / CONFIG.GAMEPLAY.REQUIRED_DISCOVERIES) * 100)
        };
    }
}