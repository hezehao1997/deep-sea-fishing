const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let score = 0;
const scoreElement = document.getElementById('score');

// 调整Canvas大小
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// 鼠标/鱼钩状态
const hook = {
    x: canvas.width / 2,
    y: 100,
    radius: 10,
    hasBait: false,
    caughtFish: null // 当前钩住的鱼
};

// 鼠标移动事件 - 更新鱼钩位置
window.addEventListener('mousemove', (e) => {
    hook.x = e.clientX;
    hook.y = e.clientY;
});

// 点击事件 - 挂鱼饵
window.addEventListener('mousedown', () => {
    if (!hook.hasBait && !hook.caughtFish) {
        hook.hasBait = true;
    }
});

// 鱼类数组
const fishes = [];
const fishTypes = [
    { emoji: '🐠', baseSize: 25 },  // 热带鱼 (偏小)
    { emoji: '🐟', baseSize: 45 },  // 普通鱼 (中等)
    { emoji: '🐡', baseSize: 75 },  // 河豚 (偏大)
    { emoji: '🦈', baseSize: 180 }  // 鲨鱼 (巨无霸)
];

class Fish {
    constructor() {
        this.reset();
    }

    reset() {
        // 随机在水下生成
        const waterLevel = canvas.height * 0.3;
        this.y = waterLevel + Math.random() * (canvas.height - waterLevel - 50);
        
        const type = fishTypes[Math.floor(Math.random() * fishTypes.length)];
        this.emoji = type.emoji;
        // 在基础大小上增加 80% ~ 120% 的随机浮动比例
        this.size = type.baseSize * (0.8 + Math.random() * 0.4);
        
        // 基于大小计算速度（鱼越大，游动得越快。基准值除以20让数值处于合适范围）
        // 比如 type.baseSize 为 180 的鲨鱼，基准速度约 9。25的热带鱼，基准约 1.25。
        const baseSpeed = this.size / 30; 
        this.speed = (baseSpeed + Math.random() * baseSpeed * 0.5) * (Math.random() > 0.5 ? 1 : -1);
        
        // 从屏幕外进入
        if (this.speed > 0) {
            this.x = -200;
            this.direction = 1; // 向右
        } else {
            this.x = canvas.width + 200;
            this.direction = -1; // 向左
        }
        
        this.isCaught = false;
        // 动画摆动参数
        this.wobblePhase = Math.random() * Math.PI * 2;
        this.wobbleSpeed = 0.05 + Math.random() * 0.05;
        
        // 增加尾巴摆动频率
        this.tailSwingPhase = Math.random() * Math.PI * 2;
        this.tailSwingSpeed = this.speed > 0 ? this.speed * 0.15 : -this.speed * 0.15;
    }

    update(fishesList) {
        if (this.isCaught) {
            // 跟随鱼钩移动
            this.x = hook.x;
            this.y = hook.y + this.size / 2;
            
            // 检测是否被拉出水面
            if (this.y < canvas.height * 0.3) {
                score += 10;
                scoreElement.innerText = score;
                hook.caughtFish = null;
                hook.hasBait = false; // 消耗鱼饵
                this.reset(); // 重生
            }
        } else {
            // 正常游动
            this.x += this.speed;
            
            // 简单的游动上下摆动
            this.wobblePhase += this.wobbleSpeed;
            this.y += Math.sin(this.wobblePhase) * 0.5;

            // 更新尾巴摆动相位
            this.tailSwingPhase += this.tailSwingSpeed;

            // 避免重叠检测：检查和其他没有被钓住的鱼的距离
            if (fishesList) {
                for (let otherFish of fishesList) {
                    if (otherFish !== this && !otherFish.isCaught) {
                        const dx = this.x - otherFish.x;
                        const dy = this.y - otherFish.y;
                        const dist = Math.hypot(dx, dy);
                        const minSpacing = (this.size + otherFish.size) * 0.6; // 设定一个最小间距

                        // 如果挨得太近，稍微偏移行进方向 (基于质量的简单排斥)
                        if (dist < minSpacing && dist > 0) {
                            const overlap = minSpacing - dist;
                            // 排斥力按距离反比
                            const force = overlap / dist;
                            
                            // Y方向上给予轻微排斥，不改变原本游动的整体趋势
                            this.y += (dy > 0 ? 1 : -1) * force * 1.5;
                            // 为了不游出水面
                            const waterLevel = canvas.height * 0.3;
                            if (this.y < waterLevel + this.size/2) {
                                this.y = waterLevel + this.size/2;
                            }
                        }
                    }
                }
            }

            // 游出屏幕外重置
            if ((this.speed > 0 && this.x > canvas.width + 100) || 
                (this.speed < 0 && this.x < -100)) {
                this.reset();
            }

            // 碰撞检测 (鱼吃饵)
            if (hook.hasBait && !hook.caughtFish && this.y > canvas.height * 0.3) {
                const dist = Math.hypot(this.x - hook.x, this.y - hook.y);
                if (dist < this.size) {
                    this.isCaught = true;
                    hook.caughtFish = this;
                }
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // 1. 方向与旋转：
        // 默认情况下，大多数鱼 emoji 是【头朝左，尾巴朝右】(←)。
        
        // 如果向右游 (direction === 1，即速度 > 0)，我们需要鱼【头朝右，尾巴朝左】(→)。
        // 因此我们要水平翻转画布 (scaleX = -1)。
        let scaleX = this.direction === 1 ? -1 : 1;

        if (this.isCaught) {
            // 被钓住时，让鱼头朝上 (挣扎)。
            // 默认头朝左，转90度(PI/2)头就朝上了。
            ctx.rotate(Math.PI/2 + Math.sin(Date.now() / 100) * 0.3);
            
            // 钓住挣扎时为了视觉效果正常，不再沿游动方向翻转
            scaleX = 1; 
            // 保证不管本来向左还是向右游，钓上来时都不显得别扭
            if (hook.x > canvas.width/2) {
                scaleX = -1;
            }
            ctx.scale(scaleX, 1);
        } else {
            // 正常游动时：
            // A. 添加模拟上下游动时产生的倾斜角 (tilt)。
            // 注意：当鱼向右游且被翻转(scaleX=-1)时，渲染系统会导致旋转方向看起来相反，
            // 为了让鱼头始终顺着游动轨迹俯仰，我们需要在向右游时反转倾斜角的符号。
            const tilt = Math.cos(this.wobblePhase) * 0.15 * (this.direction === 1 ? -1 : 1);
            ctx.rotate(tilt);
            
            // B. 模拟尾巴摆动：使用水平压缩 (scale X) 来模拟身体的左右摇摆。
            // 基础 scaleX 为 1 或 -1，乘上摆动系数。
            const bodySwing = 1 - Math.abs(Math.sin(this.tailSwingPhase)) * 0.2;
            ctx.scale(scaleX * bodySwing, 1);
        }

        ctx.font = `${this.size}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.emoji, 0, 0);
        
        ctx.restore();
    }
}

// 初始化鱼
for (let i = 0; i < 15; i++) {
    fishes.push(new Fish());
}

// 游戏主循环
function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. 画背景 (天空和水)
    const waterLevel = canvas.height * 0.3;
    
    // 天空 (已经在CSS中设置了，这里可以加点云等，暂时留空)

    // 水体
    const gradient = ctx.createLinearGradient(0, waterLevel, 0, canvas.height);
    gradient.addColorStop(0, '#00b4d8'); // 浅水区
    gradient.addColorStop(1, '#03045e'); // 深水区
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, waterLevel, canvas.width, canvas.height - waterLevel);

    // 绘制水面波浪线
    ctx.beginPath();
    ctx.moveTo(0, waterLevel);
    for (let x = 0; x <= canvas.width; x += 20) {
        ctx.lineTo(x, waterLevel + Math.sin((x + Date.now()/10) / 30) * 5);
    }
    ctx.lineTo(canvas.width, canvas.height);
    ctx.lineTo(0, canvas.height);
    ctx.fillStyle = 'rgba(0, 119, 182, 0.5)';
    ctx.fill();

    // 绘制渔船和小人
    const boatX = canvas.width / 2;
    const boatY = waterLevel;
    
    ctx.save();
    // 船体
    ctx.fillStyle = '#8B4513';
    ctx.beginPath();
    ctx.moveTo(boatX - 80, boatY - 5);
    ctx.lineTo(boatX + 80, boatY - 5);
    ctx.lineTo(boatX + 50, boatY + 25);
    ctx.lineTo(boatX - 50, boatY + 25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c2e0b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 小人身体
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(boatX - 10, boatY - 5);  // 臀部
    ctx.lineTo(boatX - 10, boatY - 35); // 躯干
    // 腿
    ctx.moveTo(boatX - 10, boatY - 5);
    ctx.lineTo(boatX + 20, boatY - 5);  // 大腿平放
    ctx.lineTo(boatX + 20, boatY + 15); // 小腿下垂
    // 胳膊握鱼竿
    ctx.moveTo(boatX - 10, boatY - 25);
    ctx.lineTo(boatX + 15, boatY - 15);
    ctx.stroke();

    // 小人头部
    ctx.beginPath();
    ctx.arc(boatX - 10, boatY - 45, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FFC0CB';
    ctx.fill();
    ctx.stroke();

    // 鱼竿
    const rodBaseX = boatX - 25;
    const rodBaseY = boatY + 5;
    const rodTipX = boatX + 110;
    const rodTipY = boatY - 80;
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rodBaseX, rodBaseY);
    ctx.lineTo(rodTipX, rodTipY);
    ctx.stroke();
    ctx.restore();

    // 2. 更新和画鱼
    fishes.forEach(fish => {
        fish.update(fishes); // 将整个数组传入进行碰撞防重叠检测
        fish.draw();
    });

    // 3. 画鱼线和鱼钩
    ctx.beginPath();
    // 鱼线起点改为鱼竿尖端
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(hook.x, hook.y);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 鱼钩
    ctx.beginPath();
    ctx.arc(hook.x, hook.y, hook.radius, 0, Math.PI, false);
    ctx.lineTo(hook.x - hook.radius, hook.y - hook.radius*1.5);
    ctx.strokeStyle = '#aaa';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 画鱼饵
    if (hook.hasBait && !hook.caughtFish) {
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🪱', hook.x, hook.y + hook.radius);
    }

    requestAnimationFrame(animate);
}

animate();
