// ============================================================================
// Plush 3D Chrysanthemum-Plume Multi-Color Fireworks System (Zero-Whiteout!)
// Engineered specifically to defeat Windows ANGLE 1px line limits AND prevent
// additive center whiteout:
//   - Each radial spoke spawns a 7-bead velocity-dispersed plume (0.48v..1.0v)
//     along the exact same ray, forming lush, tapering, gravity-drooping
//     chrysanthemum petals (like real pyrotechnic shells!)
//   - Hollow inner expansion (min 0.48v) prevents center fireball blow-out,
//     preserving 100% rich Periwinkle-Violet, Ice-Cyan, Mint-Emerald, Gold,
//     Sakura-Rose, and 360° Rainbow hues!
// ============================================================================

import * as THREE from 'three';

const MAX_SPARKS = 24000;

const SPARK_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute vec3 aColorEnd;
    attribute float aAlpha;
    attribute float aProgress;
    attribute float aTwinkle;

    varying vec3 vColor;
    varying float vAlpha;
    uniform float uTime;
    uniform float uPixelRatio;

    void main() {
        vColor = mix(aColor, aColorEnd, smoothstep(0.12, 0.86, aProgress));
        vAlpha = aAlpha;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float flicker = 1.0;
        if (aTwinkle > 0.01) {
            flicker = 0.72 + 0.32 * sin(uTime * 22.0 + aTwinkle * 41.0);
        }
        gl_PointSize = max(0.0, aSize * flicker * uPixelRatio * (165.0 / max(1.0, -mvPosition.z)));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const SPARK_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        if (vAlpha <= 0.004) discard;
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv) * 2.0;
        if (d > 1.0) discard;

        float core = exp(-d * d * 5.0);
        float halo = pow(max(0.0, 1.0 - d), 2.1) * 0.65;
        // Bounded HDR (1.35x) under NormalBlending: glows softly in Bloom while NEVER turning white!
        vec3 col = vColor * (1.15 + core * 0.42);
        float alpha = min(0.92, (core + halo) * vAlpha * 0.85);
        gl_FragColor = vec4(col, alpha);
    }
`;

// Rich Jewel Firework Palettes: [tipHighlight, mainPetal, innerTail, secondaryAccent]
const DISNEY_PALETTES = [
    [new THREE.Color('#fff6c8'), new THREE.Color('#fbbf24'), new THREE.Color('#b45309'), new THREE.Color('#fffbeb')],
    [new THREE.Color('#ffffff'), new THREE.Color('#e2e8f0'), new THREE.Color('#94a3b8'), new THREE.Color('#fde68a')],
    [new THREE.Color('#dbeafe'), new THREE.Color('#2563eb'), new THREE.Color('#1e3a8a'), new THREE.Color('#93c5fd')],
    [new THREE.Color('#fecaca'), new THREE.Color('#dc2626'), new THREE.Color('#7f1d1d'), new THREE.Color('#fde68a')],
    [new THREE.Color('#d1fae5'), new THREE.Color('#059669'), new THREE.Color('#064e3b'), new THREE.Color('#fde68a')],
    [new THREE.Color('#ede9fe'), new THREE.Color('#7c3aed'), new THREE.Color('#4c1d95'), new THREE.Color('#ddd6fe')]
];

const PALETTES = [
    // 0: Iconic Nordic Periwinkle-Violet & Lavender-Ice Chrysanthemum (Reference Homage!)
    [new THREE.Color('#e9d5ff'), new THREE.Color('#a855f7'), new THREE.Color('#6366f1'), new THREE.Color('#67e8f9')],
    // 1: Aurora Emerald-Teal & Warm Champagne Gold
    [new THREE.Color('#fef3c7'), new THREE.Color('#34d399'), new THREE.Color('#0d9488'), new THREE.Color('#fbbf24')],
    // 2: Sky-Cyan -> Romantic Sakura Rose
    [new THREE.Color('#e0f2fe'), new THREE.Color('#38bdf8'), new THREE.Color('#f472b6'), new THREE.Color('#fde047')],
    // 3: Sunset Coral, Peach & Golden Amber
    [new THREE.Color('#fef9c3'), new THREE.Color('#fb7185'), new THREE.Color('#f59e0b'), new THREE.Color('#fda4af')],
    // 4: Royal Magenta, Orchid & Tiffany Cyan
    [new THREE.Color('#fae8ff'), new THREE.Color('#e879f9'), new THREE.Color('#8b5cf6'), new THREE.Color('#22d3ee')],
    // 5: Romantic True-Love Ruby Heart & Champagne Pearl
    [new THREE.Color('#ffe4e6'), new THREE.Color('#ff3d8b'), new THREE.Color('#db2777'), new THREE.Color('#fde68a')]
];

export class PinkFireworksSystem {
    constructor(scene, audioEngine = null, options = {}) {
        this.scene = scene;
        this.audio = audioEngine;
        this.style = options.style || 'classic';
        this.showDuration = this.style === 'disney' ? 8 : 4;
        this.openingStarted = false;
        this.momentousChapters = this.style === 'disney'
            ? [{ t: 0, label: '星梦齐放' }]
            : [];

        this.rockets = [];
        this.scheduledVolley = [];
        this.ambientEnabled = false;
        this.ambientIntensity = 1.0;
        this.ambientCooldown = 1.35;

        this.cursor = 0;
        this.positions = new Float32Array(MAX_SPARKS * 3);
        this.velocities = new Float32Array(MAX_SPARKS * 3);
        this.colors = new Float32Array(MAX_SPARKS * 3);
        this.colorsEnd = new Float32Array(MAX_SPARKS * 3);
        this.sizes = new Float32Array(MAX_SPARKS);
        this.alphas = new Float32Array(MAX_SPARKS);
        this.progressArr = new Float32Array(MAX_SPARKS);
        this.ages = new Float32Array(MAX_SPARKS);
        this.lifetimes = new Float32Array(MAX_SPARKS);
        this.drags = new Float32Array(MAX_SPARKS);
        this.gravities = new Float32Array(MAX_SPARKS);
        this.twinkles = new Float32Array(MAX_SPARKS);

        for (let i = 0; i < MAX_SPARKS; i++) {
            this.ages[i] = 999;
            this.lifetimes[i] = 1;
            this.alphas[i] = 0;
            this.sizes[i] = 0;
        }

        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setAttribute('aColorEnd', new THREE.BufferAttribute(this.colorsEnd, 3));
        this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
        this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
        this.geometry.setAttribute('aProgress', new THREE.BufferAttribute(this.progressArr, 1));
        this.geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(this.twinkles, 1));
        this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, -20), 220);

        this.material = new THREE.ShaderMaterial({
            vertexShader: SPARK_VERT,
            fragmentShader: SPARK_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.points = new THREE.Points(this.geometry, this.material);
        this.points.frustumCulled = false;
        this.scene.add(this.points);

        // Dynamic Pyrotechnic PointLight Pool (illuminates 3D metallic ornaments, ribbons & gifts on burst!)
        this.burstLightCursor = 0;
        this.burstLights = [];
        this.ambientFlashColor = new THREE.Color(0, 0, 0);
        for (let l = 0; l < 4; l++) {
            const light = new THREE.PointLight(0xffffff, 0, 68, 1.55);
            this.scene.add(light);
            this.burstLights.push({
                light,
                age: 99,
                life: 1.8,
                peakIntensity: 0,
                baseColor: new THREE.Color(0xffffff)
            });
        }
    }

    onResize() {
        this.material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    }

    clearAll() {
        this.rockets.length = 0;
        this.scheduledVolley.length = 0;
        this.ambientEnabled = false;
        this.openingStarted = false;
        for (let i = 0; i < MAX_SPARKS; i++) {
            this.ages[i] = 999;
            this.alphas[i] = 0;
            this.sizes[i] = 0;
        }
        if (this.burstLights) {
            this.burstLights.forEach(bl => {
                bl.age = 99;
                bl.light.intensity = 0;
            });
            this.ambientFlashColor.setRGB(0, 0, 0);
        }
        this.geometry.attributes.aAlpha.needsUpdate = true;
        this.geometry.attributes.aSize.needsUpdate = true;
    }

    _spawnSpark(x, y, z, vx, vy, vz, colorStart, colorEnd, size, life, drag = 0.954, gravity = 2.8, twinkle = 0, peakAlpha = 1.0) {
        const i = this.cursor;
        this.cursor = (this.cursor + 1) % MAX_SPARKS;

        const i3 = i * 3;
        this.positions[i3] = x;
        this.positions[i3 + 1] = y;
        this.positions[i3 + 2] = z;

        this.velocities[i3] = vx;
        this.velocities[i3 + 1] = vy;
        this.velocities[i3 + 2] = vz;

        this.colors[i3] = colorStart.r * peakAlpha;
        this.colors[i3 + 1] = colorStart.g * peakAlpha;
        this.colors[i3 + 2] = colorStart.b * peakAlpha;

        const cEnd = colorEnd || colorStart;
        this.colorsEnd[i3] = cEnd.r * peakAlpha;
        this.colorsEnd[i3 + 1] = cEnd.g * peakAlpha;
        this.colorsEnd[i3 + 2] = cEnd.b * peakAlpha;

        this.sizes[i] = size;
        this.alphas[i] = 1.0;
        this.progressArr[i] = 0.0;
        this.ages[i] = 0;
        this.lifetimes[i] = life;
        this.drags[i] = drag;
        this.gravities[i] = gravity;
        this.twinkles[i] = twinkle;
    }

    // Spawns a plush 11-bead radial chrysanthemum petal streak along direction (dx, dy, dz)!
    _spawnPlumeSpoke(x, y, z, dx, dy, dz, maxSpeed, cTip, cMid, cTail, sizeScale, baseLife, gravity = 2.5) {
        const BEADS = 11;
        const cStart = new THREE.Color();
        const cEnd = new THREE.Color();

        for (let b = 0; b < BEADS; b++) {
            const frac = b / (BEADS - 1); // 0 = bright outer tip, 1 = inner radial stem
            const velScale = 1.0 - frac * 0.68; // Spans 0.32v .. 1.00v -> long continuous radial chrysanthemum streak!
            const vx = dx * maxSpeed * velScale;
            const vy = dy * maxSpeed * velScale;
            const vz = dz * maxSpeed * velScale;

            if (frac < 0.25) {
                cStart.copy(cTip).lerp(cMid, frac / 0.25);
                cEnd.copy(cMid);
            } else {
                cStart.copy(cMid).lerp(cTail, (frac - 0.25) / 0.75);
                cEnd.copy(cTail);
            }

            const beadSize = (1.85 - frac * 0.95) * sizeScale;
            const beadFade = 1.0 - frac * 0.45;
            const beadLife = baseLife * (1.0 - frac * 0.12);
            const tw = b === 0 ? (0.4 + Math.random() * 0.6) : 0.0;

            this._spawnSpark(
                x, y, z, vx, vy, vz,
                cStart, cEnd,
                beadSize, beadLife,
                0.952, gravity, tw, beadFade
            );
        }
    }

    // Six beads per spoke so a Disney willow stays inside the spark budget.
    _spawnLightSpoke(x, y, z, dx, dy, dz, maxSpeed, cTip, cMid, cTail, sizeScale, baseLife, gravity, drag = 0.978) {
        const BEADS = 6;
        const cStart = new THREE.Color();
        const cEnd = new THREE.Color();
        for (let b = 0; b < BEADS; b++) {
            const frac = b / (BEADS - 1);
            const velScale = 1.0 - frac * 0.62;
            if (frac < 0.3) {
                cStart.copy(cTip).lerp(cMid, frac / 0.3);
                cEnd.copy(cMid);
            } else {
                cStart.copy(cMid).lerp(cTail, (frac - 0.3) / 0.7);
                cEnd.copy(cTail);
            }
            this._spawnSpark(
                x, y, z,
                dx * maxSpeed * velScale,
                dy * maxSpeed * velScale,
                dz * maxSpeed * velScale,
                cStart, cEnd,
                (2.35 - frac * 0.85) * sizeScale,
                baseLife * (1.0 - frac * 0.1),
                drag, gravity,
                b === 0 ? 0.55 + Math.random() * 0.4 : 0.15,
                1.0 - frac * 0.35
            );
        }
    }

    _spawnDisneyCurtain(x, y, z, scale, palette, palm) {
        const spokes = Math.floor((palm ? 64 : 96) * Math.min(scale, 1.35));
        const gravity = palm ? 8.2 : 7.0;
        const life = palm ? 2.8 : 3.15;
        for (let i = 0; i < spokes; i++) {
            let dx, dy, dz;
            if (palm) {
                const ph = (i / spokes) * 1.15;
                const th = i * 2.399963;
                dx = Math.sin(ph) * Math.cos(th);
                dy = Math.cos(ph);
                dz = Math.sin(ph) * Math.sin(th);
            } else {
                const u = (i + 0.5) / spokes;
                const ph = Math.acos(1 - 2 * u);
                const th = i * 2.399963;
                dx = Math.sin(ph) * Math.cos(th);
                dy = Math.cos(ph);
                dz = Math.sin(ph) * Math.sin(th);
            }
            this._spawnLightSpoke(
                x, y, z, dx, dy, dz,
                (palm ? 16.5 : 15.4) * scale,
                palette[0], palette[1], palette[2],
                scale, life, gravity, 0.99
            );
        }
        if (!palm) {
            for (let g = 0; g < 36; g++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.6 + Math.random() * 2.4;
                this._spawnSpark(
                    x, y, z,
                    Math.cos(ang) * spd,
                    (Math.random() - 0.2) * spd,
                    Math.sin(ang) * spd * 0.6,
                    palette[0], palette[2],
                    1.1 * scale, 3.4,
                    0.99, 5.2, 0.8, 0.7
                );
            }
        }
    }

    _spawnDisneyPeony(x, y, z, scale, palette) {
        const spokes = Math.floor(108 * Math.min(scale, 1.3));
        for (let i = 0; i < spokes; i++) {
            const u = (i + 0.5) / spokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963;
            this._spawnLightSpoke(
                x, y, z,
                Math.sin(ph) * Math.cos(th),
                Math.cos(ph),
                Math.sin(ph) * Math.sin(th),
                16.8 * scale,
                palette[0], palette[1], palette[2],
                scale, 3.1, 1.15, 0.99
            );
        }
    }

    launchRocket({
        startX = (Math.random() - 0.5) * 44,
        startY = -13.5,
        startZ = -20 - Math.random() * 12,
        targetX = null,
        targetY = 9 + Math.random() * 11,
        targetZ = null,
        type = 'PEONY',
        scale = 1.0,
        paletteIdx = Math.floor(Math.random() * PALETTES.length),
        silent = false,
        duration = null
    } = {}) {
        const tx = targetX !== null ? targetX : startX + (Math.random() - 0.5) * 4.5;
        const tz = targetZ !== null ? targetZ : startZ;
        const flightDuration = duration != null ? duration : (0.80 + Math.random() * 0.24);
        const table = this.style === 'disney' ? DISNEY_PALETTES : PALETTES;
        const pal = table[paletteIdx % table.length];

        this.rockets.push({
            sx: startX, sy: startY, sz: startZ,
            tx, ty: targetY, tz,
            x: startX, y: startY, z: startZ,
            age: 0,
            duration: flightDuration,
            wobbleSeed: Math.random() * Math.PI * 2,
            type,
            scale,
            palette: pal,
            silent
        });

        if (!silent && this.audio) {
            this.audio.playFireworkLaunch();
        }
    }

    chapterAt(showTime) {
        const chapters = this.momentousChapters;
        if (!chapters || chapters.length === 0) return '';
        let label = chapters[0].label;
        for (let i = 0; i < chapters.length; i++) {
            if (showTime >= chapters[i].t) label = chapters[i].label;
        }
        return label;
    }

    _queueSkyShell(delay, x, y, z, type, scale, paletteIdx) {
        this.scheduledVolley.push({
            timer: delay,
            opts: {
                startX: x * 0.55,
                startY: -12.2,
                startZ: 7,
                targetX: x,
                targetY: y,
                targetZ: z,
                type,
                scale,
                paletteIdx
            }
        });
    }

    _queueInstant(delay, x, y, z, type, scale) {
        this.scheduledVolley.push({
            timer: delay,
            opts: {
                startX: x,
                startY: y,
                startZ: z,
                targetX: x,
                targetY: y,
                targetZ: z,
                type,
                scale,
                paletteIdx: 0,
                duration: 0.05
            }
        });
    }

    _spawnRisingComet(x, y, z, dx, dy, dz, speed, scale, tint = 'gold') {
        const head = new THREE.Color(tint === 'white' ? '#fffef8' : '#fff6d0');
        const mid = new THREE.Color(tint === 'white' ? '#ffe9a8' : '#ffbf3a');
        const tail = new THREE.Color(tint === 'white' ? '#f0a04a' : '#ff7a18');
        const accents = [new THREE.Color('#ff3b3b'), new THREE.Color('#3dff7a'), new THREE.Color('#7af6ff')];
        const beads = 40;
        for (let b = 0; b < beads; b++) {
            const frac = b / (beads - 1);
            const vel = speed * (1 - frac * 0.62);
            const wobble = (1 - frac) * 0.22;
            this._spawnSpark(
                x, y, z,
                dx * vel + (Math.random() - 0.5) * wobble,
                dy * vel,
                dz * vel + (Math.random() - 0.5) * wobble,
                frac < 0.22 ? head : mid,
                frac < 0.22 ? mid : tail,
                (6.4 - frac * 3.6) * scale,
                2.7 - frac * 0.45,
                0.994,
                1.15,
                b < 2 ? 0.85 : 0.15,
                1 - frac * 0.22
            );
        }
        for (let k = 0; k < 3; k++) {
            this._spawnSpark(
                x, y, z,
                dx * speed * (0.86 + k * 0.04),
                dy * speed * (0.9 + k * 0.02),
                dz * speed * 0.5,
                accents[k], mid,
                2.3 * scale, 1.7, 0.99, 1.4, 0.9, 1
            );
        }
    }

    _spawnCastleFan(x, y, z, scale) {
        const count = Math.max(8, Math.round(13 * scale));
        for (let i = 0; i < count; i++) {
            const t = count === 1 ? 0.5 : i / (count - 1);
            const ang = -1.12 + t * 2.24;
            this._spawnRisingComet(
                x, y, z,
                Math.sin(ang),
                Math.cos(ang),
                -0.06,
                15.5 + (i % 4) * 1.1,
                scale,
                i % 4 === 0 ? 'white' : 'gold'
            );
        }
    }

    _spawnBouquet(x, y, z, scale) {
        const count = Math.max(5, Math.round(7 * scale));
        for (let i = 0; i < count; i++) {
            const t = count === 1 ? 0.5 : i / (count - 1);
            const ang = -0.34 + t * 0.68;
            this._spawnRisingComet(
                x, y, z,
                Math.sin(ang) * 0.55,
                Math.cos(ang),
                -0.04,
                18 + (i % 3),
                scale,
                'white'
            );
        }
    }

    _spawnWillowWall(scale) {
        const cols = Math.max(18, Math.round(34 * Math.min(scale, 1.3)));
        const head = new THREE.Color('#fff8e8');
        const gold = new THREE.Color('#ffd56a');
        const deep = new THREE.Color('#ff9a2e');
        for (let i = 0; i < cols; i++) {
            const t = i / (cols - 1);
            const x = -21 + t * 42;
            const y = 14.2 + (i % 5) * 0.35;
            const z = -2.5;
            const outward = Math.sign(x || 1) * (0.35 + Math.abs(x) * 0.02);
            const beads = Math.abs(x) > 11 ? 20 : 14;
            for (let b = 0; b < beads; b++) {
                const frac = b / (beads - 1);
                this._spawnSpark(
                    x, y, z,
                    outward * (0.35 + frac * 1.1),
                    8.5 - frac * 6.2,
                    (Math.random() - 0.5) * 0.4,
                    frac < 0.2 ? head : gold,
                    deep,
                    (5.8 - frac * 2.8) * scale,
                    3.4 - frac * 0.3,
                    0.992,
                    8.4,
                    b === 0 ? 0.7 : 0.1,
                    1 - frac * 0.18
                );
            }
        }
    }

    _queueGroundBurst(delay, x, y, type, scale, paletteIdx, z = -4) {
        this.scheduledVolley.push({
            timer: delay,
            opts: {
                startX: x,
                startY: -12.0,
                startZ: 6.5,
                targetX: x * 0.82,
                targetY: y,
                targetZ: z,
                type,
                scale,
                paletteIdx
            }
        });
    }

    startOpeningShow() {
        if (this.style !== 'disney' || this.openingStarted) return;
        this.openingStarted = true;
        const q = (delay, x, y, type, scale, paletteIdx, z = -4) => {
            this._queueGroundBurst(delay, x, y, type, scale, paletteIdx, z);
        };
        q(0.2, -15, 11.4, 'PEONY', 1.02, 2);
        q(1.7, 15, 12.2, 'WILLOW', 1.08, 0);
        q(3.2, -16, 12.8, 'PALM', 1.05, 1);
        q(4.6, 0, 13.2, 'HEART', 1.08, 3, -2);
        q(6.0, 14, 11.6, 'PEONY', 1.0, 4);
        q(7.4, -12, 12.6, 'CROWN', 1.02, 5);
        q(8.8, 11, 11.8, 'PEONY', 0.98, 0);
    }

    _scheduleSyncedFinale() {
        const q = (delay, x, y, type, scale, paletteIdx, z = -4) => {
            this._queueGroundBurst(delay, x, y, type, scale, paletteIdx, z);
        };
        q(0.00, -16, 12.4, 'WILLOW', 1.22, 0);
        q(0.04, 16, 12.5, 'WILLOW', 1.22, 0);
        q(0.08, -12, 11.2, 'PEONY', 1.12, 2);
        q(0.12, 12, 11.3, 'PEONY', 1.12, 3);
        q(0.18, -18, 13.2, 'PALM', 1.12, 1);
        q(0.22, 18, 13.3, 'PALM', 1.12, 4);
        q(0.28, 0, 13.6, 'HEART', 1.18, 3, -2);
        q(0.34, -8, 12.8, 'CROWN', 1.08, 5);
        q(0.40, 8, 12.6, 'PEONY', 1.05, 0);
    }

    triggerGrandVolley() {
        if (this.style === 'disney') {
            this._scheduleSyncedFinale();
            return;
        }
        const plan = [
            // Right Periwinkle-Violet Chrysanthemum (Reference Homage!) + Left 360° Rainbow Chrysanthemum
            { delay: 0.00, startX:  18, targetX:  16.5, targetY: 11.2, startZ: -19, type: 'PEONY',   scale: 1.15, paletteIdx: 0 },
            { delay: 0.20, startX: -18, targetX: -16.5, targetY: 11.0, startZ: -19, type: 'RAINBOW', scale: 1.15, paletteIdx: 1 },
            // Upper Flanks: Cyan-Sakura Dahlia & Royal Magenta Saturn Crown
            { delay: 0.52, startX: -24, targetX: -22.0, targetY: 15.5, startZ: -22, type: 'PEONY',   scale: 1.10, paletteIdx: 2 },
            { delay: 0.68, startX:  24, targetX:  22.0, targetY: 15.8, startZ: -22, type: 'CROWN',   scale: 1.10, paletteIdx: 4 },
            // High Sky Romantic Ruby Heart & Sunset Coral-Gold Chrysanthemum
            { delay: 0.98, startX: -11, targetX: -10.5, targetY: 18.0, startZ: -21, type: 'HEART',   scale: 1.18, paletteIdx: 5 },
            { delay: 1.20, startX:  12, targetX:  11.5, targetY: 17.8, startZ: -21, type: 'PEONY',   scale: 1.12, paletteIdx: 3 }
        ];
        plan.forEach(item => this.scheduledVolley.push({ timer: item.delay, opts: item }));
    }

    launchInteractiveAt(x, y, z = -19, preferHeart = false) {
        const clampedY = Math.max(4, Math.min(22, y));
        const clampedX = Math.max(-32, Math.min(32, x));
        let type;
        let paletteIdx;
        if (this.style === 'disney') {
            const roll = Math.random();
            type = preferHeart ? 'HEART' : (roll < 0.42 ? 'WILLOW' : roll < 0.74 ? 'PEONY' : 'PALM');
            paletteIdx = Math.floor(Math.random() * DISNEY_PALETTES.length);
        } else {
            const types = ['PEONY', 'RAINBOW', 'HEART', 'CROWN'];
            type = preferHeart
                ? (Math.random() < 0.55 ? 'HEART' : types[Math.floor(Math.random() * types.length)])
                : types[Math.floor(Math.random() * types.length)];
            paletteIdx = Math.floor(Math.random() * PALETTES.length);
        }

        this.launchRocket({
            startX: clampedX * 0.78,
            startY: -13.5,
            startZ: z,
            targetX: clampedX,
            targetY: clampedY,
            targetZ: z,
            type,
            scale: this.style === 'disney' ? 1.22 : 1.12,
            paletteIdx
        });
    }

    _explodeRocket(r) {
        if (!r.silent && this.audio) {
            this.audio.playFireworkBurst(r.scale);
        }

        const { x, y, z, palette, scale, type } = r;

        // Trigger Dynamic Pyrotechnic PointLight to cast colored shimmer onto tree baubles, gifts & lake!
        if (this.burstLights && this.burstLights.length > 0) {
            const slot = this.burstLights[this.burstLightCursor];
            this.burstLightCursor = (this.burstLightCursor + 1) % this.burstLights.length;
            const flashCol = type === 'RAINBOW' ? new THREE.Color('#c084fc') : palette[1];
            slot.baseColor.copy(flashCol);
            slot.light.color.copy(flashCol);
            slot.light.position.set(x * 0.62, y * 0.82, z * 0.42 + 5.5);
            slot.peakIntensity = 220 * scale;
            slot.light.intensity = slot.peakIntensity;
            slot.age = 0;
            slot.life = 1.85;
        }

        if (type === 'FAN') {
            this._spawnCastleFan(x, y, z, scale);
            return;
        }
        if (type === 'BOUQUET') {
            this._spawnBouquet(x, y, z, scale);
            return;
        }
        if (type === 'CURTAIN') {
            this._spawnWillowWall(scale);
            return;
        }
        if (type === 'COMET') {
            this._spawnRisingComet(x, y, z, (Math.random() - 0.5) * 0.7, 0.92, -0.05, 16, scale, 'gold');
            return;
        }
        if (this.style === 'disney' && (type === 'WILLOW' || type === 'PALM')) {
            this._spawnDisneyCurtain(x, y, z, scale, palette, type === 'PALM');
            return;
        }
        if (this.style === 'disney' && type === 'PEONY') {
            this._spawnDisneyPeony(x, y, z, scale, palette);
            return;
        }

        if (type === 'RAINBOW') {
            // 360° Full-Spectrum Plush Chrysanthemum!
            const spokes = Math.floor(150 * scale);
            const cTip = new THREE.Color('#fffbeb');
            const cMid = new THREE.Color();
            const cTail = new THREE.Color();

            for (let i = 0; i < spokes; i++) {
                const u = (i + Math.random() * 0.45) / spokes;
                const ph = Math.acos(1 - 2 * u);
                const th = i * 2.399963 + (Math.random() - 0.5) * 0.06;
                const dx = Math.sin(ph) * Math.cos(th);
                const dy = Math.sin(ph) * Math.sin(th);
                const dz = Math.cos(ph);

                const hue = (th / (Math.PI * 2) + 1.0) % 1.0;
                cMid.setHSL(hue, 0.90, 0.62);
                cTail.setHSL((hue + 0.08) % 1.0, 0.88, 0.44);

                this._spawnPlumeSpoke(
                    x, y, z, dx, dy, dz,
                    (13.2 + Math.random() * 1.8) * scale,
                    cTip, cMid, cTail,
                    scale, 2.05 + Math.random() * 0.35, 2.4
                );
            }
        } else if (type === 'HEART') {
            // Plush 3D Parametric Heart Plumes!
            const spokes = Math.floor(110 * scale);
            const tiltZ = (Math.random() - 0.5) * 0.18;
            const cosT = Math.cos(tiltZ), sinT = Math.sin(tiltZ);

            for (let i = 0; i < spokes; i++) {
                const t = (i / spokes) * Math.PI * 2;
                const hx = 16 * Math.pow(Math.sin(t), 3) / 16.0;
                const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16.0;

                const dx = hx * cosT - hy * sinT;
                const dy = hx * sinT + hy * cosT;
                const dz = (Math.random() - 0.5) * 0.16;

                this._spawnPlumeSpoke(
                    x, y, z, dx, dy, dz,
                    13.5 * scale,
                    palette[0], palette[1], palette[2],
                    scale * 1.05, 2.15 + Math.random() * 0.3, 1.55
                );
            }
        } else if (type === 'CROWN') {
            // Golden/Cyan Saturn Ring + Jewel Chrysanthemum Core
            const ringSpokes = Math.floor(72 * scale);
            const tiltX = 0.52 + (Math.random() - 0.5) * 0.28;
            const tiltZ = (Math.random() - 0.5) * 0.42;
            const euler = new THREE.Euler(tiltX, 0, tiltZ);
            const v = new THREE.Vector3();

            for (let i = 0; i < ringSpokes; i++) {
                const ang = (i / ringSpokes) * Math.PI * 2;
                v.set(Math.cos(ang), 0, Math.sin(ang)).applyEuler(euler);
                this._spawnPlumeSpoke(
                    x, y, z, v.x, v.y, v.z,
                    (14.6 + Math.random() * 0.9) * scale,
                    palette[0], palette[3], palette[1],
                    scale, 2.0 + Math.random() * 0.35, 1.9
                );
            }

            const innerSpokes = Math.floor(85 * scale);
            for (let i = 0; i < innerSpokes; i++) {
                const u = (i + 0.5) / innerSpokes;
                const ph = Math.acos(1 - 2 * u);
                const th = i * 2.399963;
                this._spawnPlumeSpoke(
                    x, y, z,
                    Math.sin(ph) * Math.cos(th),
                    Math.sin(ph) * Math.sin(th),
                    Math.cos(ph),
                    (9.5 + Math.random() * 1.6) * scale,
                    palette[0], palette[1], palette[2],
                    scale * 0.92, 1.9 + Math.random() * 0.35, 2.3
                );
            }
        } else {
            // Iconic Plush Radial Chrysanthemum (exact lush petal look of the reference purple firework!)
            const outerSpokes = Math.floor(155 * scale);
            for (let i = 0; i < outerSpokes; i++) {
                const u = (i + Math.random() * 0.45) / outerSpokes;
                const ph = Math.acos(1 - 2 * u);
                const th = i * 2.399963 + (Math.random() - 0.5) * 0.06;
                const dx = Math.sin(ph) * Math.cos(th);
                const dy = Math.sin(ph) * Math.sin(th);
                const dz = Math.cos(ph);

                this._spawnPlumeSpoke(
                    x, y, z, dx, dy, dz,
                    (13.2 + Math.random() * 1.9) * scale,
                    palette[0], palette[1], palette[2],
                    scale, 2.08 + Math.random() * 0.38, 2.45
                );
            }
        }
    }

    update(dt, elapsed) {
        this.material.uniforms.uTime.value = elapsed;

        for (let i = this.scheduledVolley.length - 1; i >= 0; i--) {
            const item = this.scheduledVolley[i];
            item.timer -= dt;
            if (item.timer <= 0) {
                this.launchRocket(item.opts);
                this.scheduledVolley.splice(i, 1);
            }
        }

        if (this.ambientEnabled && this.ambientIntensity > 0.05) {
            this.ambientCooldown -= dt * this.ambientIntensity;
            if (this.ambientCooldown <= 0) {
                this.ambientCooldown = 1.45 + Math.random() * 1.50;
                const side = Math.random() < 0.5 ? -1 : 1;
                const startX = side * (12.5 + Math.random() * 16.5);
                const startZ = -19 - Math.random() * 12;
                const targetY = 8.5 + Math.random() * 10.5;
                const disney = this.style === 'disney';
                const types = disney ? ['WILLOW', 'PEONY', 'PALM', 'HEART', 'CROWN'] : ['PEONY', 'RAINBOW', 'HEART', 'CROWN'];
                const type = types[Math.floor(Math.random() * types.length)];
                this.launchRocket({
                    startX,
                    startY: -13.5,
                    startZ,
                    targetX: startX + (Math.random() - 0.5) * 3.5,
                    targetY,
                    targetZ: startZ,
                    type,
                    scale: disney ? (0.72 + Math.random() * 0.16) : (0.92 + Math.random() * 0.26),
                    paletteIdx: Math.floor(Math.random() * (disney ? DISNEY_PALETTES.length : PALETTES.length)),
                    silent: this.ambientIntensity < 0.6
                });
                if (disney) this.ambientCooldown += 1.4;
            }
        }

        const trailGold = new THREE.Color('#fde68a');
        for (let i = this.rockets.length - 1; i >= 0; i--) {
            const r = this.rockets[i];
            r.age += dt;
            const p = Math.min(1, r.age / r.duration);
            const ease = 1 - Math.pow(1 - p, 1.85);
            const prevX = r.x, prevY = r.y, prevZ = r.z;

            r.x = THREE.MathUtils.lerp(r.sx, r.tx, ease) + Math.sin(p * 8.0 + r.wobbleSeed) * 0.28 * (1 - p);
            r.y = THREE.MathUtils.lerp(r.sy, r.ty, ease);
            r.z = THREE.MathUtils.lerp(r.sz, r.tz, ease);

            const trailCount = this.style === 'disney' ? 10 : 3;
            for (let k = 0; k < trailCount; k++) {
                const f = k / trailCount;
                const sx = THREE.MathUtils.lerp(prevX, r.x, f);
                const sy = THREE.MathUtils.lerp(prevY, r.y, f);
                const sz = THREE.MathUtils.lerp(prevZ, r.z, f);
                this._spawnSpark(
                    sx, sy, sz,
                    (Math.random() - 0.5) * 0.7,
                    -0.6 - Math.random() * 0.8,
                    (Math.random() - 0.5) * 0.7,
                    trailGold, r.palette[1],
                    (this.style === 'disney' ? 3.4 : 1.25) * Math.max(0.75, r.scale),
                    (this.style === 'disney' ? 0.95 : 0.30) + Math.random() * 0.2,
                    0.96, 1.2, 0.35, 0.95
                );
            }

            if (p >= 1) {
                this._explodeRocket(r);
                this.rockets.splice(i, 1);
            }
        }

        const stepScale = Math.min(dt, 0.045);
        const dragFrames = stepScale * 60;
        let anyActive = false;

        for (let i = 0; i < MAX_SPARKS; i++) {
            const age = this.ages[i];
            const life = this.lifetimes[i];
            if (age >= life) continue;

            anyActive = true;
            const nextAge = age + stepScale;
            this.ages[i] = nextAge;
            if (nextAge >= life) {
                this.alphas[i] = 0;
                this.sizes[i] = 0;
                continue;
            }

            const i3 = i * 3;
            const dragFactor = Math.pow(this.drags[i], dragFrames);
            this.velocities[i3] *= dragFactor;
            this.velocities[i3 + 1] = this.velocities[i3 + 1] * dragFactor - this.gravities[i] * stepScale;
            this.velocities[i3 + 2] *= dragFactor;

            this.positions[i3] += this.velocities[i3] * stepScale;
            this.positions[i3 + 1] += this.velocities[i3 + 1] * stepScale;
            this.positions[i3 + 2] += this.velocities[i3 + 2] * stepScale;

            const norm = nextAge / life;
            this.progressArr[i] = norm;
            this.alphas[i] = Math.pow(1.0 - norm, 1.38);
        }

        if (anyActive || this.rockets.length > 0) {
            this.geometry.attributes.position.needsUpdate = true;
            this.geometry.attributes.aColor.needsUpdate = true;
            this.geometry.attributes.aColorEnd.needsUpdate = true;
            this.geometry.attributes.aSize.needsUpdate = true;
            this.geometry.attributes.aAlpha.needsUpdate = true;
            this.geometry.attributes.aProgress.needsUpdate = true;
            this.geometry.attributes.aTwinkle.needsUpdate = true;
        }

        // Update Dynamic Pyrotechnic PointLights & aggregate subtle lake flash tint
        this.ambientFlashColor.setRGB(0, 0, 0);
        if (this.burstLights) {
            for (const bl of this.burstLights) {
                if (bl.age >= bl.life) continue;
                bl.age += stepScale;
                if (bl.age >= bl.life) {
                    bl.light.intensity = 0;
                    continue;
                }
                const p = bl.age / bl.life;
                const shimmer = 0.88 + 0.12 * Math.sin(elapsed * 32.0 + bl.age * 18.0);
                const fade = Math.pow(1.0 - p, 2.1) * shimmer;
                bl.light.intensity = bl.peakIntensity * fade;
                this.ambientFlashColor.r += bl.baseColor.r * fade * 0.45;
                this.ambientFlashColor.g += bl.baseColor.g * fade * 0.45;
                this.ambientFlashColor.b += bl.baseColor.b * fade * 0.45;
            }
        }
    }
}
