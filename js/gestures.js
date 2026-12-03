// ============================================================================
// Offline MediaPipe HandLandmarker AI Dynamic Gesture Controller (Zero-Conflict!)
// Uses 100% local ./libs/mediapipe/wasm and ./libs/mediapipe/hand_landmarker.task
// Ergonomic Non-Overlapping Gesture Design:
//   - 👋 WAVE / SWIPE (Open hand or Index finger moving) : Smooth 360° inertial
//        turntable rotation of the intact Christmas tree (NEVER scatters by accident!)
//   - ✊➡️🖐️ BLOOM (Clench Fist -> Burst Palm Open)     : Scatter into Pink Galaxy!
//   - ✊ FIST                                            : Reassemble 3D Christmas Tree!
//   - 🤟 ILY (Thumb + Index + Pinky)                     : 3D Beating Sakura Heart!
//   - 👌 PINCH (Thumb + Index tips touch)                : Launch Sky Firework!
//   - ✌️ VICTORY (Index + Middle V-sign)                 : Rewrite Calligraphy!
// ============================================================================

const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
    [0, 5], [5, 6], [6, 7], [7, 8],       // Index
    [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
    [0, 13], [13, 14], [14, 15], [15, 16],// Ring
    [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
    [5, 9], [9, 13], [13, 17], [0, 17]    // Palm
];

export class HandGestureController {
    constructor({
        videoEl,
        canvasEl,
        statusEl,
        onGestureCommand,
        onHandMove
    }) {
        this.video = videoEl;
        this.canvas = canvasEl;
        this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
        this.statusEl = statusEl;
        this.onGestureCommand = onGestureCommand;
        this.onHandMove = onHandMove;

        this.handLandmarker = null;
        this.stream = null;
        this.isEnabled = false;
        this.isInitializing = false;

        this.lastVideoTime = -1;
        this.lastDetectTimestamp = 0;
        this.rafId = null;

        // Position & velocity tracking for silky 360° turntable rotation
        this.hadHandLastFrame = false;
        this.smoothX = 0;
        this.smoothY = 0;
        this.prevSmoothX = 0;
        this.prevSmoothY = 0;

        // Anti-jitter & Fist->Palm "Bloom" gesture state machine
        this.candidateGesture = 'NONE';
        this.candidateFrames = 0;
        this.confirmedGesture = 'NONE';
        this.recentFistWindow = 0; // > 0 when user clenched a fist within the last 1.2s
        this.pinchCooldown = 0;
        this.commandCooldown = 0;
    }

    async enable() {
        if (this.isEnabled || this.isInitializing) return true;
        this.isInitializing = true;
        this._setStatus('正在唤醒本地 AI 手势引擎...');

        try {
            if (window.location.protocol === 'file:' || !window.isSecureContext) {
                throw new Error('请双击文件夹内「启动浪漫圣诞树.bat」开启摄像头手势');
            }
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('当前浏览器环境不支持摄像头调用');
            }

            if (!this.handLandmarker) {
                const mpUrl = new URL('./libs/mediapipe/tasks-vision.js', window.location.href).href;
                const { FilesetResolver, HandLandmarker } = await import(mpUrl);
                const vision = await FilesetResolver.forVisionTasks('./libs/mediapipe/wasm');
                try {
                    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
                        baseOptions: {
                            modelAssetPath: './libs/mediapipe/hand_landmarker.task',
                            delegate: 'GPU'
                        },
                        runningMode: 'VIDEO',
                        numHands: 1,
                        minHandDetectionConfidence: 0.58,
                        minHandPresenceConfidence: 0.58,
                        minTrackingConfidence: 0.58
                    });
                } catch (_) {
                    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
                        baseOptions: {
                            modelAssetPath: './libs/mediapipe/hand_landmarker.task',
                            delegate: 'CPU'
                        },
                        runningMode: 'VIDEO',
                        numHands: 1
                    });
                }
            }

            this.stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user' },
                audio: false
            });
            this.video.srcObject = this.stream;
            await this.video.play();

            this.isEnabled = true;
            this.isInitializing = false;
            this._setStatus('👋 已就绪：直接左右挥手即可旋转圣诞树');
            this._loop();
            return true;
        } catch (err) {
            console.warn('HandGestureController error:', err);
            this.isInitializing = false;
            this.isEnabled = false;
            this._setStatus(`⚠️ ${err.message || '未授予摄像头权限'}`);
            return false;
        }
    }

    disable() {
        this.isEnabled = false;
        this.hadHandLastFrame = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.stream) {
            this.stream.getTracks().forEach(t => t.stop());
            this.stream = null;
        }
        if (this.video) {
            this.video.srcObject = null;
        }
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        if (this.onHandMove) this.onHandMove(false, 0, 0, 0, 0);
        this._setStatus('摄像头手势已关闭');
    }

    toggle() {
        if (this.isEnabled) {
            this.disable();
            return Promise.resolve(false);
        }
        return this.enable();
    }

    _setStatus(msg) {
        if (this.statusEl) this.statusEl.textContent = msg;
    }

    _loop() {
        if (!this.isEnabled) return;
        const now = performance.now();
        const dt = Math.min(0.1, (now - (this.lastDetectTimestamp || now)) / 1000);

        if (now - this.lastDetectTimestamp >= 40) {
            this.lastDetectTimestamp = now;
            this.pinchCooldown = Math.max(0, this.pinchCooldown - dt);
            this.commandCooldown = Math.max(0, this.commandCooldown - dt);
            this.recentFistWindow = Math.max(0, this.recentFistWindow - dt);

            if (this.video.readyState >= 2 && this.video.currentTime !== this.lastVideoTime && this.handLandmarker) {
                this.lastVideoTime = this.video.currentTime;
                const result = this.handLandmarker.detectForVideo(this.video, now);
                this._renderPreviewAndClassify(result);
            }
        }

        this.rafId = requestAnimationFrame(() => this._loop());
    }

    _renderPreviewAndClassify(result) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        const ctx = this.ctx;

        ctx.save();
        ctx.clearRect(0, 0, w, h);
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.globalAlpha = 0.78;
        ctx.drawImage(this.video, 0, 0, w, h);

        ctx.fillStyle = 'rgba(18, 6, 30, 0.30)';
        ctx.fillRect(0, 0, w, h);

        if (!result.landmarks || result.landmarks.length === 0) {
            ctx.restore();
            this.hadHandLastFrame = false;
            this.candidateGesture = 'NONE';
            this.candidateFrames = 0;
            if (this.onHandMove) this.onHandMove(false, 0, 0, 0, 0);
            this._setStatus('👀 未检测到手部（抬手左右挥动即可转树）');
            return;
        }

        const lm = result.landmarks[0];

        // Draw neon sakura-pink & champagne-gold hand skeleton
        ctx.globalAlpha = 1.0;
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#ff2e88';
        ctx.strokeStyle = '#ff85c0';
        ctx.lineWidth = 2.2;

        HAND_CONNECTIONS.forEach(([a, b]) => {
            ctx.beginPath();
            ctx.moveTo(lm[a].x * w, lm[a].y * h);
            ctx.lineTo(lm[b].x * w, lm[b].y * h);
            ctx.stroke();
        });

        lm.forEach((pt, idx) => {
            const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
            ctx.fillStyle = isTip ? '#fff0f6' : '#fde68a';
            ctx.beginPath();
            ctx.arc(pt.x * w, pt.y * h, isTip ? 4.2 : 2.6, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();

        // Compute smoothed mirrored palm position & frame-to-frame delta for 360° turntable spin!
        const palm = lm[9];
        const mirroredX = (0.5 - palm.x) * 2; // -1 (left) .. +1 (right)
        const normY = (palm.y - 0.5) * 2;     // -1 (top)  .. +1 (bottom)

        if (!this.hadHandLastFrame) {
            this.smoothX = mirroredX;
            this.smoothY = normY;
            this.prevSmoothX = mirroredX;
            this.prevSmoothY = normY;
            this.hadHandLastFrame = true;
        } else {
            this.prevSmoothX = this.smoothX;
            this.prevSmoothY = this.smoothY;
            this.smoothX += (mirroredX - this.smoothX) * 0.34;
            this.smoothY += (normY - this.smoothY) * 0.30;
        }

        const deltaX = this.smoothX - this.prevSmoothX;
        const deltaY = this.smoothY - this.prevSmoothY;

        // Gesture classification (scale-invariant relative to palm size)
        const wrist = lm[0];
        const palmScale = Math.max(0.06, Math.hypot(lm[9].x - wrist.x, lm[9].y - wrist.y));

        const fingerExt = (tipIdx, pipIdx) => {
            const dTip = Math.hypot(lm[tipIdx].x - wrist.x, lm[tipIdx].y - wrist.y);
            const dPip = Math.hypot(lm[pipIdx].x - wrist.x, lm[pipIdx].y - wrist.y);
            return dTip > dPip * 1.12 && (dTip / palmScale) > 1.32;
        };

        const indexOpen = fingerExt(8, 6);
        const middleOpen = fingerExt(12, 10);
        const ringOpen = fingerExt(16, 14);
        const pinkyOpen = fingerExt(20, 18);

        const thumbSpread = Math.hypot(lm[4].x - lm[17].x, lm[4].y - lm[17].y) / palmScale;
        const thumbOpen = thumbSpread > 1.18;
        const pinchRatio = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / palmScale;

        let rawPose = 'WAVE_ROTATE';
        if (pinchRatio < 0.33 && (middleOpen || ringOpen || !indexOpen)) {
            rawPose = 'PINCH';
        } else if (thumbOpen && indexOpen && !middleOpen && !ringOpen && pinkyOpen) {
            rawPose = 'ILY';
        } else if (indexOpen && middleOpen && !ringOpen && !pinkyOpen) {
            rawPose = 'VICTORY';
        } else if (!indexOpen && !middleOpen && !ringOpen && !pinkyOpen) {
            rawPose = 'FIST';
        } else if (indexOpen && middleOpen && ringOpen && pinkyOpen) {
            // CRITICAL FIX: Plain open palm is WAVE_ROTATE so waving NEVER scatters the tree!
            // It only becomes BLOOM_SCATTER if the user intentionally clenched a FIST first and burst open!
            rawPose = this.recentFistWindow > 0.05 ? 'BLOOM_SCATTER' : 'WAVE_ROTATE';
        } else {
            rawPose = 'WAVE_ROTATE';
        }

        // Only rotate the tree during WAVE_ROTATE (avoid unwanted spin while pinching fireworks or making heart sign!)
        const allowRotate = (rawPose === 'WAVE_ROTATE');
        if (this.onHandMove) {
            this.onHandMove(allowRotate, this.smoothX, this.smoothY, allowRotate ? deltaX : 0, allowRotate ? deltaY : 0);
        }

        if (rawPose === this.candidateGesture) {
            this.candidateFrames++;
        } else {
            this.candidateGesture = rawPose;
            this.candidateFrames = 1;
        }

        const isMoving = Math.abs(deltaX) > 0.008;
        const labels = {
            WAVE_ROTATE: isMoving ? '👋 左右挥动 · 正在 360° 旋转圣诞树' : '✋ 手掌就绪 · 左右挥动旋转 / 握拳再张开散星河',
            BLOOM_SCATTER: '✨ 握拳绽放 · 漫天粉金星河！',
            FIST: '✊ 握拳蓄力 · 凝聚圣诞树（再张手可绽放星河）',
            ILY: '🤟 比爱手势 · 3D 跳动浪漫爱心',
            PINCH: '👌 指尖捏合 · 绽放彩色许愿烟花',
            VICTORY: '✌️ 剪刀手 · 重新手写祝福'
        };
        this._setStatus(labels[rawPose] || '👋 左右挥手旋转圣诞树');

        if (this.candidateFrames >= 3) {
            if (rawPose === 'FIST') {
                // Arm the 1.25-second Fist->OpenPalm "Bloom Scatter" window!
                this.recentFistWindow = 1.25;
                if (this.confirmedGesture !== 'FIST') {
                    this.confirmedGesture = 'FIST';
                    this.commandCooldown = 0.45;
                    if (this.onGestureCommand) {
                        this.onGestureCommand('FIST', { x: this.smoothX, y: this.smoothY });
                    }
                }
            } else if (rawPose === 'BLOOM_SCATTER') {
                this.recentFistWindow = 0; // Consume the Fist->Open burst!
                this.confirmedGesture = 'OPEN_PALM';
                this.commandCooldown = 0.65;
                if (this.onGestureCommand) {
                    this.onGestureCommand('OPEN_PALM', { x: this.smoothX, y: this.smoothY });
                }
            } else if (rawPose === 'PINCH' && this.pinchCooldown <= 0) {
                this.pinchCooldown = 0.72;
                const tipX = (0.5 - lm[8].x) * 2;
                const tipY = (0.5 - lm[8].y) * 2;
                if (this.onGestureCommand) {
                    this.onGestureCommand('PINCH', { x: tipX, y: tipY });
                }
            } else if ((rawPose === 'ILY' || rawPose === 'VICTORY') && (rawPose !== this.confirmedGesture || this.commandCooldown <= 0)) {
                if (rawPose !== this.confirmedGesture) {
                    this.confirmedGesture = rawPose;
                    this.commandCooldown = 0.65;
                    if (this.onGestureCommand) {
                        this.onGestureCommand(rawPose, { x: this.smoothX, y: this.smoothY });
                    }
                }
            } else if (rawPose === 'WAVE_ROTATE') {
                this.confirmedGesture = 'WAVE_ROTATE';
            }
        }
    }
}
