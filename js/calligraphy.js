// ============================================================================
// True 3D Spatial Parallax Handwritten Calligraphy + Multi-Color Sparkler Wand
// - Mounts the stroke-by-stroke handwritten "Merry Christmas" onto a curved
//   3D Sky Mesh inside the Three.js scene (y = 17.6, z = -3.8) so rotating the
//   3D camera creates genuine spatial depth parallax against the tree & sky!
// - Ink shimmers in a warm Champagne-Gold -> Sakura-Pink -> Ice-Pearl gradient!
// - 2D Overlay Canvas handles the responsive multi-color cursor sparkler wand.
// ============================================================================

import * as THREE from 'three';

const TEX_W = 2048;
const TEX_H = 640;

export class CalligraphyAndWandOverlay {
    constructor(wandCanvas, scene, camera, audioEngine = null) {
        this.canvas = wandCanvas;
        this.ctx = wandCanvas.getContext('2d');
        this.scene = scene;
        this.camera = camera;
        this.audio = audioEngine;

        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        // 3D Sky Calligraphy Texture & Buffers
        this.texCanvas = document.createElement('canvas');
        this.texCanvas.width = TEX_W;
        this.texCanvas.height = TEX_H;
        this.texCtx = this.texCanvas.getContext('2d');

        this.inkCanvas = document.createElement('canvas');
        this.inkCanvas.width = TEX_W;
        this.inkCanvas.height = TEX_H;
        this.inkCtx = this.inkCanvas.getContext('2d');

        this.sampleCanvas = document.createElement('canvas');
        this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });

        this.texture = new THREE.CanvasTexture(this.texCanvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.magFilter = THREE.LinearFilter;

        // Gently curved 3D Foreground Banner floating low over the foreground mirror lake
        // Placed at (0, -10.15, 14.2) so it sits cleanly BELOW the tree trunk, snow skirt & 7 gift boxes!
        const bannerW = 12.6;
        const bannerH = 3.35;
        const geo = new THREE.PlaneGeometry(bannerW, bannerH, 32, 1);
        const posAttr = geo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            posAttr.setZ(i, -Math.pow(x / (bannerW * 0.5), 2) * 0.85);
        }
        geo.computeVertexNormals();

        this.meshMat = new THREE.MeshBasicMaterial({
            map: this.texture,
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
            depthTest: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending
        });

        this.skyMesh = new THREE.Mesh(geo, this.meshMat);
        this.skyMesh.position.set(0, -11.05, 15.2);
        this.skyMesh.rotation.x = -0.18;
        this.skyMesh.renderOrder = 8;
        this.scene.add(this.skyMesh);

        this.text = 'Merry Christmas';
        this.strokePoints = [];
        this.flourishPoints = [];

        this.isWriting = false;
        this.isCompleted = false;
        this.writeProgress = 0;
        this.lastDrawnIdx = 0;
        this.writeDuration = 4.2;
        this._sparkleSoundTimer = 0;

        // 3D pen-tip sparks on the texture + 2D pointer wand sparks
        this.texSparks = [];
        this.wandSparks = [];
        this.lastPointer = null;

        this.resize();
        this.prepareText(this.text);
    }

    resize() {
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = window.innerWidth;
        this.height = window.innerHeight;

        this.canvas.width = Math.floor(this.width * this.dpr);
        this.canvas.height = Math.floor(this.height * this.dpr);
        this.canvas.style.width = `${this.width}px`;
        this.canvas.style.height = `${this.height}px`;

        // Scale 3D foreground banner slightly on narrow portrait screens so it fits comfortably
        const isPortrait = this.width < this.height;
        const s = isPortrait ? 0.80 : 1.0;
        this.skyMesh.scale.set(s, s, s);
        this.skyMesh.position.y = isPortrait ? -10.55 : -10.15;
    }

    get totalCount() {
        return this.strokePoints.length + this.flourishPoints.length;
    }

    prepareText(rawText) {
        this.text = (rawText || 'Merry Christmas').trim() || 'Merry Christmas';
        this.inkCtx.clearRect(0, 0, TEX_W, TEX_H);
        this.texCtx.clearRect(0, 0, TEX_W, TEX_H);
        this.texture.needsUpdate = true;

        this.strokePoints = [];
        this.flourishPoints = [];
        this.writeProgress = 0;
        this.lastDrawnIdx = 0;
        this.isWriting = false;
        this.isCompleted = false;

        const sw = 1500;
        const sh = 450;
        this.sampleCanvas.width = sw;
        this.sampleCanvas.height = sh;

        const sctx = this.sampleCtx;
        sctx.clearRect(0, 0, sw, sh);

        const hasCJK = /[\u4e00-\u9fa5]/.test(this.text);
        let fontSize = hasCJK ? 118 : 134;
        const makeFont = (sz) => hasCJK
            ? `italic 600 ${sz}px "STKaiti", "KaiTi", "Segoe Script", "Georgia", cursive`
            : `italic 600 ${sz}px "Segoe Script", "Brush Script MT", "Snell Roundhand", "Lucida Handwriting", "Gabriola", "Georgia", cursive`;

        sctx.font = makeFont(fontSize);
        let measured = sctx.measureText(this.text).width;
        if (measured > sw * 0.86) {
            fontSize = Math.max(54, Math.floor(fontSize * (sw * 0.86) / measured));
            sctx.font = makeFont(fontSize);
            measured = sctx.measureText(this.text).width;
        }

        const chars = Array.from(this.text);
        const startX = (sw - measured) * 0.5;
        const baselineY = sh * 0.66;

        const scaleX = TEX_W / sw;
        const scaleY = TEX_H / sh;
        const stepPx = 4;

        // 0. Delicate One-Stroke Golden Princess Tiara / Crown (♛) centered above the greeting!
        const crownCx = TEX_W * 0.5;
        const crownBaseY = 128;
        const crownW = 68;
        const crownPoly = [
            [crownCx - crownW, crownBaseY],
            [crownCx - crownW * 1.12, crownBaseY - 42],
            [crownCx - crownW * 0.48, crownBaseY - 16],
            [crownCx, crownBaseY - 62],
            [crownCx + crownW * 0.48, crownBaseY - 16],
            [crownCx + crownW * 1.12, crownBaseY - 42],
            [crownCx + crownW, crownBaseY],
            [crownCx - crownW, crownBaseY]
        ];
        for (let seg = 0; seg < crownPoly.length - 1; seg++) {
            const [x0, y0] = crownPoly[seg];
            const [x1, y1] = crownPoly[seg + 1];
            const steps = 18;
            for (let s = 0; s <= steps; s++) {
                const t = s / steps;
                const arcOffset = (seg === 6) ? Math.sin(t * Math.PI) * 5.5 : 0;
                this.flourishPoints.push({
                    x: x0 + (x1 - x0) * t,
                    y: y0 + (y1 - y0) * t + arcOffset,
                    r: 2.6,
                    jump: seg === 0 && s === 0
                });
            }
        }
        // Three dainty pearl tips on the tiara peaks
        for (const [px, py] of [
            [crownCx - crownW * 1.14, crownBaseY - 48],
            [crownCx, crownBaseY - 70],
            [crownCx + crownW * 1.14, crownBaseY - 48]
        ]) {
            this.flourishPoints.push({ x: px, y: py, r: 4.4, jump: true });
        }

        let cursorX = startX;
        for (let cIdx = 0; cIdx < chars.length; cIdx++) {
            const ch = chars[cIdx];
            const chWidth = sctx.measureText(ch).width;
            if (ch.trim() === '') {
                cursorX += chWidth;
                continue;
            }

            sctx.clearRect(0, 0, sw, sh);
            sctx.fillStyle = '#ffffff';
            sctx.textBaseline = 'alphabetic';
            sctx.fillText(ch, cursorX, baselineY);

            const minX = Math.max(0, Math.floor(cursorX - fontSize * 0.35));
            const maxX = Math.min(sw - 1, Math.ceil(cursorX + chWidth + fontSize * 0.45));
            const img = sctx.getImageData(minX, 0, Math.max(1, maxX - minX), sh);
            const data = img.data;
            const w = img.width;

            const nodes = [];
            for (let x = 0; x < w; x += stepPx) {
                for (let y = 0; y < sh; y += stepPx) {
                    if (data[(y * w + x) * 4 + 3] > 105) {
                        nodes.push({ x: minX + x, y, visited: false });
                    }
                }
            }

            // Nearest-neighbor connected stroke path per letter
            let cur = null;
            const maxJumpSq = (stepPx * 4.5) * (stepPx * 4.5);

            for (let k = 0; k < nodes.length; k++) {
                let bestIdx = -1;
                let bestDist = Infinity;

                if (cur) {
                    for (let j = 0; j < nodes.length; j++) {
                        if (nodes[j].visited) continue;
                        const dx = nodes[j].x - cur.x;
                        const dy = nodes[j].y - cur.y;
                        const d2 = dx * dx + dy * dy;
                        if (d2 < bestDist) {
                            bestDist = d2;
                            bestIdx = j;
                        }
                    }
                }

                let isJump = false;
                if (bestIdx === -1 || bestDist > maxJumpSq) {
                    bestDist = Infinity;
                    for (let j = 0; j < nodes.length; j++) {
                        if (nodes[j].visited) continue;
                        const score = nodes[j].x * 2.2 + nodes[j].y * 0.35;
                        if (score < bestDist) {
                            bestDist = score;
                            bestIdx = j;
                        }
                    }
                    isJump = true;
                }

                if (bestIdx === -1) break;
                const picked = nodes[bestIdx];
                picked.visited = true;
                cur = picked;

                this.strokePoints.push({
                    x: picked.x * scaleX,
                    y: picked.y * scaleY,
                    r: stepPx * 0.86 * scaleX,
                    jump: isJump
                });
            }

            cursorX += chWidth;
        }

        // Romantic Champagne-Gold & Sakura Swash Underline + Heart ♡
        const swashHalfW = Math.min(measured * scaleX * 0.44, TEX_W * 0.36);
        const cx = TEX_W * 0.5;
        const sy = baselineY * scaleY + fontSize * scaleY * 0.38;

        const leftSteps = 75;
        for (let i = 0; i <= leftSteps; i++) {
            const t = i / leftSteps;
            const x = cx - swashHalfW * (1 - t);
            const y = sy + Math.sin(t * Math.PI) * 12 - Math.pow(1 - t, 2) * 9;
            this.flourishPoints.push({ x, y, r: 1.9 + Math.sin(t * Math.PI) * 2.2, jump: i === 0 });
        }

        const heartSteps = 64;
        const hScale = 1.45;
        for (let i = 0; i <= heartSteps; i++) {
            const a = (i / heartSteps) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(a), 3) * hScale;
            const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * hScale;
            this.flourishPoints.push({ x: cx + hx, y: sy - 4 + hy, r: 3.0, jump: i === 0 });
        }

        const rightSteps = 75;
        for (let i = 0; i <= rightSteps; i++) {
            const t = i / rightSteps;
            const x = cx + swashHalfW * t;
            const y = sy + Math.sin(t * Math.PI) * 12 - Math.pow(t, 2) * 9;
            this.flourishPoints.push({ x, y, r: 1.9 + Math.sin(t * Math.PI) * 2.2, jump: i === 0 });
        }
    }

    startWriting(customText = null) {
        if (customText !== null && customText.trim() !== this.text) {
            this.prepareText(customText);
        } else {
            this.inkCtx.clearRect(0, 0, TEX_W, TEX_H);
            this.writeProgress = 0;
            this.lastDrawnIdx = 0;
            this.isCompleted = false;
        }
        this.isWriting = true;
    }

    reset() {
        this.inkCtx.clearRect(0, 0, TEX_W, TEX_H);
        this.texCtx.clearRect(0, 0, TEX_W, TEX_H);
        this.texture.needsUpdate = true;
        this.writeProgress = 0;
        this.lastDrawnIdx = 0;
        this.isWriting = false;
        this.isCompleted = false;
        this.texSparks.length = 0;
        this.wandSparks.length = 0;
    }

    _getPointAt(idx) {
        if (idx < this.strokePoints.length) return this.strokePoints[idx];
        return this.flourishPoints[idx - this.strokePoints.length];
    }

    _stampInkSegment(fromIdx, toIdx, emitSparks = false) {
        const ictx = this.inkCtx;
        ictx.save();
        ictx.lineCap = 'round';
        ictx.lineJoin = 'round';

        for (let i = Math.max(0, fromIdx); i < toIdx; i++) {
            const pt = this._getPointAt(i);
            if (!pt) continue;
            const prev = i > 0 ? this._getPointAt(i - 1) : null;
            const isFlourish = i >= this.strokePoints.length;

            // Rich non-bleaching 24K Champagne-Gold & Rose-Blush metallic calligraphy ink!
            const u = pt.x / TEX_W;
            const glowColor = isFlourish
                ? 'rgba(251, 191, 36, 0.82)'
                : (u < 0.35 ? 'rgba(255, 183, 77, 0.85)' : (u < 0.68 ? 'rgba(255, 110, 180, 0.85)' : 'rgba(251, 191, 36, 0.85)'));
            const strokeTint = isFlourish ? '#ffd166' : (u < 0.5 ? '#ffe399' : '#ffc2db');

            ictx.shadowBlur = isFlourish ? 10 : 14;
            ictx.shadowColor = glowColor;
            ictx.fillStyle = strokeTint;
            ictx.strokeStyle = strokeTint;

            if (prev && !pt.jump) {
                ictx.lineWidth = pt.r * 1.88;
                ictx.beginPath();
                ictx.moveTo(prev.x, prev.y);
                ictx.lineTo(pt.x, pt.y);
                ictx.stroke();
            } else {
                ictx.beginPath();
                ictx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
                ictx.fill();
            }

            // Warm champagne-ivory core + occasional golden stardust fleck (NEVER bleaches to cold white!)
            ictx.shadowBlur = 3;
            ictx.shadowColor = '#ffd166';
            ictx.fillStyle = (i % 7 === 0) ? '#fff7d6' : '#ffe8b3';
            ictx.beginPath();
            ictx.arc(pt.x, pt.y, pt.r * 0.54, 0, Math.PI * 2);
            ictx.fill();

            if (emitSparks && i % 4 === 0) {
                if (this.texSparks.length > 160) this.texSparks.shift();
                const ang = Math.random() * Math.PI * 2;
                const sp = 25 + Math.random() * 85;
                const cols = ['#fde047', '#ff6ec7', '#67e8f9', '#fff1f2'];
                this.texSparks.push({
                    x: pt.x, y: pt.y,
                    vx: Math.cos(ang) * sp,
                    vy: Math.sin(ang) * sp - 15,
                    r: 2.2 + Math.random() * 3.5,
                    age: 0,
                    life: 0.35 + Math.random() * 0.35,
                    color: cols[Math.floor(Math.random() * cols.length)]
                });
            }
        }
        ictx.restore();
    }

    _redrawAllUpTo(targetIdx) {
        this.inkCtx.clearRect(0, 0, TEX_W, TEX_H);
        this._stampInkSegment(0, Math.min(targetIdx, this.totalCount), false);
    }

    onPointerMove(clientX, clientY) {
        if (!this.lastPointer) {
            this.lastPointer = { x: clientX, y: clientY };
            this.spawnWandSpark(clientX, clientY, 2);
            return;
        }
        const dx = clientX - this.lastPointer.x;
        const dy = clientY - this.lastPointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 3) {
            const steps = Math.min(6, Math.ceil(dist / 10));
            for (let s = 1; s <= steps; s++) {
                const px = this.lastPointer.x + (dx * s) / steps;
                const py = this.lastPointer.y + (dy * s) / steps;
                this.spawnWandSpark(px, py, 2);
            }
            this.lastPointer.x = clientX;
            this.lastPointer.y = clientY;
        }
    }

    spawnWandSpark(x, y, count = 2) {
        const colors = ['#ff4da6', '#fde047', '#67e8f9', '#c084fc', '#fff5f9'];
        for (let i = 0; i < count; i++) {
            if (this.wandSparks.length > 360) this.wandSparks.shift();
            const ang = Math.random() * Math.PI * 2;
            const sp = 14 + Math.random() * 52;
            this.wandSparks.push({
                x: x + (Math.random() - 0.5) * 4,
                y: y + (Math.random() - 0.5) * 4,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp - 12,
                size: 1.2 + Math.random() * 2.5,
                age: 0,
                life: 0.42 + Math.random() * 0.48,
                color: colors[Math.floor(Math.random() * colors.length)]
            });
        }
    }

    updateAndRender(dt, elapsed) {
        // 1. True 3D spatial foreground parallax at (0, -8.55, 11.5) above the aurora ice lake!
        const camAzimuth = Math.atan2(this.camera.position.x, this.camera.position.z);
        const radius = 15.2;
        this.skyMesh.position.x = Math.sin(camAzimuth * 0.75) * radius * 0.42;
        this.skyMesh.position.z = Math.cos(camAzimuth * 0.45) * radius;
        this.skyMesh.rotation.y = THREE.MathUtils.clamp(camAzimuth * 0.65, -0.75, 0.75);
        this.skyMesh.position.y = (this.width < this.height ? -11.35 : -11.05) + Math.sin(elapsed * 1.5) * 0.06;

        // 2. Advance stroke-by-stroke 3D sky handwriting
        let activePenTip = null;
        let dirty3D = false;

        if (this.isWriting && this.totalCount > 0) {
            const speed = this.totalCount / this.writeDuration;
            this.writeProgress = Math.min(this.totalCount, this.writeProgress + speed * dt);
            const targetIdx = Math.floor(this.writeProgress);

            if (targetIdx > this.lastDrawnIdx) {
                this._stampInkSegment(this.lastDrawnIdx, targetIdx, true);
                this.lastDrawnIdx = targetIdx;
                dirty3D = true;
            }

            activePenTip = this._getPointAt(Math.max(0, targetIdx - 1));

            this._sparkleSoundTimer -= dt;
            if (this._sparkleSoundTimer <= 0 && this.audio) {
                this._sparkleSoundTimer = 0.085 + Math.random() * 0.06;
                this.audio.playPenSparkle();
            }

            if (this.writeProgress >= this.totalCount) {
                this.isWriting = false;
                this.isCompleted = true;
                dirty3D = true;
            }
        }

        if (this.texSparks.length > 0) dirty3D = true;

        if (dirty3D || (this.isCompleted && Math.floor(elapsed * 20) !== Math.floor((elapsed - dt) * 20))) {
            const tctx = this.texCtx;
            tctx.clearRect(0, 0, TEX_W, TEX_H);

            if (this.lastDrawnIdx > 0) {
                tctx.save();
                tctx.globalAlpha = this.isCompleted ? (0.86 + 0.08 * Math.sin(elapsed * 2.4)) : 0.92;
                tctx.drawImage(this.inkCanvas, 0, 0);
                tctx.restore();
            }

            if (activePenTip) {
                const g = tctx.createRadialGradient(activePenTip.x, activePenTip.y, 0, activePenTip.x, activePenTip.y, 44);
                g.addColorStop(0, 'rgba(255, 255, 255, 1)');
                g.addColorStop(0.3, 'rgba(253, 230, 138, 0.92)');
                g.addColorStop(0.65, 'rgba(255, 77, 166, 0.45)');
                g.addColorStop(1, 'rgba(255, 77, 166, 0)');
                tctx.fillStyle = g;
                tctx.beginPath();
                tctx.arc(activePenTip.x, activePenTip.y, 44, 0, Math.PI * 2);
                tctx.fill();
            }

            for (let i = this.texSparks.length - 1; i >= 0; i--) {
                const s = this.texSparks[i];
                s.age += dt;
                if (s.age >= s.life) {
                    this.texSparks.splice(i, 1);
                    continue;
                }
                s.vx *= 0.95;
                s.vy = s.vy * 0.95 + 110 * dt;
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                const a = Math.pow(1 - s.age / s.life, 1.4);
                tctx.globalAlpha = a;
                tctx.fillStyle = s.color;
                tctx.beginPath();
                tctx.arc(s.x, s.y, s.r * a, 0, Math.PI * 2);
                tctx.fill();
            }
            tctx.globalAlpha = 1.0;
            this.texture.needsUpdate = true;
        }

        // 3. Render 2D Pointer Sparkler Wand Trail
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (this.wandSparks.length === 0) return;

        ctx.save();
        ctx.scale(this.dpr, this.dpr);
        for (let i = this.wandSparks.length - 1; i >= 0; i--) {
            const s = this.wandSparks[i];
            s.age += dt;
            if (s.age >= s.life) {
                this.wandSparks.splice(i, 1);
                continue;
            }
            s.vx *= 0.96;
            s.vy = s.vy * 0.96 + 68 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;

            const alpha = Math.pow(1 - s.age / s.life, 1.4);
            ctx.globalAlpha = alpha;
            ctx.shadowBlur = 8;
            ctx.shadowColor = s.color;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}
