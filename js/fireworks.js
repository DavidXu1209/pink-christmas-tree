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

// Module-scope reusable scratch objects (avoid per-spoke / per-frame heap allocations)
const _tmpStart = new THREE.Color();
const _tmpEnd = new THREE.Color();
const _tmpFlash = new THREE.Color();
const _tmpTrailGold = new THREE.Color('#fde68a');
const _tmpMuzzle = new THREE.Color('#fff4cc');
const _tmpVec = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();

const _cappedPixelRatio = (pr) => (typeof pr === 'number' && pr > 0)
    ? pr
    : Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.25 : 2);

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
        if (aTwinkle > 1.01) {
            // Disney kamuro / brocade tip strobe (unreachable by classic sparks, which stay <= 1.0)
            float phase = aTwinkle - 1.0;
            float wave = 0.5 + 0.5 * sin(uTime * 34.0 + phase * 53.0);
            flicker = 0.48 + 0.80 * wave * wave * wave;
        } else if (aTwinkle > 0.01) {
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

// Curated Sakura-Night Pyrotechnic Palettes for Princess (disney) mode only:
// [tipHighlight, mainPetal, innerTail (linear Y >= 0.19 vs zenith), secondaryAccent]
const DISNEY_PALETTES = [
    // 0: 24k Brocade Champagne Gold
    [new THREE.Color('#fff9e2'), new THREE.Color('#ffd27d'), new THREE.Color('#c48d3f'), new THREE.Color('#fff3c4')],
    // 1: Titanium Pearl Silver
    [new THREE.Color('#ffffff'), new THREE.Color('#e8eef5'), new THREE.Color('#9aa8ba'), new THREE.Color('#fde68a')],
    // 2: Sakura Blush & Rose-Gold
    [new THREE.Color('#fff0f5'), new THREE.Color('#ff9ec6'), new THREE.Color('#cf7498'), new THREE.Color('#ffd89b')],
    // 3: Moonstone Sapphire Ice
    [new THREE.Color('#e8f4ff'), new THREE.Color('#6ea8fe'), new THREE.Color('#4f7ec4'), new THREE.Color('#c7e2ff')],
    // 4: Warm Apricot-Peach & Amber
    [new THREE.Color('#fff4e4'), new THREE.Color('#ffb87a'), new THREE.Color('#c97e48'), new THREE.Color('#ffe4b5')],
    // 5: Wisteria-Lavender Mist
    [new THREE.Color('#f3efff'), new THREE.Color('#b59cff'), new THREE.Color('#7e6bc4'), new THREE.Color('#e0d4ff')],
    // 6: Celadon Aqua-Mint
    [new THREE.Color('#e6fffb'), new THREE.Color('#67d8c6'), new THREE.Color('#469e92'), new THREE.Color('#fde68a')],
    // 7: Soft Camellia Coral (warm rose-red, no harsh RGB red or magenta)
    [new THREE.Color('#ffecee'), new THREE.Color('#ff7b8f'), new THREE.Color('#c95e70'), new THREE.Color('#ffd98a')]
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
            ? [
                { t: 0.0, label: '初雪启幕' },
                { t: 1.5, label: '星河双翼' },
                { t: 3.1, label: '樱梦皇冠' },
                { t: 5.0, label: '星梦齐放' }
            ]
            : [];

        this.rockets = [];
        this.scheduledVolley = [];
        this.ambientEnabled = false;
        this.ambientIntensity = 1.0;
        this.ambientCooldown = 1.35;

        this.cursor = 0;
        this._spawnDirtyMin = MAX_SPARKS;
        this._spawnDirtyMax = -1;
        this._sizeDirtyMin = MAX_SPARKS;
        this._sizeDirtyMax = -1;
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
                uPixelRatio: { value: _cappedPixelRatio(options.pixelRatio) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.points = new THREE.Points(this.geometry, this.material);
        this.points.frustumCulled = false;
        this.points.renderOrder = -1;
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

    onResize(pixelRatio) {
        this.material.uniforms.uPixelRatio.value = _cappedPixelRatio(pixelRatio);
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
        this._spawnDirtyMin = MAX_SPARKS;
        this._spawnDirtyMax = -1;
        this._sizeDirtyMin = 0;
        this._sizeDirtyMax = MAX_SPARKS - 1;
        this._markAttrRange(this.geometry.attributes.aAlpha, 0, MAX_SPARKS - 1, 1);
        this._markAttrRange(this.geometry.attributes.aSize, 0, MAX_SPARKS - 1, 1);
        this._sizeDirtyMin = MAX_SPARKS;
        this._sizeDirtyMax = -1;
    }

    _markAttrRange(attr, minIdx, maxIdx, itemSize) {
        if (minIdx > maxIdx) return;
        const start = minIdx * itemSize;
        const count = (maxIdx - minIdx + 1) * itemSize;
        if (typeof attr.clearUpdateRanges === 'function') {
            attr.clearUpdateRanges();
            attr.addUpdateRange(start, count);
        } else if (attr.updateRange) {
            attr.updateRange.offset = start;
            attr.updateRange.count = count;
        }
        attr.needsUpdate = true;
    }

    _spawnSpark(x, y, z, vx, vy, vz, colorStart, colorEnd, size, life, drag = 0.954, gravity = 2.8, twinkle = 0, peakAlpha = 1.0) {
        const i = this.cursor;
        this.cursor = (this.cursor + 1) % MAX_SPARKS;
        if (i < this._spawnDirtyMin) this._spawnDirtyMin = i;
        if (i > this._spawnDirtyMax) this._spawnDirtyMax = i;
        if (i < this._sizeDirtyMin) this._sizeDirtyMin = i;
        if (i > this._sizeDirtyMax) this._sizeDirtyMax = i;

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

        for (let b = 0; b < BEADS; b++) {
            const frac = b / (BEADS - 1); // 0 = bright outer tip, 1 = inner radial stem
            const velScale = 1.0 - frac * 0.68; // Spans 0.32v .. 1.00v -> long continuous radial chrysanthemum streak!
            const vx = dx * maxSpeed * velScale;
            const vy = dy * maxSpeed * velScale;
            const vz = dz * maxSpeed * velScale;

            if (frac < 0.25) {
                _tmpStart.copy(cTip).lerp(cMid, frac / 0.25);
                _tmpEnd.copy(cMid);
            } else {
                _tmpStart.copy(cMid).lerp(cTail, (frac - 0.25) / 0.75);
                _tmpEnd.copy(cTail);
            }

            const beadSize = (1.85 - frac * 0.95) * sizeScale;
            const beadFade = 1.0 - frac * 0.45;
            const beadLife = baseLife * (1.0 - frac * 0.12);
            const tw = b === 0 ? (0.4 + Math.random() * 0.6) : 0.0;

            this._spawnSpark(
                x, y, z, vx, vy, vz,
                _tmpStart, _tmpEnd,
                beadSize, beadLife,
                0.952, gravity, tw, beadFade
            );
        }
    }

    // Tighter 7-bead spoke so Disney plumes read as continuous tapering strokes at hero distance.
    // strobeTips = true assigns aTwinkle > 1.0 (Disney-only kamuro strobe in SPARK_VERT).
    _spawnLightSpoke(x, y, z, dx, dy, dz, maxSpeed, cTip, cMid, cTail, sizeScale, baseLife, gravity, drag = 0.986, beads = 7, velSpread = 0.48, strobeTips = false) {
        const denom = Math.max(1, beads - 1);
        for (let b = 0; b < beads; b++) {
            const frac = b / denom;
            const velScale = 1.0 - frac * velSpread;
            if (frac < 0.28) {
                _tmpStart.copy(cTip).lerp(cMid, frac / 0.28);
                _tmpEnd.copy(cMid);
            } else {
                _tmpStart.copy(cMid).lerp(cTail, (frac - 0.28) / 0.72);
                _tmpEnd.copy(cTail);
            }
            let tw = 0.0;
            if (b === 0) {
                tw = strobeTips ? (1.25 + Math.random() * 1.4) : (0.5 + Math.random() * 0.45);
            } else if (strobeTips && b === 1 && Math.random() < 0.45) {
                tw = 1.15 + Math.random() * 1.2;
            }
            this._spawnSpark(
                x, y, z,
                dx * maxSpeed * velScale,
                dy * maxSpeed * velScale,
                dz * maxSpeed * velScale,
                _tmpStart, _tmpEnd,
                (2.80 - frac * 1.05) * sizeScale,
                baseLife * (1.0 - frac * 0.10),
                drag, gravity,
                tw,
                1.0 - frac * 0.30
            );
        }
    }

    _spawnBurstFlash(x, y, z, scale, palette) {
        this._spawnSpark(x, y, z, 0, 0, 0, palette[0], palette[1], 10.5 * scale, 0.22, 0.90, 0, 0, 0.82);
        this._spawnSpark(x, y, z, 0, 0, 0, palette[1], palette[2], 6.8 * scale, 0.36, 0.90, 0, 0, 0.55);
    }

    _spawnMuzzleGlint(x, y, z, accent) {
        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + Math.random() * 0.6;
            const spd = 0.9 + Math.random() * 1.4;
            this._spawnSpark(
                x, y + 0.15, z,
                Math.cos(ang) * spd,
                1.8 + Math.random() * 2.2,
                Math.sin(ang) * spd * 0.6,
                _tmpMuzzle, accent,
                1.9 + Math.random() * 0.9,
                0.28 + Math.random() * 0.14,
                0.92, 4.2, 0.4, 0.92
            );
        }
    }

    _spawnDisneyWillow(x, y, z, scale, palette) {
        const spokes = Math.floor(82 * Math.min(scale, 1.28));
        for (let i = 0; i < spokes; i++) {
            const u = (i + 0.5) / spokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963 + (Math.random() - 0.5) * 0.05;
            const dx = Math.sin(ph) * Math.cos(th);
            const dy = Math.cos(ph);
            const dz = Math.sin(ph) * Math.sin(th);
            this._spawnLightSpoke(
                x, y, z, dx, dy, dz,
                (14.8 + Math.random() * 1.6) * scale,
                palette[0], palette[1], palette[2],
                scale, 3.15 + Math.random() * 0.35, 6.4, 0.988, 7, 0.46, true
            );
        }
        // Subtle glittering inner kamuro dust
        for (let g = 0; g < 26; g++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.4 + Math.random() * 2.4;
            this._spawnSpark(
                x, y, z,
                Math.cos(ang) * spd,
                (Math.random() - 0.15) * spd,
                Math.sin(ang) * spd * 0.6,
                palette[0], palette[2],
                1.15 * scale, 3.2,
                0.988, 4.8, 1.3 + Math.random() * 1.2, 0.72
            );
        }
    }

    // Distinct chunky frond arcs (not a generic sphere)
    _spawnDisneyPalm(x, y, z, scale, palette) {
        const fronds = 9 + (Math.random() < 0.5 ? 2 : 0);
        for (let f = 0; f < fronds; f++) {
            const az = (f / fronds) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
            const elev = 0.28 + (f % 3) * 0.24 + (Math.random() - 0.5) * 0.08;
            const cosE = Math.cos(elev);
            const baseDx = Math.cos(az) * cosE;
            const baseDy = Math.sin(elev);
            const baseDz = Math.sin(az) * cosE;
            // 3 tight parallel strands per frond for lush palm thickness
            for (let s = 0; s < 3; s++) {
                const spread = (s - 1) * 0.048;
                let dx = baseDx + spread * Math.cos(az + 1.57);
                let dy = baseDy + (s === 1 ? 0.03 : -0.015);
                let dz = baseDz + spread * Math.sin(az + 1.57);
                const invLen = 1 / (Math.hypot(dx, dy, dz) || 1);
                dx *= invLen;
                dy *= invLen;
                dz *= invLen;
                this._spawnLightSpoke(
                    x, y, z, dx, dy, dz,
                    (17.2 + s * 0.65) * scale,
                    palette[0], palette[1], palette[2],
                    scale * (s === 1 ? 1.24 : 0.98),
                    2.65 + Math.random() * 0.25,
                    7.8, 0.986, 8, 0.44, s === 1
                );
            }
            // Extra strobing crackle pearl at frond tip
            this._spawnSpark(
                x, y, z,
                baseDx * 18.4 * scale, baseDy * 18.4 * scale, baseDz * 18.4 * scale,
                palette[0], palette[3],
                2.9 * scale, 2.85, 0.986, 7.6, 1.55 + Math.random(), 0.95
            );
        }
        // Bright small rising coconut-crown core
        for (let c = 0; c < 18; c++) {
            const ang = (c / 18) * Math.PI * 2;
            const spd = 4.2 + Math.random() * 1.8;
            this._spawnSpark(
                x, y, z,
                Math.cos(ang) * spd,
                1.8 + Math.random() * 2.2,
                Math.sin(ang) * spd,
                palette[0], palette[3],
                1.8 * scale, 1.15, 0.96, 3.8, 1.4 + Math.random(), 0.92
            );
        }
    }

    // Two-tone Disney peony with contrasting inner pistil core
    _spawnDisneyPeony(x, y, z, scale, palette) {
        const outerSpokes = Math.floor(82 * Math.min(scale, 1.28));
        for (let i = 0; i < outerSpokes; i++) {
            const u = (i + 0.5) / outerSpokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963 + (Math.random() - 0.5) * 0.04;
            this._spawnLightSpoke(
                x, y, z,
                Math.sin(ph) * Math.cos(th),
                Math.cos(ph),
                Math.sin(ph) * Math.sin(th),
                (16.0 + Math.random() * 1.1) * scale,
                palette[0], palette[1], palette[2],
                scale, 2.75 + Math.random() * 0.25, 1.35, 0.986, 6, 0.44, i % 3 === 0
            );
        }
        // Contrasting inner pistil
        const pistilSpokes = Math.floor(38 * Math.min(scale, 1.28));
        for (let i = 0; i < pistilSpokes; i++) {
            const u = (i + 0.5) / pistilSpokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963;
            this._spawnLightSpoke(
                x, y, z,
                Math.sin(ph) * Math.cos(th),
                Math.cos(ph),
                Math.sin(ph) * Math.sin(th),
                8.8 * scale,
                palette[0], palette[3], palette[1],
                scale * 0.88, 2.15, 1.15, 0.982, 5, 0.40, true
            );
        }
    }

    _spawnDisneyChrysanthemum(x, y, z, scale, palette) {
        const spokes = Math.floor(96 * Math.min(scale, 1.26));
        for (let i = 0; i < spokes; i++) {
            const u = (i + 0.5) / spokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963 + (Math.random() - 0.5) * 0.05;
            this._spawnLightSpoke(
                x, y, z,
                Math.sin(ph) * Math.cos(th),
                Math.cos(ph),
                Math.sin(ph) * Math.sin(th),
                (16.4 + Math.random() * 1.5) * scale,
                palette[0], palette[1], palette[2],
                scale * 0.98, 2.95 + Math.random() * 0.3, 2.55, 0.984, 7, 0.50, i % 4 === 0
            );
        }
    }

    // Double-layered parametric heart (outer sakura/palette + inner champagne micro-heart)
    _spawnDisneyHeart(x, y, z, scale, palette) {
        const outer = Math.floor(72 * Math.min(scale, 1.28));
        const tiltZ = (Math.random() - 0.5) * 0.12;
        const cosT = Math.cos(tiltZ);
        const sinT = Math.sin(tiltZ);
        for (let i = 0; i < outer; i++) {
            const t = (i / outer) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) / 16.0;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16.0;
            this._spawnLightSpoke(
                x, y, z,
                hx * cosT - hy * sinT,
                hx * sinT + hy * cosT,
                (Math.random() - 0.5) * 0.10,
                14.2 * scale,
                palette[0], palette[1], palette[2],
                scale * 1.04, 2.75 + Math.random() * 0.25, 1.25, 0.986, 6, 0.42, i % 3 === 0
            );
        }
        const inner = Math.floor(36 * Math.min(scale, 1.28));
        for (let i = 0; i < inner; i++) {
            const t = (i / inner) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) / 16.0;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16.0;
            this._spawnLightSpoke(
                x, y, z,
                hx * cosT - hy * sinT,
                hx * sinT + hy * cosT,
                (Math.random() - 0.5) * 0.08,
                8.0 * scale,
                palette[0], palette[3], palette[1],
                scale * 0.86, 2.35, 1.15, 0.984, 5, 0.38, true
            );
        }
    }

    // Royal diadem ring + compact jewel core
    _spawnDisneyCrown(x, y, z, scale, palette) {
        const ringSpokes = Math.floor(56 * Math.min(scale, 1.28));
        _tmpEuler.set(0.46 + (Math.random() - 0.5) * 0.20, 0, (Math.random() - 0.5) * 0.28);
        for (let i = 0; i < ringSpokes; i++) {
            const ang = (i / ringSpokes) * Math.PI * 2;
            const isPeak = (i % 7 === 0);
            _tmpVec.set(Math.cos(ang), isPeak ? 0.22 : 0, Math.sin(ang)).normalize().applyEuler(_tmpEuler);
            this._spawnLightSpoke(
                x, y, z, _tmpVec.x, _tmpVec.y, _tmpVec.z,
                (isPeak ? 16.8 : 14.8) * scale,
                palette[0], palette[3], palette[1],
                scale * (isPeak ? 1.18 : 0.96),
                2.75 + Math.random() * 0.25, 1.65, 0.986, 6, 0.44, isPeak
            );
        }
        const coreSpokes = Math.floor(54 * Math.min(scale, 1.28));
        for (let i = 0; i < coreSpokes; i++) {
            const u = (i + 0.5) / coreSpokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963;
            this._spawnLightSpoke(
                x, y, z,
                Math.sin(ph) * Math.cos(th),
                Math.cos(ph),
                Math.sin(ph) * Math.sin(th),
                (9.2 + Math.random() * 1.2) * scale,
                palette[0], palette[1], palette[2],
                scale * 0.88, 2.35 + Math.random() * 0.2, 2.0, 0.982, 5, 0.42, i % 4 === 0
            );
        }
    }

    // Crisp tilted hollow strobe halo + tiny contrasting core
    _spawnDisneyRing(x, y, z, scale, palette) {
        const ringSpokes = Math.floor(64 * Math.min(scale, 1.28));
        _tmpEuler.set(0.32 + (Math.random() - 0.5) * 0.35, 0, (Math.random() - 0.5) * 0.55);
        for (let i = 0; i < ringSpokes; i++) {
            const ang = (i / ringSpokes) * Math.PI * 2;
            _tmpVec.set(Math.cos(ang), Math.sin(ang), 0).applyEuler(_tmpEuler);
            this._spawnLightSpoke(
                x, y, z, _tmpVec.x, _tmpVec.y, _tmpVec.z,
                15.4 * scale,
                palette[0], palette[1], palette[2],
                scale * 1.02, 2.65 + Math.random() * 0.2, 1.45, 0.986, 5, 0.34, i % 2 === 0
            );
        }
        for (let c = 0; c < 14; c++) {
            const u = (c + 0.5) / 14;
            const ph = Math.acos(1 - 2 * u);
            const th = c * 2.399963;
            this._spawnSpark(
                x, y, z,
                Math.sin(ph) * Math.cos(th) * 4.5 * scale,
                Math.cos(ph) * 4.5 * scale,
                Math.sin(ph) * Math.sin(th) * 4.5 * scale,
                palette[0], palette[3],
                2.2 * scale, 1.85, 0.978, 1.2, 1.5 + Math.random(), 0.95
            );
        }
    }

    // Sakura-night pastel-jewel chrysanthemum (cycles through curated DISNEY_PALETTES, never neon magenta)
    _spawnDisneyRainbow(x, y, z, scale) {
        const spokes = Math.floor(88 * Math.min(scale, 1.26));
        const count = DISNEY_PALETTES.length;
        for (let i = 0; i < spokes; i++) {
            const u = (i + 0.5) / spokes;
            const ph = Math.acos(1 - 2 * u);
            const th = i * 2.399963;
            const sector = Math.floor((((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * count);
            const pal = DISNEY_PALETTES[sector % count];
            this._spawnLightSpoke(
                x, y, z,
                Math.sin(ph) * Math.cos(th),
                Math.cos(ph),
                Math.sin(ph) * Math.sin(th),
                (15.6 + Math.random() * 1.4) * scale,
                pal[0], pal[1], pal[2],
                scale * 0.98, 2.85 + Math.random() * 0.25, 2.2, 0.986, 6, 0.46, i % 5 === 0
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
        paletteIdx = null,
        silent = false,
        duration = null
    } = {}) {
        const tx = targetX !== null ? targetX : startX + (Math.random() - 0.5) * 4.5;
        const tz = targetZ !== null ? targetZ : startZ;
        const flightDuration = duration != null ? duration : (0.80 + Math.random() * 0.24);
        const table = this.style === 'disney' ? DISNEY_PALETTES : PALETTES;
        const rawIdx = paletteIdx != null ? paletteIdx : Math.floor(Math.random() * table.length);
        const pal = table[((rawIdx % table.length) + table.length) % table.length];

        if (this.style === 'disney') {
            this._spawnMuzzleGlint(startX, startY, startZ, pal[1]);
        }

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
        const safeZ = Math.min(-16, z);
        this.scheduledVolley.push({
            timer: delay,
            opts: {
                startX: x * 0.85,
                startY: -12.2,
                startZ: Math.min(-15, safeZ + 2),
                targetX: x,
                targetY: y,
                targetZ: safeZ,
                type,
                scale,
                paletteIdx,
                duration: 0.92 + Math.random() * 0.16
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

    // Always launches from behind the tree on the snowfield (startY ≈ -12.2, z <= -16).
    _queueGroundBurst(delay, startX, targetY, type, scale, paletteIdx, targetZ = -20, targetX = null, duration = null) {
        const tx = targetX !== null ? targetX : startX * 1.08;
        const tz = Math.min(-16, targetZ);
        this.scheduledVolley.push({
            timer: delay,
            opts: {
                startX,
                startY: -12.2,
                startZ: Math.min(-15, tz + 2),
                targetX: tx,
                targetY,
                targetZ: tz,
                type,
                scale,
                paletteIdx,
                duration: duration != null ? duration : (0.90 + Math.min(0.28, (targetY - 12) * 0.032))
            }
        });
    }

    startOpeningShow() {
        if (this.style !== 'disney' || this.openingStarted) return;
        this.openingStarted = true;
        const q = (delay, sx, ty, type, scale, pal, tz = -21, tx = null, dur = null) => {
            this._queueGroundBurst(delay, sx, ty, type, scale, pal, tz, tx, dur);
        };
        // t = 0..7.5s: sparse distant single flank shells (|startX| >= 12, clearing foliage & pets,
        // while staying cleanly inside 9:16 portrait phone FOV during Act 1/2 pull-back).
        q(0.80, -12.0, 12.8, 'PEONY',         0.98, 2, -21, -13.2, 0.94); // Sakura Blush
        q(2.60,  12.5, 14.0, 'WILLOW',        1.02, 0, -21,  14.0, 1.00); // Champagne Gold
        q(4.60, -13.0, 14.8, 'PALM',          1.00, 3, -22, -14.5, 1.02); // Moonstone Sapphire
        q(6.50,  13.5, 13.8, 'RING',          1.00, 5, -20,  15.0, 0.98); // Wisteria-Lavender Ring
        // t >= 7.8s: silhouette reads -> paired twin lift + high crown centerpiece above star (y > 17.5)
        q(7.85, -13.0, 14.0, 'PEONY',         1.04, 4, -20, -14.2, 0.94); // Apricot-Peach
        q(7.92,  13.0, 14.0, 'CHRYSANTHEMUM', 1.04, 6, -20,  14.2, 0.94); // Celadon-Mint
        q(8.80,   0.0, 18.2, 'CROWN',         1.06, 0, -21,   0.0, 1.08); // Champagne Crown (clears star halo)
    }

    // 4-beat choreographed finale across 0.0..6.2s (fits showDuration = 8s), all rising from snow (y = -12.2)
    _scheduleSyncedFinale() {
        const q = (delay, sx, ty, type, scale, pal, tz = -20, tx = null, dur = null) => {
            this._queueGroundBurst(delay, sx, ty, type, scale, pal, tz, tx, dur);
        };
        // Beat 1: Rising Twin Fan Prelude
        q(0.00, -13.0, 13.0, 'PALM',          1.08, 0, -20, -15.0, 0.88);
        q(0.05,  13.0, 13.0, 'PALM',          1.08, 0, -20,  15.0, 0.88);
        q(0.38, -16.0, 14.4, 'PEONY',         1.08, 3, -21, -18.5, 0.94);
        q(0.43,  16.0, 14.4, 'PEONY',         1.08, 2, -21,  18.5, 0.94);

        // Beat 2: Mirrored Jewel Sweeps (Chrysanthemum + Ring + Crown)
        q(1.55, -13.5, 15.2, 'CHRYSANTHEMUM', 1.12, 5, -20, -14.8, 0.98);
        q(1.70,  13.5, 15.2, 'RING',          1.12, 4, -20,  14.8, 0.98);
        q(2.05, -17.0, 16.0, 'CROWN',         1.08, 6, -22, -18.8, 1.02);
        q(2.12,  17.0, 16.0, 'CROWN',         1.08, 1, -22,  18.8, 1.02);

        // Beat 3: Royal Sakura Heart & Golden Willow Centerpiece
        q(3.20, -13.0, 16.4, 'WILLOW',        1.18, 0, -20, -14.2, 1.04);
        q(3.25,  13.0, 16.4, 'WILLOW',        1.18, 0, -20,  14.2, 1.04);
        q(3.55,   0.0, 18.6, 'HEART',         1.18, 2, -20,   0.0, 1.12); // Sakura Heart high above star halo
        q(3.85, -17.5, 14.4, 'PEONY',         1.08, 7, -21, -19.2, 0.96);
        q(3.90,  17.5, 14.4, 'RING',          1.08, 3, -21,  19.2, 0.96);

        // Beat 4: Grand Crescendo Salvo (peaks ~8.5k–9.5k sparks, well under MAX_SPARKS = 24000)
        q(5.05, -12.0, 14.6, 'PALM',          1.12, 1, -19, -13.0, 0.94);
        q(5.10,  12.0, 14.6, 'PALM',          1.12, 1, -19,  13.0, 0.94);
        q(5.30, -16.5, 16.2, 'RAINBOW',       1.14, 0, -22, -18.8, 1.02);
        q(5.35,  16.5, 16.2, 'RAINBOW',       1.14, 0, -22,  18.8, 1.02);
        q(5.55, -14.0, 17.2, 'WILLOW',        1.20, 0, -21, -15.8, 1.06);
        q(5.60,  14.0, 17.2, 'WILLOW',        1.20, 0, -21,  15.8, 1.06);
        q(5.82,   0.0, 18.4, 'CROWN',         1.18, 2, -20,   0.0, 1.12); // High Sakura-Gold Crown
        q(6.15,  -8.5, 18.0, 'WILLOW',        1.14, 1, -22,  -9.5, 1.08);
        q(6.20,   8.5, 18.0, 'WILLOW',        1.14, 1, -22,   9.5, 1.08);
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
            const types = ['WILLOW', 'PEONY', 'PALM', 'CHRYSANTHEMUM', 'CROWN', 'RING', 'RAINBOW'];
            type = preferHeart ? 'HEART' : types[Math.floor(Math.random() * types.length)];
            paletteIdx = preferHeart ? (Math.random() < 0.7 ? 2 : 7) : Math.floor(Math.random() * DISNEY_PALETTES.length);
        } else {
            const types = ['PEONY', 'RAINBOW', 'HEART', 'CROWN'];
            type = preferHeart
                ? (Math.random() < 0.55 ? 'HEART' : types[Math.floor(Math.random() * types.length)])
                : types[Math.floor(Math.random() * types.length)];
            paletteIdx = Math.floor(Math.random() * PALETTES.length);
        }

        const isDisney = this.style === 'disney';
        const safeZ = isDisney ? Math.min(-16, z) : z;
        const safeY = (isDisney && type === 'HEART' && Math.abs(clampedX) < 5) ? Math.max(18.0, clampedY) : clampedY;

        this.launchRocket({
            startX: clampedX * 0.78,
            startY: isDisney ? -12.2 : -13.5,
            startZ: isDisney ? Math.min(-15, safeZ + 2) : z,
            targetX: clampedX,
            targetY: safeY,
            targetZ: safeZ,
            type,
            scale: isDisney ? 1.14 : 1.12,
            paletteIdx
        });
    }

    _explodeRocket(r) {
        if (!r.silent && this.audio) {
            this.audio.playFireworkBurst(r.scale);
        }

        const { x, y, z, palette, scale, type } = r;

        const isDisney = this.style === 'disney';

        // Trigger Dynamic Pyrotechnic PointLight to cast colored shimmer onto tree baubles, gifts & lake!
        if (this.burstLights && this.burstLights.length > 0) {
            const slot = this.burstLights[this.burstLightCursor];
            this.burstLightCursor = (this.burstLightCursor + 1) % this.burstLights.length;
            if (type === 'RAINBOW') {
                _tmpFlash.set(isDisney ? '#ffd4e8' : '#c084fc');
            } else {
                _tmpFlash.copy(palette[1]);
            }
            slot.baseColor.copy(_tmpFlash);
            slot.light.color.copy(_tmpFlash);
            if (isDisney) {
                // Keep Disney lights behind the tree at moderated intensity to prevent foliage/ornament white-out
                slot.light.position.set(x * 0.62, y * 0.82, Math.min(-8, z * 0.65));
                slot.peakIntensity = 100 * scale;
            } else {
                slot.light.position.set(x * 0.62, y * 0.82, z * 0.42 + 5.5);
                slot.peakIntensity = 220 * scale;
            }
            slot.light.intensity = slot.peakIntensity;
            slot.age = 0;
            slot.life = 1.85;
        }

        // All Disney-specific and upgraded sakura-night shell types stay strictly gated on style === 'disney'
        if (isDisney) {
            if (type === 'FAN') { this._spawnCastleFan(x, y, z, scale); return; }
            if (type === 'BOUQUET') { this._spawnBouquet(x, y, z, scale); return; }
            if (type === 'CURTAIN') { this._spawnWillowWall(scale); return; }
            if (type === 'COMET') { this._spawnRisingComet(x, y, z, (Math.random() - 0.5) * 0.7, 0.92, -0.05, 16, scale, 'gold'); return; }
            this._spawnBurstFlash(x, y, z, scale, type === 'RAINBOW' ? DISNEY_PALETTES[0] : palette);
            if (type === 'WILLOW') { this._spawnDisneyWillow(x, y, z, scale, palette); return; }
            if (type === 'PALM') { this._spawnDisneyPalm(x, y, z, scale, palette); return; }
            if (type === 'PEONY' || type === 'DOUBLE_PEONY') { this._spawnDisneyPeony(x, y, z, scale, palette); return; }
            if (type === 'CHRYSANTHEMUM') { this._spawnDisneyChrysanthemum(x, y, z, scale, palette); return; }
            if (type === 'HEART') { this._spawnDisneyHeart(x, y, z, scale, palette); return; }
            if (type === 'CROWN') { this._spawnDisneyCrown(x, y, z, scale, palette); return; }
            if (type === 'RING') { this._spawnDisneyRing(x, y, z, scale, palette); return; }
            if (type === 'RAINBOW') { this._spawnDisneyRainbow(x, y, z, scale); return; }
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
                const types = disney
                    ? ['WILLOW', 'PEONY', 'PALM', 'HEART', 'CROWN', 'RING', 'CHRYSANTHEMUM', 'RAINBOW']
                    : ['PEONY', 'RAINBOW', 'HEART', 'CROWN'];
                const type = types[Math.floor(Math.random() * types.length)];
                const ambStartX = disney ? side * (12.5 + Math.random() * 6.5) : startX;
                const ambStartZ = disney ? (-19 - Math.random() * 6) : startZ;
                const ambTargetY = disney ? (type === 'HEART' ? 17.8 + Math.random() * 1.4 : 12.2 + Math.random() * 6.0) : targetY;
                this.launchRocket({
                    startX: ambStartX,
                    startY: disney ? -12.2 : -13.5,
                    startZ: ambStartZ,
                    targetX: ambStartX + (Math.random() - 0.5) * 3.5,
                    targetY: ambTargetY,
                    targetZ: ambStartZ,
                    type,
                    scale: disney ? (0.86 + Math.random() * 0.20) : (0.92 + Math.random() * 0.26),
                    paletteIdx: Math.floor(Math.random() * (disney ? DISNEY_PALETTES.length : PALETTES.length)),
                    silent: this.ambientIntensity < 0.6
                });
                if (disney) this.ambientCooldown += 1.4;
            }
        }

        for (let i = this.rockets.length - 1; i >= 0; i--) {
            const r = this.rockets[i];
            r.age += dt;
            const p = Math.min(1, r.age / r.duration);
            const ease = 1 - Math.pow(1 - p, 1.85);
            const prevX = r.x, prevY = r.y, prevZ = r.z;

            const isDisney = this.style === 'disney';
            const wobbleAmp = isDisney
                ? ((r.type === 'PALM' || r.type === 'CROWN' || r.type === 'RING') ? 0.42 : (r.type === 'HEART' ? 0.08 : 0.24))
                : 0.28;
            const wobbleFreq = isDisney ? ((r.type === 'PALM' || r.type === 'RING') ? 13.0 : 8.5) : 8.0;
            r.x = THREE.MathUtils.lerp(r.sx, r.tx, ease) + Math.sin(p * wobbleFreq + r.wobbleSeed) * wobbleAmp * (1 - p);
            r.y = THREE.MathUtils.lerp(r.sy, r.ty, ease);
            r.z = THREE.MathUtils.lerp(r.sz, r.tz, ease);

            const trailCount = isDisney ? 8 : 3;
            for (let k = 0; k < trailCount; k++) {
                const f = k / trailCount;
                const sx = THREE.MathUtils.lerp(prevX, r.x, f);
                const sy = THREE.MathUtils.lerp(prevY, r.y, f);
                const sz = THREE.MathUtils.lerp(prevZ, r.z, f);
                this._spawnSpark(
                    sx, sy, sz,
                    (Math.random() - 0.5) * 0.65,
                    -0.6 - Math.random() * 0.8,
                    (Math.random() - 0.5) * 0.65,
                    _tmpTrailGold, r.palette[1],
                    (isDisney ? 3.2 : 1.25) * Math.max(0.75, r.scale),
                    (isDisney ? 0.88 : 0.30) + Math.random() * 0.18,
                    0.96, 1.2, 0.35, 0.95
                );
            }
            if (isDisney) {
                this._spawnSpark(
                    r.x, r.y, r.z, 0, -0.3, 0,
                    _tmpMuzzle, r.palette[0],
                    4.4 * Math.max(0.75, r.scale), 0.12, 0.92, 0, 0.6, 1.0
                );
            }

            if (p >= 1) {
                this._explodeRocket(r);
                this.rockets.splice(i, 1);
            }
        }

        const stepScale = Math.min(dt, 0.045);
        const dragFrames = stepScale * 60;
        let activeMin = MAX_SPARKS;
        let activeMax = -1;
        let lastDrag = -1;
        let lastDragFactor = 1;

        for (let i = 0; i < MAX_SPARKS; i++) {
            const age = this.ages[i];
            const life = this.lifetimes[i];
            if (age >= life) continue;

            if (i < activeMin) activeMin = i;
            if (i > activeMax) activeMax = i;

            const nextAge = age + stepScale;
            this.ages[i] = nextAge;
            if (nextAge >= life) {
                this.alphas[i] = 0;
                this.sizes[i] = 0;
                if (i < this._sizeDirtyMin) this._sizeDirtyMin = i;
                if (i > this._sizeDirtyMax) this._sizeDirtyMax = i;
                continue;
            }

            const i3 = i * 3;
            const drag = this.drags[i];
            if (drag !== lastDrag) {
                lastDrag = drag;
                lastDragFactor = Math.pow(drag, dragFrames);
            }
            this.velocities[i3] *= lastDragFactor;
            this.velocities[i3 + 1] = this.velocities[i3 + 1] * lastDragFactor - this.gravities[i] * stepScale;
            this.velocities[i3 + 2] *= lastDragFactor;

            this.positions[i3] += this.velocities[i3] * stepScale;
            this.positions[i3 + 1] += this.velocities[i3 + 1] * stepScale;
            this.positions[i3 + 2] += this.velocities[i3 + 2] * stepScale;

            const norm = nextAge / life;
            this.progressArr[i] = norm;
            this.alphas[i] = Math.pow(1.0 - norm, 1.38);
        }

        const attrs = this.geometry.attributes;
        if (activeMin <= activeMax) {
            this._markAttrRange(attrs.position, activeMin, activeMax, 3);
            this._markAttrRange(attrs.aAlpha, activeMin, activeMax, 1);
            this._markAttrRange(attrs.aProgress, activeMin, activeMax, 1);
        }
        if (this._sizeDirtyMin <= this._sizeDirtyMax) {
            this._markAttrRange(attrs.aSize, this._sizeDirtyMin, this._sizeDirtyMax, 1);
            this._sizeDirtyMin = MAX_SPARKS;
            this._sizeDirtyMax = -1;
        }
        // Only upload immutable spawn attributes (aColor, aColorEnd, aTwinkle) for the range spawned this frame
        if (this._spawnDirtyMin <= this._spawnDirtyMax) {
            this._markAttrRange(attrs.aColor, this._spawnDirtyMin, this._spawnDirtyMax, 3);
            this._markAttrRange(attrs.aColorEnd, this._spawnDirtyMin, this._spawnDirtyMax, 3);
            this._markAttrRange(attrs.aTwinkle, this._spawnDirtyMin, this._spawnDirtyMax, 1);
            this._spawnDirtyMin = MAX_SPARKS;
            this._spawnDirtyMax = -1;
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
            if (this.style === 'disney') {
                this.ambientFlashColor.r = Math.min(0.55, this.ambientFlashColor.r);
                this.ambientFlashColor.g = Math.min(0.55, this.ambientFlashColor.g);
                this.ambientFlashColor.b = Math.min(0.55, this.ambientFlashColor.b);
            }
        }
    }
}
