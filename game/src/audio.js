// WebAudio 现场合成音效：推力/扫描/发现/碰撞/静音开关
import { CONFIG } from './config.js';

export class AudioEngine {
    constructor() {
        this.enabled = true;
        this.audioContext = null;
        this.gainNode = null;
        this.thrustOsc = null;
        this.thrustGain = null;
        this.scanOsc = null;
        this.scanGain = null;

        this.init();
    }

    // 初始化音频系统
    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.gainNode = this.audioContext.createGain();
            this.gainNode.connect(this.audioContext.destination);
            this.gainNode.gain.value = CONFIG.AUDIO.VOLUME;

            console.log('Audio engine initialized');
        } catch (e) {
            console.warn('Web Audio API not supported:', e);
            this.enabled = false;
        }
    }

    // 切换静音
    toggleMute() {
        this.enabled = !this.enabled;
        if (this.gainNode) {
            this.gainNode.gain.value = this.enabled ? CONFIG.AUDIO.VOLUME : 0;
        }
        return this.enabled;
    }

    // 是否静音
    isMuted() {
        return !this.enabled;
    }

    // 推力音效
    playThrust(intensity) {
        if (!this.enabled || !this.audioContext) return;

        intensity = Math.max(0, Math.min(1, intensity));

        // 停止之前的推力音效
        this.stopThrust();

        // 创建新的振荡器
        this.thrustOsc = this.audioContext.createOscillator();
        this.thrustGain = this.audioContext.createGain();

        // 设置参数
        const baseFreq = CONFIG.AUDIO.THRUST_FREQ;
        const freq = baseFreq + intensity * 100; // 频率随强度增加
        this.thrustOsc.frequency.setValueAtTime(freq, this.audioContext.currentTime);

        // 增益随强度变化
        const gainValue = CONFIG.AUDIO.THRUST_GAIN * intensity;
        this.thrustGain.gain.setValueAtTime(gainValue, this.audioContext.currentTime);

        // 连接节点
        this.thrustOsc.connect(this.thrustGain);
        this.thrustGain.connect(this.gainNode);

        // 开始播放
        this.thrustOsc.start();
    }

    // 停止推力音效
    stopThrust() {
        if (this.thrustOsc) {
            try {
                this.thrustOsc.stop();
                this.thrustOsc.disconnect();
            } catch (e) {
                // 忽略停止错误
            }
            this.thrustOsc = null;
        }
        if (this.thrustGain) {
            this.thrustGain.disconnect();
            this.thrustGain = null;
        }
    }

    // 扫描音效
    playScan(progress, complete = false) {
        if (!this.enabled || !this.audioContext) return;

        // 停止之前的扫描音效
        this.stopScan();

        // 创建新的振荡器
        this.scanOsc = this.audioContext.createOscillator();
        this.scanGain = this.audioContext.createGain();

        // 设置参数
        const baseFreq = CONFIG.AUDIO.SCAN_FREQ;
        let freq;

        if (complete) {
            freq = baseFreq * 2; // 完成时音调升高
        } else {
            freq = baseFreq + progress * baseFreq; // 扫描进度影响频率
        }

        this.scanOsc.frequency.setValueAtTime(freq, this.audioContext.currentTime);

        // 增益设置
        const gainValue = complete ?
            CONFIG.AUDIO.SCAN_GAIN * 1.5 : // 完成时更响
            CONFIG.AUDIO.SCAN_GAIN * progress;

        this.scanGain.gain.setValueAtTime(gainValue, this.audioContext.currentTime);

        // 扫描音效是扫频的
        if (!complete) {
            this.scanOsc.frequency.exponentialRampToValueAtTime(
                baseFreq * 2,
                this.audioContext.currentTime + 0.5
            );
        }

        // 淡出效果
        this.scanGain.gain.exponentialRampToValueAtTime(
            0.001,
            this.audioContext.currentTime + (complete ? 0.3 : 0.5)
        );

        // 连接节点
        this.scanOsc.connect(this.scanGain);
        this.scanGain.connect(this.gainNode);

        // 开始播放
        this.scanOsc.start();

        // 设置自动停止
        setTimeout(() => {
            this.stopScan();
        }, (complete ? 300 : 500));
    }

    // 停止扫描音效
    stopScan() {
        if (this.scanOsc) {
            try {
                this.scanOsc.stop();
                this.scanOsc.disconnect();
            } catch (e) {
                // 忽略停止错误
            }
            this.scanOsc = null;
        }
        if (this.scanGain) {
            this.scanGain.disconnect();
            this.scanGain = null;
        }
    }

    // 发现音效
    playDiscovery() {
        if (!this.enabled || !this.audioContext) return;

        try {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            // 上升音调
            osc.frequency.setValueAtTime(CONFIG.AUDIO.DISCOVERY_FREQ / 2, this.audioContext.currentTime);
            osc.frequency.exponentialRampToValueAtTime(
                CONFIG.AUDIO.DISCOVERY_FREQ * 2,
                this.audioContext.currentTime + 0.3
            );

            // 增益包络
            gain.gain.setValueAtTime(0, this.audioContext.currentTime);
            gain.gain.linearRampToValueAtTime(CONFIG.AUDIO.DISCOVERY_GAIN, this.audioContext.currentTime + 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.5);

            // 连接
            osc.connect(gain);
            gain.connect(this.gainNode);

            // 播放
            osc.start();

            // 自动停止
            setTimeout(() => {
                try {
                    osc.stop();
                    osc.disconnect();
                    gain.disconnect();
                } catch (e) {
                    // 忽略停止错误
                }
            }, 500);
        } catch (e) {
            console.warn('Failed to play discovery sound:', e);
        }
    }

    // 碰撞音效
    playCollision(severity) {
        if (!this.enabled || !this.audioContext) return;

        severity = Math.max(0, Math.min(1, severity));

        try {
            const osc1 = this.audioContext.createOscillator();
            const osc2 = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            // 两个低频振荡器模拟碰撞
            osc1.type = 'sawtooth';
            osc1.frequency.setValueAtTime(CONFIG.AUDIO.COLLISION_FREQ * 0.8, this.audioContext.currentTime);
            osc1.frequency.exponentialRampToValueAtTime(
                CONFIG.AUDIO.COLLISION_FREQ * 0.2,
                this.audioContext.currentTime + 0.2
            );

            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(CONFIG.AUDIO.COLLISION_FREQ * 1.2, this.audioContext.currentTime);
            osc2.frequency.exponentialRampToValueAtTime(
                CONFIG.AUDIO.COLLISION_FREQ * 0.3,
                this.audioContext.currentTime + 0.2
            );

            // 增益随严重程度变化
            const gainValue = CONFIG.AUDIO.COLLISION_GAIN * severity;
            gain.gain.setValueAtTime(gainValue, this.audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.3);

            // 连接
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(this.gainNode);

            // 播放
            osc1.start();
            osc2.start();

            // 自动停止
            setTimeout(() => {
                try {
                    osc1.stop();
                    osc2.stop();
                    osc1.disconnect();
                    osc2.disconnect();
                    gain.disconnect();
                } catch (e) {
                    // 忽略停止错误
                }
            }, 300);
        } catch (e) {
            console.warn('Failed to play collision sound:', e);
        }
    }

    // 燃料告警音效
    playFuelWarning() {
        if (!this.enabled || !this.audioContext) return;

        try {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            // 急促的警告音
            osc.type = 'sine';
            osc.frequency.setValueAtTime(CONFIG.AUDIO.FUEL_WARNING_FREQ, this.audioContext.currentTime);

            // 脉冲式增益
            const now = this.audioContext.currentTime;
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(CONFIG.AUDIO.FUEL_WARNING_GAIN, now + 0.1);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

            // 连接
            osc.connect(gain);
            gain.connect(this.gainNode);

            // 播放
            osc.start();

            // 自动停止
            setTimeout(() => {
                try {
                    osc.stop();
                    osc.disconnect();
                    gain.disconnect();
                } catch (e) {
                    // 忽略停止错误
                }
            }, 150);
        } catch (e) {
            console.warn('Failed to play fuel warning sound:', e);
        }
    }

    // 恢复音频上下文（某些浏览器需要用户交互）
    resume() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
    }

    // 关闭音频系统
    shutdown() {
        this.stopThrust();
        this.stopScan();

        if (this.gainNode) {
            this.gainNode.disconnect();
        }

        if (this.audioContext) {
            this.audioContext.close();
        }

        this.enabled = false;
    }
}

// 全局音频实例
export const audioEngine = new AudioEngine();