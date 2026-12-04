// 物理系统：推力、惯性漂移、碰撞、轨迹残影
import { CONFIG } from './config.js';

export class PhysicsSystem {
    constructor() {
        this.reset();
    }

    reset() {
        // 飞船状态
        this.ship = {
            x: CONFIG.WIDTH / 2,
            y: CONFIG.HEIGHT / 2,
            rotation: 0,
            velocityX: 0,
            velocityY: 0,
            thrusting: false,
            thrustPower: 0,
            // 轨迹残影
            trail: [],
            maxTrailLength: CONFIG.PHYSICS.SHIP_TRAIL_LENGTH,
            trailFade: CONFIG.PHYSICS.SHIP_TRAIL_FADE,
            // 物理属性
            mass: 1.0,
            turnRate: CONFIG.PHYSICS.SHIP_TURN_SPEED,
            maxThrust: CONFIG.PHYSICS.SHIP_MAX_THRUST,
            thrustAccel: CONFIG.PHYSICS.SHIP_THRUST_ACCEL,
            friction: CONFIG.PHYSICS.SHIP_FRICTION,
            maxSpeed: CONFIG.PHYSICS.SHIP_MAX_SPEED
        };
    }

    // 更新物理
    update(deltaTime, thrustInput, turnInput, gravity = { x: 0, y: 0 }) {
        // 旋转
        if (turnInput !== 0) {
            this.ship.rotation += turnInput * this.ship.turnRate * deltaTime;
            this.ship.rotation = this.ship.rotation % (Math.PI * 2);
        }

        // 推力
        this.ship.thrusting = thrustInput > 0.01;
        if (this.ship.thrusting) {
            this.ship.thrustPower = Math.min(1.0, this.ship.thrustPower + deltaTime * 3);

            // 计算推力向量
            const thrustX = Math.cos(this.ship.rotation) * this.ship.thrustAccel * thrustInput;
            const thrustY = Math.sin(this.ship.rotation) * this.ship.thrustAccel * thrustInput;

            // 应用推力
            this.ship.velocityX += thrustX * deltaTime;
            this.ship.velocityY += thrustY * deltaTime;
        } else {
            this.ship.thrustPower = Math.max(0, this.ship.thrustPower - deltaTime * 2);
        }

        // 应用重力
        this.ship.velocityX += gravity.x * deltaTime;
        this.ship.velocityY += gravity.y * deltaTime;

        // 应用摩擦（太空中的微弱阻力）
        this.ship.velocityX *= this.ship.friction;
        this.ship.velocityY *= this.ship.friction;

        // 限制最大速度
        const currentSpeed = Math.sqrt(
            this.ship.velocityX * this.ship.velocityX +
            this.ship.velocityY * this.ship.velocityY
        );

        if (currentSpeed > this.ship.maxSpeed) {
            const scale = this.ship.maxSpeed / currentSpeed;
            this.ship.velocityX *= scale;
            this.ship.velocityY *= scale;
        }

        // 更新位置
        this.ship.x += this.ship.velocityX * deltaTime;
        this.ship.y += this.ship.velocityY * deltaTime;

        // 边界回绕（太空无边界）
        if (this.ship.x < -100) this.ship.x = CONFIG.WIDTH + 100;
        if (this.ship.x > CONFIG.WIDTH + 100) this.ship.x = -100;
        if (this.ship.y < -100) this.ship.y = CONFIG.HEIGHT + 100;
        if (this.ship.y > CONFIG.HEIGHT + 100) this.ship.y = -100;

        // 更新轨迹残影
        this.updateTrail(deltaTime);
    }

    // 更新轨迹残影
    updateTrail(deltaTime) {
        // 添加新的轨迹点
        this.ship.trail.unshift({
            x: this.ship.x,
            y: this.ship.y,
            rotation: this.ship.rotation,
            thrusting: this.ship.thrusting,
            thrustPower: this.ship.thrustPower,
            alpha: 1.0
        });

        // 限制轨迹长度并衰减透明度
        for (let i = 0; i < this.ship.trail.length; i++) {
            const point = this.ship.trail[i];
            point.alpha *= this.ship.trailFade;

            // 如果透明度太低，移除该点
            if (point.alpha < 0.05) {
                this.ship.trail.splice(i, 1);
                i--;
            }
        }

        // 限制最大长度
        if (this.ship.trail.length > this.ship.maxTrailLength) {
            this.ship.trail = this.ship.trail.slice(0, this.ship.maxTrailLength);
        }
    }

    // 获取飞船状态
    getShipState() {
        return {
            x: this.ship.x,
            y: this.ship.y,
            rotation: this.ship.rotation,
            velocityX: this.ship.velocityX,
            velocityY: this.ship.velocityY,
            speed: Math.sqrt(this.ship.velocityX * this.ship.velocityX +
                           this.ship.velocityY * this.ship.velocityY),
            thrusting: this.ship.thrusting,
            thrustPower: this.ship.thrustPower,
            trail: [...this.ship.trail]
        };
    }

    // 设置飞船位置（用于截图模式）
    setShipPosition(x, y, rotation = 0) {
        this.ship.x = x;
        this.ship.y = y;
        this.ship.rotation = rotation;
        this.ship.velocityX = 0;
        this.ship.velocityY = 0;
        this.ship.trail = [];
    }

    // 设置飞船速度（用于截图模式）
    setShipVelocity(vx, vy) {
        this.ship.velocityX = vx;
        this.ship.velocityY = vy;
    }

    // 应用冲量（用于碰撞等）
    applyImpulse(impulseX, impulseY) {
        this.ship.velocityX += impulseX / this.ship.mass;
        this.ship.velocityY += impulseY / this.ship.mass;
    }

    // 获取速度向量角度（弧度）
    getVelocityAngle() {
        if (Math.abs(this.ship.velocityX) < 0.001 && Math.abs(this.ship.velocityY) < 0.001) {
            return this.ship.rotation;
        }
        return Math.atan2(this.ship.velocityY, this.ship.velocityX);
    }

    // 获取速度大小
    getSpeed() {
        return Math.sqrt(
            this.ship.velocityX * this.ship.velocityX +
            this.ship.velocityY * this.ship.velocityY
        );
    }

    // 计算到目标的距离
    distanceTo(targetX, targetY) {
        const dx = targetX - this.ship.x;
        const dy = targetY - this.ship.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    // 计算到目标的方向（角度）
    angleTo(targetX, targetY) {
        const dx = targetX - this.ship.x;
        const dy = targetY - this.ship.y;
        return Math.atan2(dy, dx);
    }

    // 计算转向目标所需的角度差（-π 到 π）
    getTurnAngleTo(targetAngle) {
        let angleDiff = targetAngle - this.ship.rotation;

        // 规范化到 [-π, π]
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        return angleDiff;
    }

    // 获取推力消耗（基于推力功率）
    getThrustFuelConsumption() {
        if (!this.ship.thrusting) return 0;
        return this.ship.thrustPower * CONFIG.RESOURCES.FUEL_CONSUMPTION_THRUST;
    }

    // 检查边界碰撞（用于截图模式）
    checkBoundaryCollision() {
        const margin = 50;
        let collision = false;
        let bounceX = 1, bounceY = 1;

        if (this.ship.x < margin) {
            collision = true;
            this.ship.x = margin;
            bounceX = -0.5;
        } else if (this.ship.x > CONFIG.WIDTH - margin) {
            collision = true;
            this.ship.x = CONFIG.WIDTH - margin;
            bounceX = -0.5;
        }

        if (this.ship.y < margin) {
            collision = true;
            this.ship.y = margin;
            bounceY = -0.5;
        } else if (this.ship.y > CONFIG.HEIGHT - margin) {
            collision = true;
            this.ship.y = CONFIG.HEIGHT - margin;
            bounceY = -0.5;
        }

        if (collision) {
            this.ship.velocityX *= bounceX;
            this.ship.velocityY *= bounceY;
        }

        return collision;
    }
}