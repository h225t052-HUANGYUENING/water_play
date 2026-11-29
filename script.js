
const canvas = document.getElementById("waterCanvas");
const ctx = canvas.getContext("2d");

const liquidCanvas = document.createElement("canvas");
const liquidCtx = liquidCanvas.getContext("2d", {
    willReadFrequently: true
});


// 液体渲染参数
const liquidScale = 0.5;

let blurAmount = 4;
let alphaThreshold = 100;
let shape = 0.6;

// 液体颜色
let waterColor = "#65bde5";
let waterRGB = [101, 189, 229];
let waterOpacity = 0.75;

// 物理参数
let particleCount = 320;

const particleRadius = 8;
const spacing = 10;
// 基础重力
const gravity = 850;

// 重力强度倍率
let gravityStrength = 1;

// 当前重力
let gravityX = 0;
let gravityY = gravity;

// 目标重力方向
let targetGravityX = 0;
let targetGravityY = gravity;
let cohesion = 0.008;
let damping = 0.995;
let viscosity = 0.04;

const interactionRadius = 20;
const pressureStrength = 0.65;


let particles = [];
// 投入液体中的物体
let objects = [];

const objectRadius = 22;
const objectMass = 3;
const buoyancyStrength = 1.4;
const waterDrag = 0.12;

let width;
let height;

// 设置画布大小
function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    liquidCanvas.width = Math.max(1,
        Math.ceil(width * liquidScale));

    liquidCanvas.height = Math.max(1,
        Math.ceil(height * liquidScale));
}

resize();
window.addEventListener("resize", resize);

// 生成水粒子
function createWater() {
    particles = [];

    const columns = Math.min(15,
        Math.max(1, Math.floor(width / spacing) - 2));

    for (let i = 0; i < particleCount; i++) {
        particles.push({
            x: width / 2
                + (i % columns - (columns - 1) / 2) * spacing,
            y: height * 0.2
                + Math.floor(i / columns) * spacing,
            vx: 0,
            vy: 0,
            oldX: 0,
            oldY: 0
        });
    }
}

createWater();

// 更新水的物理状态

function update(dt) {
    
    // 平滑改变重力方向
    // 根据重力强度调整实际重力

gravityX += (
    targetGravityX * gravityStrength - gravityX
) * 0.15;

gravityY += (
    targetGravityY * gravityStrength - gravityY
) * 0.15;
    

    // 1. 重力与惯性
    for (let p of particles) {
        p.oldX = p.x;
        p.oldY = p.y;

        p.vx += gravityX * dt;
        p.vy += gravityY * dt;

        p.x += p.vx * dt;
        p.y += p.vy * dt;
    }

    // 2. 粒子之间的压力与吸引力
    for (let iteration = 0; iteration < 4; iteration++) {

        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {

                const a = particles[i];
                const b = particles[j];

                const dx = b.x - a.x;
                const dy = b.y - a.y;

                const dist2 = dx * dx + dy * dy;

                if (dist2 === 0 ||
                    dist2 > interactionRadius * interactionRadius) {
                    continue;
                }

                const dist = Math.sqrt(dist2);

                const nx = dx / dist;
                const ny = dy / dist;

                // 粒子过于接近时产生压力
                if (dist < spacing) {

                    const overlap = spacing - dist;
                    const force = overlap * pressureStrength;

                    a.x -= nx * force * 0.5;
                    a.y -= ny * force * 0.5;

                    b.x += nx * force * 0.5;
                    b.y += ny * force * 0.5;

                } else {

                    // 较弱的表面吸引力
                    const q = 1 - dist / interactionRadius;
                    const force = (dist - spacing) * cohesion * q;

                    a.x += nx * force;
                    a.y += ny * force;

                    b.x -= nx * force;
                    b.y -= ny * force;
                }
            }
        }

        // 3. 屏幕边缘的碰撞
        for (let p of particles) {

            p.x = Math.max(
                particleRadius,
                Math.min(width - particleRadius, p.x)
            );

            p.y = Math.max(
                particleRadius,
                Math.min(height - particleRadius, p.y)
            );
        }
    }

    // 4. 更新粒子的速度
    for (let p of particles) {

        p.vx = (p.x - p.oldX) / dt * damping;
        p.vy = (p.y - p.oldY) / dt * damping;
    }

    // 5. 黏度与速度传递
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {

            const a = particles[i];
            const b = particles[j];

            const dx = b.x - a.x;
            const dy = b.y - a.y;

            const dist2 = dx * dx + dy * dy;

            if (dist2 >= interactionRadius * interactionRadius) {
                continue;
            }

            const dist = Math.sqrt(dist2);
            const q = 1 - dist / interactionRadius;

            const vx = (b.vx - a.vx) * viscosity * q;
            const vy = (b.vy - a.vy) * viscosity * q;

            a.vx += vx;
            a.vy += vy;

            b.vx -= vx;
            b.vy -= vy;
        }
    }

    // 6. 限制最大速度，避免物理模拟失控
    for (let p of particles) {

        const speed = Math.hypot(p.vx, p.vy);
        const maxSpeed = 1200;

        if (speed > maxSpeed) {
            p.vx *= maxSpeed / speed;
            p.vy *= maxSpeed / speed;
        }
    }
}


// 绘制水


function draw() {
    

    // 粒子模式
    if (shape < 0.08) {

        ctx.fillStyle = waterColor;
        ctx.beginPath();

        for (let p of particles) {
            const r = particleRadius * 0.5;

            ctx.moveTo(p.x + r, p.y);
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        }

        ctx.globalAlpha = waterOpacity;
        ctx.fill();
        ctx.globalAlpha = 1;

        return;
    }

    // 液体模式
    const lw = liquidCanvas.width;
    const lh = liquidCanvas.height;

    liquidCtx.clearRect(0, 0, lw, lh);

    liquidCtx.filter = `blur(${blurAmount}px)`;
    liquidCtx.fillStyle = waterColor;

    liquidCtx.beginPath();

    for (let p of particles) {

        const x = p.x * liquidScale;
        const y = p.y * liquidScale;

        const r = particleRadius * liquidScale
                  * (0.65 + shape * 1.4167);

        liquidCtx.moveTo(x + r, y);

        liquidCtx.arc(
            x, y, r, 0, Math.PI * 2
        );
    }

    liquidCtx.fill();
    liquidCtx.filter = "none";

    // 处理液体轮廓
    const imageData = liquidCtx.getImageData(
        0, 0, lw, lh
    );

    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {

        let alpha = data[i + 3];

        data[i] = waterRGB[0];
        data[i + 1] = waterRGB[1];
        data[i + 2] = waterRGB[2];

        data[i + 3] = Math.max(
            0,
            Math.min(
                255,
                (alpha - alphaThreshold) * 8
            )
        );
    }

    liquidCtx.putImageData(imageData, 0, 0);

    ctx.imageSmoothingEnabled = true;

    ctx.globalAlpha = waterOpacity;

    ctx.drawImage(
    liquidCanvas,
    0, 0,
    width, height
    );

    ctx.globalAlpha = 1;
}

// 鼠标与手指互动
let pointerDown = false;
let lastX = 0;
let lastY = 0;

// 当前抓住的物体
let draggedObject = null;

// 手指的目标位置
let dragX = 0;
let dragY = 0;

// 抛掷速度
let throwVX = 0;
let throwVY = 0;

// 上一次移动的时间
let lastPointerTime = 0;

// 抓取位置的偏移量
let dragOffsetX = 0;
let dragOffsetY = 0;

let activePointerId = null;


canvas.addEventListener("pointerdown", e => {

    if (activePointerId !== null) return;

    activePointerId = e.pointerId;

    pointerDown = true;

    lastX = e.clientX;
    lastY = e.clientY;

    lastPointerTime = performance.now();

    throwVX = 0;
    throwVY = 0;

    draggedObject = null;

    canvas.setPointerCapture(e.pointerId);

    // 从最后绘制的物体开始检测
    for (let i = objects.length - 1; i >= 0; i--) {

        const obj = objects[i];

        const distance = Math.hypot(
            obj.x - e.clientX,
            obj.y - e.clientY
        );

        // 检测是否触碰到物体
        if (distance < obj.radius + 8) {

            draggedObject = obj;

            dragOffsetX = obj.x - e.clientX;
            dragOffsetY = obj.y - e.clientY;

            dragX = obj.x;
            dragY = obj.y;

            obj.angularVelocity = 0;

            break;
        }
    }
});



canvas.addEventListener("pointermove", e => {

    if (!pointerDown ||
        e.pointerId !== activePointerId) return;

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;

    const now = performance.now();

    const elapsed = Math.max(
        (now - lastPointerTime) / 1000,
        0.008
    );

    // 计算手指移动速度
    throwVX = throwVX * 0.4
              + dx / elapsed * 0.6;

    throwVY = throwVY * 0.4
              + dy / elapsed * 0.6;

    // 如果抓住了物体
    if (draggedObject !== null) {

        dragX = e.clientX + dragOffsetX;
        dragY = e.clientY + dragOffsetY;

    }

    // 如果没有抓住物体，则拨动水
    else {

        for (let p of particles) {

            const distance = Math.hypot(
                p.x - e.clientX,
                p.y - e.clientY
            );

            if (distance < 80) {

                const force = 1 - distance / 80;

                p.vx += dx * force * 22;
                p.vy += dy * force * 22;

                const px = p.x - e.clientX;
                const py = p.y - e.clientY;

                if (distance > 0) {

                    p.vx += px / distance
                            * force * 35;

                    p.vy += py / distance
                            * force * 35;
                }
            }
        }
    }

    lastX = e.clientX;
    lastY = e.clientY;

    lastPointerTime = now;
});



function releasePointer(e) {

    if (e.pointerId !== activePointerId) return;

    pointerDown = false;
    activePointerId = null;

    if (draggedObject !== null) {

        // 如果手指已经停止移动，不产生抛掷
        const stopped =
            performance.now() - lastPointerTime > 100;

        if (stopped || e.type === "pointercancel") {

            draggedObject.vx = 0;
            draggedObject.vy = 0;

        } else {

            draggedObject.vx = throwVX * 0.7;
            draggedObject.vy = throwVY * 0.7;

            // 限制抛掷速度
            const speed = Math.hypot(
                draggedObject.vx,
                draggedObject.vy
            );

            const maxThrowSpeed = 1200;

            if (speed > maxThrowSpeed) {

                draggedObject.vx *=
                    maxThrowSpeed / speed;

                draggedObject.vy *=
                    maxThrowSpeed / speed;
            }
        }

        draggedObject = null;
    }
}

window.addEventListener(
    "pointerup",
    releasePointer
);

window.addEventListener(
    "pointercancel",
    releasePointer
);

canvas.addEventListener(
    "lostpointercapture",
    releasePointer
);


// 动画循环
let lastTime = performance.now();
let accumulator = 0;
const dt = 1 / 60;

function animate(now) {

    accumulator += Math.min(
        (now - lastTime) / 1000, 0.05
    );

    lastTime = now;

    while (accumulator >= dt) {

        update(dt);

        updateObjects(dt);

        accumulator -= dt;
    }

    // 清空上一帧的画面
    ctx.clearRect(0, 0, width, height);

    // 先绘制物体
    drawObjects();

    // 再绘制半透明的液体
    draw();

    requestAnimationFrame(animate);
}

requestAnimationFrame(animate);


function changeWaterAmount(newCount) {

    // 增加水量
    while (particles.length < newCount) {

        const x = width * 0.5
                  + (Math.random() - 0.5) * width * 0.5;

        const y = height * 0.15
                  + Math.random() * 50;

        particles.push({
            x: x,
            y: y,
            vx: 0,
            vy: 0,
            oldX: x,
            oldY: y
        });
    }

    // 减少水量
    if (particles.length > newCount) {
        particles.splice(newCount);
    }

    particleCount = newCount;
}

// 获取设置菜单中的元素
const settingsButton =
    document.getElementById("settingsButton");

const settingsPanel =
    document.getElementById("settingsPanel");

const closeSettings =
    document.getElementById("closeSettings");

const shapeSlider =
    document.getElementById("shapeSlider");

const viscositySlider =
    document.getElementById("viscositySlider");

const amountSlider =
    document.getElementById("amountSlider");

const colorPicker =
    document.getElementById("colorPicker");

const resetSettings =
    document.getElementById("resetSettings");


// 展开和关闭设置菜单

settingsButton.addEventListener("click", () => {
    settingsPanel.hidden = !settingsPanel.hidden;
});

closeSettings.addEventListener("click", () => {
    settingsPanel.hidden = true;
});


// 调整液体形态

function changeShape(value) {

    shape = value / 100;

    blurAmount = 1 + shape * 5;
    alphaThreshold = 160 - shape * 100;
}

shapeSlider.addEventListener("input", () => {
    changeShape(Number(shapeSlider.value));
});


// 调整液体黏度

function changeViscosity(value) {

    const v = value / 100;

    viscosity = v * 0.2;
    cohesion = 0.003 + v * 0.025;

    damping = Math.min(0.999, 1.005 - v * 0.05);
}

viscositySlider.addEventListener("input", () => {
    changeViscosity(Number(viscositySlider.value));
});


// 调整水量

amountSlider.addEventListener("input", () => {
    changeWaterAmount(Number(amountSlider.value));
});


// 调整颜色

function changeColor(color) {

    waterColor = color;

    waterRGB = [
        parseInt(color.slice(1, 3), 16),
        parseInt(color.slice(3, 5), 16),
        parseInt(color.slice(5, 7), 16)
    ];
}

colorPicker.addEventListener("input", () => {
    changeColor(colorPicker.value);
});


// 恢复初始设置


resetSettings.addEventListener("click", () => {

    // 恢复滑块位置
    shapeSlider.value = 60;
    viscositySlider.value = 20;
    amountSlider.value = 320;
    colorPicker.value = "#65bde5";

    gravitySlider.value = 100;
    opacitySlider.value = 25;

    // 恢复液体属性
    changeShape(60);
    changeViscosity(20);
    changeWaterAmount(320);
    changeColor("#65bde5");

    changeGravity(100);
    changeOpacity(25);

});



// 手机重力感应

const gravityButton =
    document.getElementById("gravityButton");

let sensorEnabled = false;
let sensorReceived = false;

// 读取手机姿态
function handleOrientation(event) {

    if (!sensorEnabled) return;

    // 操作输入框或按钮时，不控制重力方向

if (
    e.target.matches?.(
        "input, textarea, button, select"
    ) ||
    e.target.isContentEditable
) {
    return;
}

    if (event.beta === null ||
        event.gamma === null) return;

    sensorReceived = true;

    // 将角度转换成弧度
    const beta = event.beta * Math.PI / 180;
    const gamma = event.gamma * Math.PI / 180;

    // 计算屏幕平面内的重力方向
    const gx = Math.sin(gamma) * Math.cos(beta);
    const gy = Math.sin(beta);

    // 根据屏幕旋转方向进行修正
    const angle = (
        screen.orientation?.angle ??
        window.orientation ??
        0
    ) * Math.PI / 180;

    targetGravityX = gravity * (
        gx * Math.cos(angle)
        + gy * Math.sin(angle)
    );

    targetGravityY = gravity * (
        -gx * Math.sin(angle)
        + gy * Math.cos(angle)
    );
}

// 关闭重力感应
function disableSensor() {

    sensorEnabled = false;

    window.removeEventListener(
        "deviceorientation",
        handleOrientation
    );

    targetGravityX = 0;
    targetGravityY = gravity;

    gravityButton.textContent =
        "傾きセンサー OFF";

    gravityButton.classList.remove("active");
}

// 开启重力感应
async function enableSensor() {

    if (!window.isSecureContext) {

        alert("傾きセンサーを使用するにはHTTPS接続が必要です。");
        return;
    }

    if (typeof DeviceOrientationEvent === "undefined") {

        alert("この端末は傾きセンサーに対応していません。");
        return;
    }

    try {

        // iPhone 等设备的权限申请
        if (
            typeof DeviceOrientationEvent.requestPermission
            === "function"
        ) {

            const permission =
                await DeviceOrientationEvent.requestPermission();

            if (permission !== "granted") {

                alert("センサーへのアクセスが許可されていません。");
                return;
            }
        }

        sensorEnabled = true;
        sensorReceived = false;

        window.addEventListener(
            "deviceorientation",
            handleOrientation
        );

        gravityButton.textContent =
            "傾きセンサー ON";

        gravityButton.classList.add("active");

        // 检查是否真的收到了传感器数据
        setTimeout(() => {

            if (sensorEnabled && !sensorReceived) {

                disableSensor();

                alert("センサーのデータを取得できませんでした。");
            }

        }, 3000);

    } catch (error) {

        disableSensor();
        console.error(error);

        alert("センサーを有効にできませんでした。");
    }
}

// 点击按钮切换状态
gravityButton.addEventListener("click", () => {

    if (sensorEnabled) {

        disableSensor();

    } else {

        enableSensor();
    }
});

window.addEventListener("keydown", e => {

    if (sensorEnabled) return;

    switch (e.key) {

        case "ArrowLeft":
            targetGravityX = -gravity;
            targetGravityY = 0;
            break;

        case "ArrowRight":
            targetGravityX = gravity;
            targetGravityY = 0;
            break;

        case "ArrowUp":
            targetGravityX = 0;
            targetGravityY = -gravity;
            break;

        case "ArrowDown":
            targetGravityX = 0;
            targetGravityY = gravity;
            break;

        case " ":
            targetGravityX = 0;
            targetGravityY = 0;
            break;

        default:
            return;
    }

    e.preventDefault();
});


function createObject(content = "", type = "ball") {

    // 限制物体数量
    if (objects.length >= 40) return;

    objects.push({

        // 初始位置
        x: width * 0.5
           + (Math.random() - 0.5) * width * 0.5,

        y: height * 0.15,

        // 初始速度
        vx: 0,
        vy: 0,

        // 物理属性
        radius: objectRadius,
        mass: objectMass,

        // 旋转属性
        angle: (Math.random() - 0.5) * 0.8,

        angularVelocity:
            (Math.random() - 0.5) * 2,

        // 外观
        color: "#efb768",
        content: content,
        type: type

    });
}



function updateObjects(dt) {

    for (let obj of objects) {

        // 1. 物体受到重力
        obj.vx += gravityX * dt;
        obj.vy += gravityY * dt;

        // 2. 检测附近的水粒子
        let nearbyWater = 0;
        let waterVX = 0;
        let waterVY = 0;

        const detectRadius = obj.radius + 18;

        for (let p of particles) {

            const dx = p.x - obj.x;
            const dy = p.y - obj.y;

            const dist = Math.hypot(dx, dy);

            if (dist < detectRadius) {

                const weight = 1 - dist / detectRadius;

                nearbyWater += weight;
                waterVX += p.vx * weight;
                waterVY += p.vy * weight;
            }
        }

        // 根据周围水粒子估算浸水程度
        const submerged = Math.min(
            nearbyWater / 16, 1
        );

        // 3. 浮力
        obj.vx -= gravityX
                  * buoyancyStrength
                  * submerged * dt;

        obj.vy -= gravityY
                  * buoyancyStrength
                  * submerged * dt;

        // 4. 水阻力与水流带动
        if (nearbyWater > 0) {

            waterVX /= nearbyWater;
            waterVY /= nearbyWater;

            const drag = Math.min(
                0.5,
                (waterDrag + viscosity * 0.5)
                * submerged * dt * 60
            );

            obj.vx += (waterVX - obj.vx) * drag;
            obj.vy += (waterVY - obj.vy) * drag;

            obj.angularVelocity *=
                Math.pow(1 - drag * 0.4, dt * 60);
        }

        
       
// 5. 更新物体位置

if (obj === draggedObject) {

    const targetX = Math.max(
        obj.radius,
        Math.min(width - obj.radius, dragX)
    );

    const targetY = Math.max(
        obj.radius,
        Math.min(height - obj.radius, dragY)
    );

    const dx = targetX - obj.x;
    const dy = targetY - obj.y;

    // 平滑跟随手指
    const follow = 1 - Math.pow(0.65, dt * 60);

    obj.vx = dx * follow / dt;
    obj.vy = dy * follow / dt;

    obj.x += dx * follow;
    obj.y += dy * follow;

    obj.angularVelocity = 0;

} else {

    obj.x += obj.vx * dt;
    obj.y += obj.vy * dt;
}


       // 旋转阻尼
obj.angularVelocity *= Math.pow(0.96, dt * 60);

// 旋转速度过小时停止旋转
if (Math.abs(obj.angularVelocity) < 0.02) {
    obj.angularVelocity = 0;
}

// 限制最大旋转速度
obj.angularVelocity = Math.max(
    -2.5,
    Math.min(2.5, obj.angularVelocity)
);

// 更新旋转角度
obj.angle += obj.angularVelocity * dt;

        // 6. 物体与水粒子发生碰撞
        for (let p of particles) {

            let dx = p.x - obj.x;
            let dy = p.y - obj.y;

            let dist = Math.hypot(dx, dy);

            const minDist =
                obj.radius + spacing * 0.5;

            if (dist < minDist) {

                if (dist < 0.001) {
                    dx = 1;
                    dy = 0;
                    dist = 1;
                }

                const nx = dx / dist;
                const ny = dy / dist;

                const overlap = minDist - dist;

                // 根据质量分配位移
                const isDragged = obj === draggedObject;

const particleShare = isDragged
    ? 1
    : obj.mass / (obj.mass + 1);

const objectShare = isDragged
    ? 0
    : 1 / (obj.mass + 1);
                // 将水粒子向外挤开
                p.x += nx * overlap * particleShare;
                p.y += ny * overlap * particleShare;

                obj.x -= nx * overlap * objectShare;
                obj.y -= ny * overlap * objectShare;

                // 传递碰撞产生的速度
                const relativeVX = p.vx - obj.vx;
                const relativeVY = p.vy - obj.vy;

                const normalSpeed =
                    relativeVX * nx + relativeVY * ny;

                if (normalSpeed < 0) {

                    const impulse =
                        -normalSpeed * 0.8
                        / (1 + 1 / obj.mass);

                    p.vx += nx * impulse;
                    p.vy += ny * impulse;

                    obj.vx -= nx * impulse / obj.mass;
                    obj.vy -= ny * impulse / obj.mass;
                }
            }
        }
    }

    // 7. 物体之间的碰撞
    for (let i = 0; i < objects.length; i++) {

        for (let j = i + 1; j < objects.length; j++) {

            const a = objects[i];
            const b = objects[j];

            let dx = b.x - a.x;
            let dy = b.y - a.y;

            let dist = Math.hypot(dx, dy);

            const minDist = a.radius + b.radius;

            if (dist < minDist) {

                if (dist < 0.001) {
                    dx = 1;
                    dy = 0;
                    dist = 1;
                }

                const nx = dx / dist;
                const ny = dy / dist;

                const overlap = minDist - dist;

                a.x -= nx * overlap * 0.5;
                a.y -= ny * overlap * 0.5;

                b.x += nx * overlap * 0.5;
                b.y += ny * overlap * 0.5;

                const relativeVX = b.vx - a.vx;
                const relativeVY = b.vy - a.vy;

                const normalSpeed =
                    relativeVX * nx + relativeVY * ny;

                if (normalSpeed < 0) {

                    const impulse = -normalSpeed * 0.65;

                    a.vx -= nx * impulse;
                    a.vy -= ny * impulse;

                    b.vx += nx * impulse;
                    b.vy += ny * impulse;

                    const rotationForce = Math.min(
                        Math.abs(normalSpeed) * 0.002,
                        0.25
                    );

                    a.angularVelocity -= rotationForce;
                    b.angularVelocity += rotationForce;
                }
            }
        }
    }

    // 8. 屏幕边缘的碰撞
    for (let obj of objects) {

        const r = obj.radius;
        const bounce = 0.35;

        if (obj.x < r) {
            obj.x = r;
            obj.vx = Math.abs(obj.vx) * bounce;
        }

        if (obj.x > width - r) {
            obj.x = width - r;
            obj.vx = -Math.abs(obj.vx) * bounce;
        }

        if (obj.y < r) {
            obj.y = r;
            obj.vy = Math.abs(obj.vy) * bounce;
        }

        if (obj.y > height - r) {
            obj.y = height - r;
            obj.vy = -Math.abs(obj.vy) * bounce;
        }

        const speed = Math.hypot(obj.vx, obj.vy);

        if (speed > 1200) {
            obj.vx *= 1200 / speed;
            obj.vy *= 1200 / speed;
        }
    }

    // 防止被物体挤出的水粒子超出画面
    for (let p of particles) {

        p.x = Math.max(particleRadius,
            Math.min(width - particleRadius, p.x));

        p.y = Math.max(particleRadius,
            Math.min(height - particleRadius, p.y));
    }
}


function drawObjects() {

    for (let obj of objects) {

        ctx.save();

        ctx.translate(obj.x, obj.y);
        ctx.rotate(obj.angle);

        // 普通圆球
        if (obj.type === "ball") {

            ctx.fillStyle = obj.color;

            ctx.beginPath();

            ctx.arc(
                0, 0,
                obj.radius,
                0,
                Math.PI * 2
            );

            ctx.fill();
        }

        // Emoji
        else if (obj.type === "emoji") {

            ctx.font = `${obj.radius * 1.8}px
                Apple Color Emoji,
                Segoe UI Emoji,
                sans-serif`;

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            ctx.fillText(obj.content, 0, 0);
        }

        // 自定义文字
        else if (obj.type === "text") {

            ctx.font =
                `bold ${obj.radius * 1.7}px sans-serif`;

            ctx.fillStyle = "#344f60";

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            ctx.fillText(obj.content, 0, 0);
        }

        ctx.restore();
    }
}


// 获取界面元素

const addObjectButton =
    document.getElementById("addObjectButton");

const objectPanel =
    document.getElementById("objectPanel");

const closeObjectPanel =
    document.getElementById("closeObjectPanel");

const customText =
    document.getElementById("customText");

const addTextButton =
    document.getElementById("addTextButton");


// 展开或关闭菜单

addObjectButton.addEventListener("click", () => {

    objectPanel.hidden = !objectPanel.hidden;

    if (!objectPanel.hidden) {
        settingsPanel.hidden = true;
    }
});

closeObjectPanel.addEventListener("click", () => {

    objectPanel.hidden = true;
});

settingsButton.addEventListener("click", () => {

    objectPanel.hidden = true;
});


// Emoji 投入

document.querySelectorAll(".emojiButton")
    .forEach(button => {

        button.addEventListener("click", () => {

            createObject(
                button.textContent.trim(),
                "emoji"
            );

        });

    });


// 投入普通圆球

document.getElementById("addBallButton")
    .addEventListener("click", () => {

        createObject("", "ball");

    });


// 清空所有物体

document.getElementById("clearObjectsButton")
    .addEventListener("click", () => {

        objects = [];
        draggedObject = null;

    });


let textDropTimers = [];

function addCustomText() {

    const text = customText.value.trim();

    if (text === "") return;

    // 将文字拆分为独立字符
    const characters =
        typeof Intl.Segmenter === "function"
        ? Array.from(
            new Intl.Segmenter(undefined, {
                granularity: "grapheme"
            }).segment(text),
            item => item.segment
        )
        : Array.from(text);

    characters.forEach((character, index) => {

        // 不生成空格
        if (character.trim() === "") return;

        // 让文字依次落入水中
        const timer = setTimeout(() => {

            createObject(character, "text");

            textDropTimers =
                textDropTimers.filter(id => id !== timer);

        }, index * 100);

        textDropTimers.push(timer);

    });

    // 清空输入框
    customText.value = "";

    // 关闭手机键盘
    customText.blur();

    // 关闭物体菜单
    objectPanel.hidden = true;
}


// 点击追加按钮

addTextButton.addEventListener(
    "click",
    addCustomText
);


// 按下回车键也可以追加

customText.addEventListener("keydown", e => {

    e.stopPropagation();

    if (e.key === "Enter" && !e.isComposing) {

        e.preventDefault();

        addCustomText();
    }
});


// 清空尚未落下的文字

document.getElementById("clearObjectsButton")
    .addEventListener("click", () => {

        textDropTimers.forEach(clearTimeout);
        textDropTimers = [];

    });



// 重力强度设置

const gravitySlider =
    document.getElementById("gravitySlider");

const gravityValue =
    document.getElementById("gravityValue");


function changeGravity(value) {

    gravityStrength = value / 100;

    gravityValue.textContent = value + "%";
}


gravitySlider.addEventListener("input", () => {

    changeGravity(Number(gravitySlider.value));

});


// 液体透明度设置

const opacitySlider =
    document.getElementById("opacitySlider");

const opacityValue =
    document.getElementById("opacityValue");


function changeOpacity(value) {

    waterOpacity = 1 - value / 100;

    opacityValue.textContent = value + "%";
}


opacitySlider.addEventListener("input", () => {

    changeOpacity(Number(opacitySlider.value));

});


// 生成指定范围内的随机整数
function randomInt(min, max) {
    return Math.floor(
        Math.random() * (max - min + 1)
    ) + min;
}

// 生成随机颜色
function randomColor() {
    return "#" +
        randomInt(0, 16777215)
        .toString(16)
        .padStart(6, "0");
}


// 随机生成液体属性
function randomizeWater() {

    const newShape = randomInt(0, 100);

    const newViscosity = randomInt(0, 100);

    const newAmount = randomInt(8, 40) * 20;

    const newGravity = randomInt(0, 30) * 5;

    const newOpacity = randomInt(0, 70);

    const newColor = randomColor();


    // 更新滑块和颜色选择器

    shapeSlider.value = newShape;
    viscositySlider.value = newViscosity;
    amountSlider.value = newAmount;
    gravitySlider.value = newGravity;
    opacitySlider.value = newOpacity;
    colorPicker.value = newColor;


    // 更新实际液体属性

    changeShape(newShape);
    changeViscosity(newViscosity);
    changeWaterAmount(newAmount);
    changeGravity(newGravity);
    changeOpacity(newOpacity);
    changeColor(newColor);

}


// 点击随机生成按钮

document.getElementById("randomSettings")
    .addEventListener("click", randomizeWater);
