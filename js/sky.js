// ============================================================================
// Enchanted Rose-Twilight & Aurora Sky + Moon-Crossing Stardust Sleigh + Lanterns
//   1. Calibrated Linear-Light Starry Twilight Dome (Sapphire -> Royal Violet ->
//      Warm Rose-Twilight Horizon + Flowing Cyan/Sakura/Violet Aurora + Misty Peaks)
//   2. Clickable Crescent Moon + Magical Stardust Reindeer Sleigh Easter Egg
//      (glides across the Moon trailing 140 glittering champagne-pink sparks!)
//   3. 28 Distant Rising Warm-Gold & Peach-Rose Wishing Sky-Lanterns
//   4. 1,600 Soft Bokeh Stars + Wishing Shooting Stars
// ============================================================================

import * as THREE from 'three';

const SKY_DOME_VERT = /* glsl */ `
    varying vec3 vWorldDir;
    void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
    }
`;

const SKY_DOME_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uReveal;
    uniform float uSkyStyle;
    varying vec3 vWorldDir;

    float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
        );
    }

    float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p *= 2.03;
            a *= 0.5;
        }
        return v;
    }

    void main() {
        vec3 dir = normalize(vWorldDir);

        // 1. Calibrated Linear-Light Starry Winter Twilight
        vec3 zenithColRom  = vec3(0.012, 0.018, 0.062);
        vec3 midSkyColRom  = vec3(0.034, 0.020, 0.088);
        vec3 horizonColRom = vec3(0.105, 0.034, 0.088);
        vec3 nadirColRom   = vec3(0.028, 0.016, 0.058);
        vec3 zenithColNat  = vec3(0.006, 0.012, 0.048);
        vec3 midSkyColNat  = vec3(0.018, 0.034, 0.10);
        vec3 horizonColNat = vec3(0.05, 0.075, 0.14);
        vec3 nadirColNat   = vec3(0.012, 0.020, 0.045);
        vec3 zenithCol  = mix(zenithColRom, zenithColNat, uSkyStyle);
        vec3 midSkyCol  = mix(midSkyColRom, midSkyColNat, uSkyStyle);
        vec3 horizonCol = mix(horizonColRom, horizonColNat, uSkyStyle);
        vec3 nadirCol   = mix(nadirColRom, nadirColNat, uSkyStyle);

        vec3 sky = mix(horizonCol, midSkyCol, smoothstep(-0.02, 0.34, dir.y));
        sky = mix(sky, zenithCol, smoothstep(0.30, 0.88, dir.y));
        sky = mix(nadirCol, sky, smoothstep(-0.18, 0.01, dir.y));

        // 2. Soft Milky-Way / Nebula Clouds in upper sky
        vec2 nebUv = dir.xz / max(0.22, dir.y + 0.38);
        float neb = fbm(nebUv * 1.4 + vec2(uTime * 0.01, -uTime * 0.008));
        vec3 nebColRom = mix(vec3(0.025, 0.055, 0.12), vec3(0.11, 0.03, 0.085), sin(dir.x * 2.2) * 0.5 + 0.5);
        vec3 nebColNat = mix(vec3(0.018, 0.048, 0.11), vec3(0.04, 0.08, 0.16), sin(dir.x * 2.2) * 0.5 + 0.5);
        vec3 nebCol = mix(nebColRom, nebColNat, uSkyStyle);
        sky += nebCol * pow(neb, 2.1) * smoothstep(-0.04, 0.50, dir.y) * 0.65 * uReveal;

        // 3. Sculpted Nordic Silk-Harp Aurora Curtains (pleated vertical light rays + sharp luminous lower hem!)
        float auroraMask = smoothstep(0.04, 0.18, dir.y) * smoothstep(0.86, 0.36, dir.y) * smoothstep(0.38, -0.42, dir.z);
        if (auroraMask > 0.001) {
            float ax = atan(dir.x, -dir.z);
            float foldWave = fbm(vec2(ax * 3.4 + uTime * 0.05, uTime * 0.04));

            // Ribbon A: Lower sweeping Emerald-Cyan -> Sakura-Rose pleated silk curtain
            float baseA = 0.19 + 0.08 * sin(ax * 2.5 + uTime * 0.11) + 0.06 * foldWave;
            float hA = dir.y - baseA;
            // Asymmetric aurora profile: crisp bright bottom edge, tall feathery vertical fade upward!
            float curtainA = smoothstep(-0.028, 0.012, hA) * exp(-max(0.0, hA) * 7.2);
            float harpShaftsA = 0.38 + 0.62 * pow(0.5 + 0.5 * sin(ax * 42.0 + foldWave * 9.0 - uTime * 0.35), 2.0);

            // Ribbon B: Upper Violet -> Ice-Cyan secondary aurora arc
            float baseB = 0.34 + 0.07 * cos(ax * 3.1 - uTime * 0.09);
            float hB = dir.y - baseB;
            float curtainB = smoothstep(-0.032, 0.015, hB) * exp(-max(0.0, hB) * 8.0);
            float harpShaftsB = 0.42 + 0.58 * pow(0.5 + 0.5 * cos(ax * 34.0 - foldWave * 7.0 + uTime * 0.28), 2.0);

            vec3 colCyan   = vec3(0.06, 0.42, 0.44);
            vec3 colSakura = vec3(0.46, 0.10, 0.28);
            vec3 colViolet = vec3(0.24, 0.10, 0.45);
            vec3 colEmerald = vec3(0.05, 0.52, 0.38);
            vec3 colIce = vec3(0.12, 0.58, 0.72);

            vec3 colARom = mix(colCyan, colSakura, 0.5 + 0.5 * sin(ax * 2.2 + uTime * 0.14));
            colARom = mix(colARom, colViolet, clamp(hA * 5.5, 0.0, 1.0) * 0.65);
            vec3 colANat = mix(colEmerald, colIce, 0.5 + 0.5 * sin(ax * 2.0 + uTime * 0.12));
            colANat = mix(colANat, colViolet * vec3(0.85, 0.95, 1.05), clamp(hA * 4.8, 0.0, 1.0) * 0.42);
            vec3 colA = mix(colARom, colANat, uSkyStyle);

            vec3 auroraBRom = mix(colViolet, colCyan, 0.48);
            vec3 auroraBNat = mix(colViolet * 0.9, colIce, 0.55);
            vec3 aurora = colA * curtainA * harpShaftsA
                        + mix(auroraBRom, auroraBNat, uSkyStyle) * curtainB * harpShaftsB * 0.68;

            sky += aurora * auroraMask * 0.78 * uReveal;
        }

        // 4. Soft painterly distant snow-mountain silhouettes bathed in rose-lavender horizon mist
        vec2 circleCoord = vec2(dir.x, dir.z);
        float farPeak = 0.038 + 0.048 * fbm(circleCoord * 3.2 + vec2(1.7, 2.3));
        float nearRidge = 0.008 + 0.032 * fbm(circleCoord * 5.8 + vec2(4.1, -1.2));

        float centerClear = 1.0 - 0.38 * exp(-pow(dir.x * 3.5, 2.0)) * step(0.0, -dir.z);
        farPeak *= centerClear;
        nearRidge *= centerClear;

        float farMask = smoothstep(farPeak + 0.006, farPeak - 0.004, dir.y) * smoothstep(-0.08, -0.01, dir.y);
        vec3 farMtnColRom = mix(vec3(0.042, 0.022, 0.082), vec3(0.085, 0.038, 0.115), smoothstep(-0.01, farPeak, dir.y));
        vec3 farMtnColNat = mix(vec3(0.028, 0.034, 0.072), vec3(0.055, 0.072, 0.12), smoothstep(-0.01, farPeak, dir.y));
        sky = mix(sky, mix(farMtnColRom, farMtnColNat, uSkyStyle), farMask * 0.65 * uReveal);

        float nearMask = smoothstep(nearRidge + 0.004, nearRidge - 0.004, dir.y) * smoothstep(-0.08, -0.01, dir.y);
        vec3 nearMtnColRom = mix(vec3(0.032, 0.016, 0.065), vec3(0.062, 0.026, 0.090), smoothstep(-0.02, nearRidge, dir.y));
        vec3 nearMtnColNat = mix(vec3(0.022, 0.028, 0.058), vec3(0.048, 0.058, 0.095), smoothstep(-0.02, nearRidge, dir.y));
        sky = mix(sky, mix(nearMtnColRom, nearMtnColNat, uSkyStyle), nearMask * 0.72 * uReveal);

        float horizonMist = exp(-pow((dir.y + 0.005) * 14.0, 2.0));
        vec3 mistRom = vec3(0.095, 0.034, 0.088);
        vec3 mistNat = vec3(0.048, 0.062, 0.11);
        sky = mix(sky, mix(mistRom, mistNat, uSkyStyle) * mix(0.5, 1.0, uReveal), horizonMist * 0.62);

        float treeBackGlow = exp(-pow(dir.x * 2.4, 2.0)) * exp(-pow((dir.y - 0.05) * 4.8, 2.0)) * step(0.0, -dir.z);
        vec3 glowRom = vec3(0.075, 0.018, 0.052);
        vec3 glowNat = vec3(0.028, 0.042, 0.075);
        sky += mix(glowRom, glowNat, uSkyStyle) * treeBackGlow * uReveal;

        sky *= mix(0.48, 1.0, uReveal);
        gl_FragColor = vec4(sky, 1.0);
    }
`;

const LANTERN_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute float aPhase;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uOpacity;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        vColor = aColor;
        // Gentle warm candle-flame breathing
        float flicker = 0.80 + 0.20 * sin(uTime * 4.2 + aPhase * 12.0) * cos(uTime * 2.3 + aPhase * 7.0);
        vAlpha = uOpacity * flicker;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (0.92 + 0.14 * flicker) * uPixelRatio * (280.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const LANTERN_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        if (vAlpha <= 0.005) discard;
        // Slightly warm lantern-shaped vertical oval with bright candle heart + soft amber halo
        vec2 uv = (gl_PointCoord - vec2(0.5)) * vec2(2.15, 1.85);
        float d = length(uv);
        if (d > 1.0) discard;

        float candleHeart = exp(-pow(length(uv - vec2(0.0, 0.08)) * 2.8, 2.0));
        float halo = pow(max(0.0, 1.0 - d), 2.0) * 0.72;
        vec3 col = mix(vColor, vec3(1.25, 1.05, 0.75), candleHeart * 0.65);
        gl_FragColor = vec4(col, min(0.95, (candleHeart + halo) * vAlpha));
    }
`;

export class RomanticNightSky {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.skyStyle = options.skyPalette === 'natural' ? 1 : 0;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.meteorCooldown = 3.0;
        this.sleighCooldown = 18.5; // First magical sleigh pass right after calligraphy completes!

        this._buildSkyDome();
        this._buildCrescentMoon();
        this._buildDeepStarfield();
        this._buildMeteorPool();
        this._buildWishingLanterns();
        this._buildStardustSleigh();

        this.group.traverse((obj) => {
            if (obj !== this.group) obj.renderOrder = -12;
        });
    }

    _buildSkyDome() {
        const geo = new THREE.SphereGeometry(175, 64, 40);
        this.skyMat = new THREE.ShaderMaterial({
            vertexShader: SKY_DOME_VERT,
            fragmentShader: SKY_DOME_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uReveal: { value: 0.42 },
                uSkyStyle: { value: this.skyStyle }
            },
            side: THREE.BackSide,
            depthWrite: false
        });
        this.skyDome = new THREE.Mesh(geo, this.skyMat);
        this.skyDome.renderOrder = -10;
        this.group.add(this.skyDome);
    }

    _buildCrescentMoon() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        const glow = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
        glow.addColorStop(0, 'rgba(255, 248, 238, 0.62)');
        glow.addColorStop(0.34, 'rgba(255, 198, 228, 0.24)');
        glow.addColorStop(0.70, 'rgba(186, 230, 253, 0.08)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 256, 256);

        const moonCanvas = document.createElement('canvas');
        moonCanvas.width = 256;
        moonCanvas.height = 256;
        const mctx = moonCanvas.getContext('2d');
        mctx.fillStyle = '#fff9f0';
        mctx.beginPath();
        mctx.arc(128, 128, 30, 0, Math.PI * 2);
        mctx.fill();

        mctx.globalCompositeOperation = 'destination-out';
        mctx.beginPath();
        mctx.arc(141, 119, 26.5, 0, Math.PI * 2);
        mctx.fill();

        ctx.drawImage(moonCanvas, 0, 0);

        const tex = new THREE.CanvasTexture(canvas);
        this.moonMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        this.moonSprite = new THREE.Sprite(this.moonMat);
        this.moonSprite.position.set(-30, 24, -76);
        this.moonSprite.scale.set(20, 20, 1);
        this.group.add(this.moonSprite);
    }

    // 28 Distant Rising Warm-Gold & Peach-Rose Wishing Sky-Lanterns!
    _buildWishingLanterns() {
        const COUNT = 28;
        this.lanternCount = COUNT;
        this.lanternPos = new Float32Array(COUNT * 3);
        this.lanternBaseX = new Float32Array(COUNT);
        this.lanternSpeeds = new Float32Array(COUNT);
        this.lanternPhases = new Float32Array(COUNT);
        const sizes = new Float32Array(COUNT);
        const colors = new Float32Array(COUNT * 3);

        const cAmber = new THREE.Color('#ffb703');
        const cPeach = new THREE.Color('#fda4af');
        const cWarmGold = new THREE.Color('#fde68a');

        for (let i = 0; i < COUNT; i++) {
            this._respawnLantern(i, true);
            sizes[i] = 1.45 + Math.random() * 1.10;
            const pick = i % 3 === 0 ? cPeach : (i % 2 === 0 ? cAmber : cWarmGold);
            colors[i * 3] = pick.r;
            colors[i * 3 + 1] = pick.g;
            colors[i * 3 + 2] = pick.b;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.lanternPos, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(this.lanternPhases, 1));

        this.lanternMat = new THREE.ShaderMaterial({
            vertexShader: LANTERN_VERT,
            fragmentShader: LANTERN_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
                uOpacity: { value: 0.0 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.lanternPoints = new THREE.Points(geo, this.lanternMat);
        this.lanternPoints.frustumCulled = false;
        this.group.add(this.lanternPoints);
    }

    _respawnLantern(i, randomHeight = false) {
        // Place gracefully on left & right distant horizon flanks so center tree stays clean
        const side = (i % 2 === 0) ? -1 : 1;
        const bx = side * (16 + Math.random() * 44);
        const bz = -44 - Math.random() * 40;
        const by = randomHeight ? (-11.5 + Math.random() * 34) : (-12.0 - Math.random() * 3.0);

        this.lanternBaseX[i] = bx;
        this.lanternPos[i * 3] = bx;
        this.lanternPos[i * 3 + 1] = by;
        this.lanternPos[i * 3 + 2] = bz;
        this.lanternSpeeds[i] = 0.55 + Math.random() * 0.72;
        this.lanternPhases[i] = Math.random();
    }

    // High-Res Stardust Constellation Reindeer Sleigh + Live Sparkling Trail!
    _buildStardustSleigh() {
        const cw = 768, ch = 192;
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');

        // Luminous Champagne-Gold & Sakura-Pearl stardust silhouette (facing right ->)
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#ffd166';
        ctx.fillStyle = '#fff3d6';
        ctx.strokeStyle = '#fde68a';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Helper to draw a graceful leaping reindeer at (rx, ry, scale)
        const drawReindeer = (rx, ry, sc) => {
            ctx.save();
            ctx.translate(rx, ry);
            ctx.scale(sc, sc);

            // Body & arched neck
            ctx.beginPath();
            ctx.ellipse(0, 0, 26, 11, -0.14, 0, Math.PI * 2);
            ctx.fill();

            // Neck + Head
            ctx.beginPath();
            ctx.moveTo(16, -6);
            ctx.quadraticCurveTo(28, -22, 34, -30);
            ctx.lineTo(47, -27);
            ctx.quadraticCurveTo(44, -20, 32, -19);
            ctx.quadraticCurveTo(26, -8, 20, 2);
            ctx.closePath();
            ctx.fill();

            // Fluffy tail
            ctx.beginPath();
            ctx.ellipse(-27, -6, 6, 3.5, 0.45, 0, Math.PI * 2);
            ctx.fill();

            // Leaping front & hind legs
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(18, 6); ctx.quadraticCurveTo(32, 14, 42, 6);
            ctx.moveTo(12, 8); ctx.quadraticCurveTo(24, 20, 31, 18);
            ctx.moveTo(-16, 6); ctx.quadraticCurveTo(-30, 18, -42, 22);
            ctx.moveTo(-10, 8); ctx.quadraticCurveTo(-22, 22, -30, 27);
            ctx.stroke();

            // Branched golden antlers
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(35, -29); ctx.quadraticCurveTo(28, -45, 18, -50);
            ctx.moveTo(29, -39); ctx.lineTo(35, -48);
            ctx.moveTo(24, -44); ctx.lineTo(16, -41);
            ctx.stroke();

            ctx.restore();
        };

        // Ornate Victorian Sleigh on curved runners at left (x ~ 185, y ~ 108)
        ctx.save();
        ctx.translate(185, 108);
        // Sleigh hull
        ctx.beginPath();
        ctx.moveTo(-56, -24);
        ctx.quadraticCurveTo(-48, 12, -18, 14);
        ctx.lineTo(32, 14);
        ctx.quadraticCurveTo(54, 12, 62, -14);
        ctx.quadraticCurveTo(48, -6, 32, -4);
        ctx.lineTo(-22, -4);
        ctx.quadraticCurveTo(-40, -10, -56, -24);
        ctx.closePath();
        ctx.fill();

        // Gift sack & driver silhouette in sleigh
        ctx.beginPath();
        ctx.arc(-22, -15, 14, 0, Math.PI * 2);
        ctx.arc(8, -16, 10, 0, Math.PI * 2);
        ctx.arc(10, -30, 7, 0, Math.PI * 2);
        ctx.fill();

        // Curved golden runner blades
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(-62, 22);
        ctx.lineTo(48, 22);
        ctx.quadraticCurveTo(68, 22, 72, 6);
        ctx.moveTo(-32, 12); ctx.lineTo(-32, 22);
        ctx.moveTo(22, 12); ctx.lineTo(22, 22);
        ctx.stroke();
        ctx.restore();

        // Two galloping reindeer ahead of the sleigh
        drawReindeer(395, 96, 0.92);
        drawReindeer(545, 84, 0.96);

        // Glowing golden stardust harness reins connecting sleigh -> reindeer 1 -> reindeer 2
        ctx.lineWidth = 2.0;
        ctx.strokeStyle = 'rgba(255, 225, 150, 0.85)';
        ctx.beginPath();
        ctx.moveTo(238, 96);
        ctx.quadraticCurveTo(315, 106, 415, 82);
        ctx.quadraticCurveTo(480, 92, 568, 70);
        ctx.stroke();

        // Sprinkle sparkling star-dots along the silhouette for pure stardust magic!
        ctx.fillStyle = '#ffffff';
        for (let s = 0; s < 55; s++) {
            const sx = 125 + Math.random() * 475;
            const sy = 55 + Math.random() * 78;
            ctx.globalAlpha = 0.35 + Math.random() * 0.65;
            ctx.beginPath();
            ctx.arc(sx, sy, 1.0 + Math.random() * 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        const tex = new THREE.CanvasTexture(canvas);
        this.sleighMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.sleighSprite = new THREE.Sprite(this.sleighMat);
        this.sleighSprite.scale.set(15.5, 3.88, 1);
        this.sleighSprite.visible = false;
        this.group.add(this.sleighSprite);

        // 140 Live Glittering Golden-Pink Fairy Sparks trailing behind the sleigh!
        const TRAIL_COUNT = 140;
        this.sleighTrailPos = new Float32Array(TRAIL_COUNT * 3);
        this.sleighTrailVel = new Float32Array(TRAIL_COUNT * 3);
        this.sleighTrailAge = new Float32Array(TRAIL_COUNT);
        this.sleighTrailLife = new Float32Array(TRAIL_COUNT);
        const tSizes = new Float32Array(TRAIL_COUNT);
        const tCols = new Float32Array(TRAIL_COUNT * 3);
        const tPhases = new Float32Array(TRAIL_COUNT);

        const cGold = new THREE.Color('#fde047');
        const cSakura = new THREE.Color('#ff85c0');
        for (let i = 0; i < TRAIL_COUNT; i++) {
            this.sleighTrailAge[i] = 99;
            this.sleighTrailLife[i] = 1.0;
            this.sleighTrailPos[i * 3 + 1] = -999;
            tSizes[i] = 0.65 + Math.random() * 0.65;
            const c = i % 3 === 0 ? cSakura : cGold;
            tCols[i * 3] = c.r;
            tCols[i * 3 + 1] = c.g;
            tCols[i * 3 + 2] = c.b;
            tPhases[i] = Math.random();
        }
        this.sleighTrailCursor = 0;

        const tGeo = new THREE.BufferGeometry();
        tGeo.setAttribute('position', new THREE.BufferAttribute(this.sleighTrailPos, 3));
        tGeo.setAttribute('aSize', new THREE.BufferAttribute(tSizes, 1));
        tGeo.setAttribute('aColor', new THREE.BufferAttribute(tCols, 3));
        tGeo.setAttribute('aPhase', new THREE.BufferAttribute(tPhases, 1));

        this.sleighTrailMat = new THREE.ShaderMaterial({
            vertexShader: LANTERN_VERT,
            fragmentShader: LANTERN_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
                uOpacity: { value: 0.92 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.sleighTrailPoints = new THREE.Points(tGeo, this.sleighTrailMat);
        this.sleighTrailPoints.frustumCulled = false;
        this.group.add(this.sleighTrailPoints);

        this.sleighState = {
            active: false,
            age: 0,
            duration: 7.2
        };
    }

    // Summons the Stardust Reindeer Sleigh gliding right across the Crescent Moon!
    triggerMoonSleigh() {
        this.sleighState.active = true;
        this.sleighState.age = 0;
        this.sleighSprite.visible = true;
    }

    // Checks if user clicked near the Crescent Moon to trigger the Sleigh Easter Egg!
    handleMoonClick(clientX, clientY, camera) {
        const ndcX = (clientX / window.innerWidth) * 2 - 1;
        const ndcY = -(clientY / window.innerHeight) * 2 + 1;

        const moonProj = this.moonSprite.position.clone().project(camera);
        if (moonProj.z > 1.0) return false;

        const dist = Math.hypot(ndcX - moonProj.x, ndcY - moonProj.y);
        if (dist < 0.14) {
            this.triggerMoonSleigh();
            this.spawnWishingMeteor();
            return true;
        }
        return false;
    }

    _buildDeepStarfield() {
        const sCanvas = document.createElement('canvas');
        sCanvas.width = 64;
        sCanvas.height = 64;
        const sctx = sCanvas.getContext('2d');
        const g = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.32, 'rgba(255,235,246,0.75)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        sctx.fillStyle = g;
        sctx.fillRect(0, 0, 64, 64);
        const starTex = new THREE.CanvasTexture(sCanvas);

        const count = 1600;
        const pos = new Float32Array(count * 3);
        const cols = new Float32Array(count * 3);

        const palette = [
            new THREE.Color('#fce7f3'),
            new THREE.Color('#fef3c7'),
            new THREE.Color('#e0f2fe'),
            new THREE.Color('#ede9fe'),
            new THREE.Color('#ffffff')
        ];

        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(0.05 + Math.random() * 0.92);
            const r = 112 + Math.random() * 40;

            pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.cos(phi) - 2;
            pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

            const pick = palette[i % palette.length];
            const bright = 0.45 + Math.random() * 0.55;
            cols[i * 3] = pick.r * bright;
            cols[i * 3 + 1] = pick.g * bright;
            cols[i * 3 + 2] = pick.b * bright;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

        this.starsMat = new THREE.PointsMaterial({
            size: 1.35,
            map: starTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.starPoints = new THREE.Points(geo, this.starsMat);
        this.group.add(this.starPoints);
    }

    _buildMeteorPool() {
        this.meteorPool = [];
        const SEGMENTS = 26;

        for (let m = 0; m < 3; m++) {
            const positions = new Float32Array(SEGMENTS * 3);
            const colors = new Float32Array(SEGMENTS * 3);
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

            const mat = new THREE.LineBasicMaterial({
                vertexColors: true,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const line = new THREE.Line(geo, mat);
            line.visible = false;
            line.frustumCulled = false;

            const headMat = new THREE.SpriteMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const head = new THREE.Sprite(headMat);
            head.scale.set(1.15, 1.15, 1);
            head.visible = false;

            this.group.add(line);
            this.group.add(head);

            this.meteorPool.push({
                active: false,
                line,
                head,
                positions,
                colors,
                segments: SEGMENTS,
                x: 0, y: 0, z: -68,
                vx: 0, vy: 0,
                age: 0,
                life: 1.2,
                hueMode: m % 2
            });
        }
    }

    spawnWishingMeteor() {
        const slot = this.meteorPool.find(m => !m.active);
        if (!slot) return;

        const fromLeft = Math.random() < 0.55;
        slot.x = fromLeft ? (-52 - Math.random() * 18) : (52 + Math.random() * 18);
        slot.y = 24 + Math.random() * 18;
        slot.z = -62 - Math.random() * 16;

        const speed = 48 + Math.random() * 18;
        const angle = fromLeft ? (-0.30 - Math.random() * 0.16) : (Math.PI + 0.30 + Math.random() * 0.16);
        slot.vx = Math.cos(angle) * speed;
        slot.vy = Math.sin(angle) * speed;
        slot.age = 0;
        slot.life = 1.15 + Math.random() * 0.45;
        slot.hueMode = Math.random() < 0.5 ? 0 : 1;
        slot.active = true;
        slot.line.visible = true;
        slot.head.visible = true;

        for (let s = 0; s < slot.segments; s++) {
            slot.positions[s * 3] = slot.x;
            slot.positions[s * 3 + 1] = slot.y;
            slot.positions[s * 3 + 2] = slot.z;
        }
    }

    onResize() {
        const pr = Math.min(window.devicePixelRatio || 1, 2);
        if (this.lanternMat) this.lanternMat.uniforms.uPixelRatio.value = pr;
        if (this.sleighTrailMat) this.sleighTrailMat.uniforms.uPixelRatio.value = pr;
    }

    reset() {
        this.skyMat.uniforms.uReveal.value = 0.42;
        this.moonMat.opacity = 0.18;
        this.starsMat.opacity = 0.42;
        this.meteorCooldown = 3.2;
        this.sleighCooldown = 18.5;
        this.sleighState.active = false;
        this.sleighSprite.visible = false;
        this.meteorPool.forEach(m => {
            m.active = false;
            m.line.visible = false;
            m.head.visible = false;
        });
    }

    update(dt, elapsed, assembleTime) {
        const reveal = 0.46 + 0.54 * THREE.MathUtils.smoothstep(assembleTime, 1.2, 9.5);
        this.skyMat.uniforms.uTime.value = elapsed;
        this.skyMat.uniforms.uReveal.value = reveal;

        this.moonMat.opacity = THREE.MathUtils.smoothstep(assembleTime, 1.0, 8.5) * 0.90;
        this.starsMat.opacity = (0.44 + 0.48 * reveal) * (0.88 + 0.12 * Math.sin(elapsed * 1.5));
        this.starPoints.rotation.y = elapsed * 0.006;

        // 1. Update Distant Rising Warm-Gold Wishing Sky-Lanterns
        const lanternIntro = THREE.MathUtils.smoothstep(assembleTime, 6.0, 11.5);
        this.lanternMat.uniforms.uTime.value = elapsed;
        this.lanternMat.uniforms.uOpacity.value = lanternIntro * 0.82;
        if (lanternIntro > 0.01) {
            for (let i = 0; i < this.lanternCount; i++) {
                const i3 = i * 3;
                this.lanternPos[i3 + 1] += this.lanternSpeeds[i] * dt;
                this.lanternPos[i3] = this.lanternBaseX[i] + Math.sin(elapsed * 0.55 + this.lanternPhases[i] * 6.28) * 1.6;
                if (this.lanternPos[i3 + 1] > 28.0) {
                    this._respawnLantern(i, false);
                }
            }
            this.lanternPoints.geometry.attributes.position.needsUpdate = true;
        }

        // 2. Auto & Interactive Moon-Crossing Stardust Reindeer Sleigh!
        this.sleighCooldown -= dt;
        if (this.sleighCooldown <= 0 && !this.sleighState.active && assembleTime > 12.0) {
            this.sleighCooldown = 26.0 + Math.random() * 8.0;
            this.triggerMoonSleigh();
        }

        this.sleighTrailMat.uniforms.uTime.value = elapsed;
        if (this.sleighState.active) {
            this.sleighState.age += dt;
            const p = this.sleighState.age / this.sleighState.duration;
            if (p >= 1.0) {
                this.sleighState.active = false;
                this.sleighSprite.visible = false;
                this.sleighMat.opacity = 0;
            } else {
                // Graceful upward celestial arc passing right in front of the Crescent Moon (-30, 24, -76)!
                const sx = THREE.MathUtils.lerp(-48, 4, p);
                const sy = THREE.MathUtils.lerp(19.2, 27.5, p) + Math.sin(p * Math.PI) * 2.8;
                const sz = -72.0;
                this.sleighSprite.position.set(sx, sy, sz);
                this.sleighMat.rotation = 0.14 - p * 0.12;
                this.sleighMat.opacity = Math.sin(p * Math.PI) * 0.92;

                // Emit glittering champagne-pink stardust trail from sleigh runners!
                const TRAIL_COUNT = this.sleighTrailAge.length;
                for (let k = 0; k < 2; k++) {
                    const idx = this.sleighTrailCursor;
                    this.sleighTrailCursor = (this.sleighTrailCursor + 1) % TRAIL_COUNT;
                    this.sleighTrailPos[idx * 3] = sx - 3.5 + (Math.random() - 0.5) * 1.8;
                    this.sleighTrailPos[idx * 3 + 1] = sy - 0.5 + (Math.random() - 0.5) * 0.8;
                    this.sleighTrailPos[idx * 3 + 2] = sz + (Math.random() - 0.5) * 0.5;
                    this.sleighTrailVel[idx * 3] = -1.5 - Math.random() * 1.5;
                    this.sleighTrailVel[idx * 3 + 1] = -0.6 - Math.random() * 1.2;
                    this.sleighTrailVel[idx * 3 + 2] = 0;
                    this.sleighTrailAge[idx] = 0;
                    this.sleighTrailLife[idx] = 1.2 + Math.random() * 0.7;
                }
            }
        }

        let anySleighTrail = false;
        const TRAIL_COUNT = this.sleighTrailAge.length;
        for (let i = 0; i < TRAIL_COUNT; i++) {
            if (this.sleighTrailAge[i] >= this.sleighTrailLife[i]) {
                this.sleighTrailPos[i * 3 + 1] = -999;
                continue;
            }
            anySleighTrail = true;
            this.sleighTrailAge[i] += dt;
            this.sleighTrailPos[i * 3] += this.sleighTrailVel[i * 3] * dt;
            this.sleighTrailPos[i * 3 + 1] += this.sleighTrailVel[i * 3 + 1] * dt;
        }
        if (anySleighTrail) {
            this.sleighTrailPoints.geometry.attributes.position.needsUpdate = true;
        }

        // 3. Wishing Meteors
        if (assembleTime > 5.5) {
            this.meteorCooldown -= dt;
            if (this.meteorCooldown <= 0) {
                this.meteorCooldown = 3.8 + Math.random() * 4.2;
                this.spawnWishingMeteor();
            }
        }

        const cHead = new THREE.Color('#ffffff');
        const cPink = new THREE.Color('#ff7eb6');
        const cCyan = new THREE.Color('#67e8f9');
        const cGold = new THREE.Color('#fde68a');

        for (const m of this.meteorPool) {
            if (!m.active) continue;
            m.age += dt;
            if (m.age >= m.life) {
                m.active = false;
                m.line.visible = false;
                m.head.visible = false;
                continue;
            }

            m.x += m.vx * dt;
            m.y += m.vy * dt;
            m.vy -= 4.2 * dt;

            const env = Math.sin((m.age / m.life) * Math.PI);
            const tailSpan = 0.25;
            const midColor = m.hueMode === 0 ? cPink : cCyan;

            for (let s = 0; s < m.segments; s++) {
                const frac = s / (m.segments - 1);
                const backT = frac * tailSpan;
                m.positions[s * 3] = m.x - m.vx * backT;
                m.positions[s * 3 + 1] = m.y - m.vy * backT;
                m.positions[s * 3 + 2] = m.z;

                const fade = Math.pow(1 - frac, 1.75) * env * 1.45;
                const col = frac < 0.35 ? cHead.clone().lerp(midColor, frac / 0.35) : midColor.clone().lerp(cGold, (frac - 0.35) / 0.65);
                m.colors[s * 3] = col.r * fade;
                m.colors[s * 3 + 1] = col.g * fade;
                m.colors[s * 3 + 2] = col.b * fade;
            }

            m.line.geometry.attributes.position.needsUpdate = true;
            m.line.geometry.attributes.color.needsUpdate = true;
            m.line.material.opacity = env;

            m.head.position.set(m.x, m.y, m.z);
            m.head.material.opacity = env * 0.90;
        }
    }
}
