// ============================================================================
// True 3D Spatial Parallax Handwritten Calligraphy + Multi-Color Sparkler Wand
// - Mounts the stroke-by-stroke handwritten "Merry Christmas" onto a curved
//   3D Sky Mesh inside the Three.js scene (y = 17.6, z = -3.8) so rotating the
//   3D camera creates genuine spatial depth parallax against the tree & sky!
// - Ink shimmers in a warm Champagne-Gold -> Sakura-Pink -> Ice-Pearl gradient!
// - 2D Overlay Canvas handles the responsive multi-color cursor sparkler wand.
// ============================================================================

import * as THREE from 'three';
import { SITE } from 'site-config';

const TEX_W = 2048;
const TEX_H = 640;

function lerpRgb(a, b, t) {
    const k = Math.max(0, Math.min(1, t));
    const r = Math.round(a[0] + (b[0] - a[0]) * k);
    const g = Math.round(a[1] + (b[1] - a[1]) * k);
    const bl = Math.round(a[2] + (b[2] - a[2]) * k);
    return `rgb(${r}, ${g}, ${bl})`;
}

function lerpRgba(a, b, t, alpha) {
    const k = Math.max(0, Math.min(1, t));
    const r = Math.round(a[0] + (b[0] - a[0]) * k);
    const g = Math.round(a[1] + (b[1] - a[1]) * k);
    const bl = Math.round(a[2] + (b[2] - a[2]) * k);
    return `rgba(${r}, ${g}, ${bl}, ${alpha})`;
}

function drawFourPointStar(ctx, x, y, outerR, innerR, color, alpha) {
    if (alpha <= 0.01 || outerR <= 0.2) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -outerR);
    ctx.lineTo(innerR, -innerR);
    ctx.lineTo(outerR, 0);
    ctx.lineTo(innerR, innerR);
    ctx.lineTo(0, outerR);
    ctx.lineTo(-innerR, innerR);
    ctx.lineTo(-outerR, 0);
    ctx.lineTo(-innerR, -innerR);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

export class CalligraphyAndWandOverlay {
    constructor(wandCanvas, scene, camera, audioEngine = null) {
        this.isPrincess = !!(SITE && SITE.id === 'princess' && !SITE.evergreen && !SITE.colorful);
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
            color: this.isPrincess ? new THREE.Color(1.08, 1.01, 0.84) : new THREE.Color(0xffffff),
            transparent: true,
            opacity: this.isPrincess ? 1.0 : 0.96,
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
        this.glintAnchors = [];
        this._baseY = -7.85;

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
        const isMediumLandscape = !isPortrait && this.width <= 1120;
        const s = isPortrait ? 1.22 : (this.isPrincess && isMediumLandscape ? 1.30 : 1.38);
        this.skyMesh.scale.set(s, s, s);
        if (this.isPrincess) {
            // Calibrated for hero camera (49.5 / 63.0, y=1.65, targetY=-1.75):
            // sits cleanly below front gifts (z<=6.15, lakeY=-12.25) & pets and above #bottom-dock
            this._baseY = isPortrait ? -12.6 : (isMediumLandscape ? -9.85 : -10.35);
        } else {
            this._baseY = isPortrait ? -8.15 : -7.85;
        }
        this.skyMesh.position.y = this._baseY;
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
        let fontSize = hasCJK ? (this.isPrincess ? 124 : 118) : (this.isPrincess ? 142 : 134);
        const makeFont = (sz) => hasCJK
            ? `italic ${this.isPrincess ? 700 : 600} ${sz}px "STKaiti", "KaiTi", "Segoe Script", "Georgia", cursive`
            : (this.isPrincess
                ? `italic 700 ${sz}px "Segoe Script", "Snell Roundhand", "Brush Script MT", "Lucida Handwriting", "Georgia", cursive`
                : `italic 600 ${sz}px "Segoe Script", "Brush Script MT", "Snell Roundhand", "Lucida Handwriting", "Gabriola", "Georgia", cursive`);

        sctx.font = makeFont(fontSize);
        let measured = sctx.measureText(this.text).width;
        const maxWidthRatio = this.isPrincess ? 0.88 : 0.86;
        if (measured > sw * maxWidthRatio) {
            fontSize = Math.max(54, Math.floor(fontSize * (sw * maxWidthRatio) / measured));
            sctx.font = makeFont(fontSize);
            measured = sctx.measureText(this.text).width;
        }

        const chars = Array.from(this.text);
        const startX = (sw - measured) * 0.5;
        const baselineY = sh * 0.66;

        const scaleX = TEX_W / sw;
        const scaleY = TEX_H / sh;
        const stepPx = this.isPrincess ? 3 : 4;
        this.glintAnchors = [];

        // 0. Delicate One-Stroke Golden Princess Tiara / Crown (♛) centered above the greeting!
        const crownCx = TEX_W * 0.5;
        const crownBaseY = this.isPrincess ? 206 : 128;
        const crownW = this.isPrincess ? 74 : 68;
        const crownPoly = this.isPrincess ? [
            [crownCx - crownW, crownBaseY],
            [crownCx - crownW * 1.12, crownBaseY - 36],
            [crownCx - crownW * 0.52, crownBaseY - 12],
            [crownCx, crownBaseY - 56],
            [crownCx + crownW * 0.52, crownBaseY - 12],
            [crownCx + crownW * 1.12, crownBaseY - 36],
            [crownCx + crownW, crownBaseY],
            [crownCx - crownW, crownBaseY]
        ] : [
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
                    r: this.isPrincess ? 2.8 : 2.6,
                    jump: seg === 0 && s === 0
                });
            }
        }
        // Dainty pearl / diamond tips on the tiara peaks
        const crownPearls = this.isPrincess ? [
            [crownCx - crownW * 1.14, crownBaseY - 43, 4.5],
            [crownCx - crownW * 0.52, crownBaseY - 20, 2.9],
            [crownCx, crownBaseY - 64, 5.2],
            [crownCx + crownW * 0.52, crownBaseY - 20, 2.9],
            [crownCx + crownW * 1.14, crownBaseY - 43, 4.5]
        ] : [
            [crownCx - crownW * 1.14, crownBaseY - 48, 4.4],
            [crownCx, crownBaseY - 70, 4.4],
            [crownCx + crownW * 1.14, crownBaseY - 48, 4.4]
        ];
        for (const [px, py, pr] of crownPearls) {
            this.flourishPoints.push({ x: px, y: py, r: pr, jump: true });
        }
        if (this.isPrincess) {
            this.glintAnchors.push(
                { x: crownCx, y: crownBaseY - 64, phase: 0.2, speed: 2.3, size: 22 },
                { x: crownCx - crownW * 1.14, y: crownBaseY - 43, phase: 2.1, speed: 2.6, size: 15 },
                { x: crownCx + crownW * 1.14, y: crownBaseY - 43, phase: 4.0, speed: 2.5, size: 15 }
            );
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
                    r: stepPx * (this.isPrincess ? 1.22 : 0.86) * scaleX,
                    jump: isJump
                });
            }

            cursorX += chWidth;
        }

        // Romantic Champagne-Gold & Sakura Swash Underline + Heart ♡
        const swashHalfW = Math.min(measured * scaleX * (this.isPrincess ? 0.46 : 0.44), TEX_W * 0.38);
        const cx = TEX_W * 0.5;
        const sy = baselineY * scaleY + fontSize * scaleY * (this.isPrincess ? 0.31 : 0.38);

        const leftSteps = 75;
        for (let i = 0; i <= leftSteps; i++) {
            const t = i / leftSteps;
            const x = cx - swashHalfW * (1 - t);
            const y = sy + Math.sin(t * Math.PI) * 12 - Math.pow(1 - t, 2) * 9;
            this.flourishPoints.push({ x, y, r: 1.9 + Math.sin(t * Math.PI) * 2.2, jump: i === 0 });
        }

        const heartSteps = 64;
        const hScale = this.isPrincess ? 1.38 : 1.45;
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

        if (this.isPrincess) {
            // Tiny flanking diamond stardust dots at the ends of the swash
            this.flourishPoints.push(
                { x: cx - swashHalfW - 22, y: sy - 11, r: 2.8, jump: true },
                { x: cx + swashHalfW + 22, y: sy - 11, r: 2.8, jump: true }
            );
            // Sample deterministic diamond-star glint anchors along the letters and swash
            const count = this.strokePoints.length;
            const desired = Math.min(12, Math.max(6, Math.floor(count / 240)));
            for (let g = 0; g < desired; g++) {
                const idx = Math.floor(((g + 0.5) / desired) * count);
                const pt = this.strokePoints[idx];
                if (pt) {
                    this.glintAnchors.push({
                        x: pt.x,
                        y: pt.y,
                        phase: g * 1.37 + 0.6,
                        speed: 1.9 + (g % 4) * 0.35,
                        size: 13 + (g % 3) * 4
                    });
                }
            }
            this.glintAnchors.push(
                { x: cx - swashHalfW - 22, y: sy - 11, phase: 1.1, speed: 2.2, size: 12 },
                { x: cx + swashHalfW + 22, y: sy - 11, phase: 3.4, speed: 2.2, size: 12 },
                { x: cx, y: sy - 4, phase: 2.7, speed: 2.0, size: 16 }
            );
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
            if (this.isPrincess) {
                // Rich 24K royal gold -> radiant gold -> warm champagne-gold (no harsh pink seam or magenta)
                const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 3.0 - 0.5);
                const centerWarmth = Math.exp(-Math.pow((u - 0.5) / 0.28, 2));
                const cGoldDeep = [235, 172, 42];
                const cGoldPure = [255, 212, 88];
                const cChampagne = [255, 234, 150];
                const baseGold = [
                    cGoldDeep[0] + (cGoldPure[0] - cGoldDeep[0]) * wave,
                    cGoldDeep[1] + (cGoldPure[1] - cGoldDeep[1]) * wave,
                    cGoldDeep[2] + (cGoldPure[2] - cGoldDeep[2]) * wave
                ];
                const strokeTint = isFlourish
                    ? lerpRgb([240, 182, 54], [255, 224, 122], wave)
                    : lerpRgb(baseGold, cChampagne, centerWarmth * 0.42);
                const glowColor = isFlourish
                    ? 'rgba(245, 180, 42, 0.90)'
                    : lerpRgba([242, 170, 34], [255, 214, 96], wave * 0.65 + centerWarmth * 0.25, 0.92);

                // Pass 1: Crisp dark-espresso contour shadow so gold stays razor-sharp over snow & firework reflections
                ictx.shadowBlur = 7;
                ictx.shadowColor = 'rgba(20, 8, 4, 0.78)';
                ictx.fillStyle = 'rgba(42, 18, 8, 0.72)';
                ictx.strokeStyle = 'rgba(42, 18, 8, 0.72)';
                if (prev && !pt.jump) {
                    ictx.lineWidth = pt.r * 2.38;
                    ictx.beginPath();
                    ictx.moveTo(prev.x, prev.y + 1.8);
                    ictx.lineTo(pt.x, pt.y + 1.8);
                    ictx.stroke();
                } else {
                    ictx.beginPath();
                    ictx.arc(pt.x, pt.y + 1.8, pt.r * 1.18, 0, Math.PI * 2);
                    ictx.fill();
                }

                // Pass 2: Luminous 24K royal gold body & warm amber aura
                ictx.shadowBlur = isFlourish ? 13 : 16;
                ictx.shadowColor = glowColor;
                ictx.fillStyle = strokeTint;
                ictx.strokeStyle = strokeTint;
                if (prev && !pt.jump) {
                    ictx.lineWidth = pt.r * 2.02;
                    ictx.beginPath();
                    ictx.moveTo(prev.x, prev.y);
                    ictx.lineTo(pt.x, pt.y);
                    ictx.stroke();
                } else {
                    ictx.beginPath();
                    ictx.arc(pt.x, pt.y, pt.r * 1.04, 0, Math.PI * 2);
                    ictx.fill();
                }

                // Pass 3: Offset ivory-gold specular ridge (catches moonlight & bloom threshold 0.68 cleanly)
                ictx.shadowBlur = 4;
                ictx.shadowColor = 'rgba(255, 224, 128, 0.92)';
                ictx.fillStyle = (i % 5 === 0) ? '#fffef4' : '#fff5cc';
                ictx.beginPath();
                ictx.arc(pt.x - 0.8, pt.y - 1.0, pt.r * 0.58, 0, Math.PI * 2);
                ictx.fill();
            } else {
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
            }

            if (emitSparks && i % (this.isPrincess ? 5 : 4) === 0) {
                if (this.texSparks.length > 160) this.texSparks.shift();
                const ang = Math.random() * Math.PI * 2;
                const sp = 25 + Math.random() * 85;
                const cols = this.isPrincess
                    ? ['#ffd166', '#ffe8a3', '#fff8dc', '#ffcad4', '#fbbf24']
                    : ['#fde047', '#ff6ec7', '#67e8f9', '#fff1f2'];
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
        const colors = this.isPrincess
            ? ['#ffd166', '#ffe8a3', '#fff7db', '#ffb3d1', '#ffd6e8', '#e9d5ff']
            : ['#ff4da6', '#fde047', '#67e8f9', '#c084fc', '#fff5f9'];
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
                color: colors[Math.floor(Math.random() * colors.length)],
                isStar: this.isPrincess && Math.random() < 0.45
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
        this.skyMesh.position.y = this._baseY + Math.sin(elapsed * 1.5) * (this.isPrincess ? 0.04 : 0.06);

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

        const idleFps = this.isPrincess ? 30 : 20;
        if (dirty3D || (this.isCompleted && Math.floor(elapsed * idleFps) !== Math.floor((elapsed - dt) * idleFps))) {
            const tctx = this.texCtx;
            tctx.clearRect(0, 0, TEX_W, TEX_H);

            if (this.lastDrawnIdx > 0) {
                tctx.save();
                tctx.globalAlpha = this.isCompleted
                    ? (this.isPrincess ? (0.93 + 0.06 * Math.sin(elapsed * 2.1)) : (0.86 + 0.08 * Math.sin(elapsed * 2.4)))
                    : (this.isPrincess ? 0.96 : 0.92);
                tctx.drawImage(this.inkCanvas, 0, 0);

                // Princess: traveling diagonal champagne-gold foil sheen across completed gilded strokes
                if (this.isPrincess && this.isCompleted) {
                    const cycle = (elapsed % 5.0) / 5.0;
                    if (cycle < 0.42) {
                        const sweep = cycle / 0.42;
                        const sx = -TEX_W * 0.22 + sweep * (TEX_W * 1.44);
                        const bandW = 280;
                        const grad = tctx.createLinearGradient(sx - bandW, 0, sx + bandW, TEX_H * 0.55);
                        grad.addColorStop(0.0, 'rgba(255, 250, 224, 0)');
                        grad.addColorStop(0.38, 'rgba(255, 232, 168, 0.28)');
                        grad.addColorStop(0.50, 'rgba(255, 254, 240, 0.62)');
                        grad.addColorStop(0.62, 'rgba(255, 224, 158, 0.24)');
                        grad.addColorStop(1.0, 'rgba(255, 250, 224, 0)');
                        tctx.globalCompositeOperation = 'source-atop';
                        tctx.globalAlpha = 1.0;
                        tctx.fillStyle = grad;
                        tctx.fillRect(0, 0, TEX_W, TEX_H);
                    }
                }
                tctx.restore();
            }

            if (activePenTip) {
                const rad = this.isPrincess ? 52 : 44;
                const g = tctx.createRadialGradient(activePenTip.x, activePenTip.y, 0, activePenTip.x, activePenTip.y, rad);
                g.addColorStop(0, 'rgba(255, 255, 245, 1)');
                g.addColorStop(0.3, 'rgba(253, 230, 138, 0.94)');
                g.addColorStop(0.65, this.isPrincess ? 'rgba(245, 184, 65, 0.42)' : 'rgba(255, 77, 166, 0.45)');
                g.addColorStop(1, this.isPrincess ? 'rgba(245, 184, 65, 0)' : 'rgba(255, 77, 166, 0)');
                tctx.fillStyle = g;
                tctx.beginPath();
                tctx.arc(activePenTip.x, activePenTip.y, rad, 0, Math.PI * 2);
                tctx.fill();
                if (this.isPrincess) {
                    drawFourPointStar(tctx, activePenTip.x, activePenTip.y, 34, 4.5, '#fffdf2', 0.92);
                }
            }

            // Princess: delicate twinkling 4-point diamond glints pinned to crown, letters & swash
            if (this.isPrincess && this.isCompleted && this.glintAnchors.length > 0) {
                for (let i = 0; i < this.glintAnchors.length; i++) {
                    const gl = this.glintAnchors[i];
                    const wave = Math.sin(elapsed * gl.speed + gl.phase);
                    if (wave <= 0.35) continue;
                    const k = (wave - 0.35) / 0.65;
                    const sparkle = k * k * k;
                    const outer = gl.size * (0.45 + 0.75 * sparkle);
                    drawFourPointStar(tctx, gl.x, gl.y, outer, outer * 0.16, '#fffdf2', 0.85 * sparkle);
                    drawFourPointStar(tctx, gl.x, gl.y, outer * 0.55, outer * 0.14, '#ffe08a', 0.65 * sparkle);
                }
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
            ctx.shadowBlur = 8;
            ctx.shadowColor = s.color;
            if (s.isStar) {
                const outer = s.size * (1.25 + 1.05 * alpha);
                drawFourPointStar(ctx, s.x, s.y, outer, outer * 0.24, s.color, alpha);
            } else {
                ctx.globalAlpha = alpha;
                ctx.fillStyle = s.color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }
}
