// ============================================================================
// Enchanted Rose-Twilight & Aurora Sky + Moon-Crossing Stardust Sleigh + Lanterns
//   1. Calibrated Linear-Light Starry Twilight Dome (Deep Midnight-Sapphire ->
//      Dusky Indigo-Plum -> Dusty Rose-Blush Horizon + Flowing Sakura Aurora)
//      with strict natural-sky branch (uSkyStyle === 1: deep blue + green/cyan)
//   2. Clickable 512x512 Crescent Moon (maria, earthshine, style-gated corona)
//      + Magical Stardust Reindeer Sleigh Easter Egg (140 fading fairy sparks)
//   3. 28 Distant Rising Wishing Sky-Lanterns (style-gated palette)
//   4. Custom-Shader Sharp Starfield (per-star twinkle, power-law sizes) +
//      Tapered Wishing Shooting Stars (textured glow heads, zero per-frame GC)
// ============================================================================

import * as THREE from 'three';

const MOON_POS = new THREE.Vector3(-30, 24, -76);
const MOON_DIR = MOON_POS.clone().normalize();

// Module-scope scratch colors for meteor updates (zero per-frame allocations)
const METEOR_HEAD = new THREE.Color('#ffffff');
const METEOR_SAKURA = new THREE.Color('#f9a8d4');
const METEOR_CYAN = new THREE.Color('#67e8f9');
const METEOR_ICE = new THREE.Color('#bae6fd');
const METEOR_GOLD = new THREE.Color('#fde68a');
const _meteorCol = new THREE.Color();

function defaultPixelRatio() {
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
    return Math.min(dpr, w < 800 ? 1.25 : 2);
}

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

    const vec3 uMoonDir = vec3(${MOON_DIR.x.toFixed(6)}, ${MOON_DIR.y.toFixed(6)}, ${MOON_DIR.z.toFixed(6)});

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

    // 3-octave FBM (mobile/WeChat fill-rate friendly)
    float fbm3(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = p * 2.03 + vec2(17.1, 31.7);
            a *= 0.5;
        }
        return v;
    }

    void main() {
        vec3 dir = normalize(vWorldDir);
        float isRom = 1.0 - uSkyStyle;

        // 1. Calibrated Linear-Light Starry Winter Twilight
        // Princess (uSkyStyle = 0): deeper velvety midnight-sapphire -> indigo -> dusty rose-blush (no magenta)
        vec3 zenithColRom   = vec3(0.004, 0.008, 0.034);
        vec3 midHighColRom  = vec3(0.013, 0.015, 0.056);
        vec3 midSkyColRom   = vec3(0.032, 0.020, 0.060);
        vec3 horizonColRom  = vec3(0.078, 0.038, 0.064);
        vec3 nadirColRom    = vec3(0.010, 0.009, 0.028);

        // Natural (uSkyStyle = 1): untouched deep blue night sky
        vec3 zenithColNat   = vec3(0.006, 0.012, 0.048);
        vec3 midSkyColNat   = vec3(0.018, 0.034, 0.10);
        vec3 horizonColNat  = vec3(0.05, 0.075, 0.14);
        vec3 nadirColNat    = vec3(0.012, 0.020, 0.045);

        vec3 zenithCol  = mix(zenithColRom, zenithColNat, uSkyStyle);
        vec3 midSkyCol  = mix(midSkyColRom, midSkyColNat, uSkyStyle);
        vec3 horizonCol = mix(horizonColRom, horizonColNat, uSkyStyle);
        vec3 nadirCol   = mix(nadirColRom, nadirColNat, uSkyStyle);

        vec3 sky = mix(horizonCol, midSkyCol, smoothstep(-0.02, mix(0.28, 0.34, uSkyStyle), dir.y));
        // Subtle extra deep-indigo depth step for princess sky only
        sky = mix(sky, midHighColRom, smoothstep(0.24, 0.52, dir.y) * isRom * 0.85);
        sky = mix(sky, zenithCol, smoothstep(mix(0.46, 0.30, uSkyStyle), 0.88, dir.y));
        sky = mix(nadirCol, sky, smoothstep(-0.18, 0.01, dir.y));

        // 2. Soft Nebula Clouds + Princess-Only Diagonal Milky Way Band (guarded for mobile)
        if (dir.y > -0.05) {
            vec2 nebUv = dir.xz / max(0.24, dir.y + 0.38);
            float neb = fbm3(nebUv * 1.35 + vec2(uTime * 0.008, -uTime * 0.006));
            vec3 nebColRom = mix(vec3(0.018, 0.034, 0.085), vec3(0.072, 0.032, 0.062), sin(dir.x * 2.2) * 0.5 + 0.5);
            vec3 nebColNat = mix(vec3(0.018, 0.048, 0.11), vec3(0.04, 0.08, 0.16), sin(dir.x * 2.2) * 0.5 + 0.5);
            vec3 nebCol = mix(nebColRom, nebColNat, uSkyStyle);
            float nebFade = smoothstep(-0.04, 0.50, dir.y);
            sky += nebCol * pow(neb, mix(2.25, 2.1, uSkyStyle)) * nebFade * mix(0.40, 0.65, uSkyStyle) * uReveal;

            if (isRom > 0.001 && dir.y > -0.02) {
                // Tilted diagonal galactic dust ribbon (1 single fbm3 + cheap sin dark rift)
                float mwCoord = dir.x * 0.62 + dir.y * 0.72 - dir.z * 0.31 - 0.18;
                float mwBand = exp(-mwCoord * mwCoord * 18.0) * smoothstep(0.02, 0.42, dir.y);
                if (mwBand > 0.002) {
                    float mwCloud = fbm3(vec2(dir.x * 3.1 - dir.z * 1.9, dir.y * 3.6) + vec2(2.4, -1.1));
                    float darkRift = 1.0 - 0.42 * exp(-pow((mwCoord + 0.04 * sin(dir.x * 6.0 + mwCloud * 3.0)) * 22.0, 2.0));
                    vec3 mwCol = mix(vec3(0.028, 0.036, 0.088), vec3(0.085, 0.048, 0.074), mwCloud);
                    sky += mwCol * mwBand * (0.45 + 0.55 * mwCloud) * darkRift * 0.42 * isRom * uReveal;
                }
            }
        }

        // Subtle moonlit atmospheric scatter glow (princess-only, zero noise cost)
        if (isRom > 0.001) {
            float mDot = max(0.0, dot(dir, uMoonDir));
            float mWide = pow(mDot, 10.0) * 0.055;
            float mTight = pow(mDot, 64.0) * 0.075;
            vec3 mCol = mix(vec3(0.085, 0.055, 0.095), vec3(0.14, 0.11, 0.13), mTight / max(0.0001, mWide + mTight));
            sky += mCol * (mWide + mTight) * isRom * uReveal;
        }

        // 3. Sculpted 2-Curtain Silk-Harp Aurora (cheap sin/cos warp + 1 shared 3-octave FBM)
        float auroraMask = smoothstep(0.04, 0.18, dir.y) * smoothstep(0.86, 0.36, dir.y) * smoothstep(0.38, -0.42, dir.z);
        if (auroraMask > 0.001) {
            float ax = atan(dir.x, -dir.z);
            // Cheap trig warp replaces nested domain-warped FBM for phone fill-rate safety (princess-only warp)
            float trigWarp = (0.28 * sin(ax * 2.1 + uTime * 0.13) + 0.16 * cos(ax * 4.7 - uTime * 0.19)) * isRom;
            float foldWave = fbm3(vec2(ax * mix(3.2, 3.4, uSkyStyle) + trigWarp + uTime * mix(0.045, 0.05, uSkyStyle), uTime * mix(0.032, 0.04, uSkyStyle)));

            // Ribbon A: Lower sweeping pleated silk curtain
            float baseA = 0.20 + 0.075 * sin(ax * 2.4 + uTime * 0.11) + 0.055 * foldWave + 0.022 * sin(ax * 5.6 - uTime * 0.17) * isRom;
            float hA = dir.y - baseA;
            float curtainA = smoothstep(-0.026, 0.011, hA) * exp(-max(0.0, hA) * mix(6.8, 7.2, uSkyStyle));
            float coarseRaysA = 0.5 + 0.5 * sin(ax * 18.0 + foldWave * 7.5 - uTime * 0.22);
            float fineRaysA = 0.5 + 0.5 * sin(ax * 44.0 + foldWave * 10.0 - uTime * 0.36);
            float harpShaftsA = mix(
                0.34 + 0.36 * pow(coarseRaysA, 1.8) + 0.30 * pow(fineRaysA, 2.4),
                0.38 + 0.62 * pow(fineRaysA, 2.0),
                uSkyStyle
            );

            // Ribbon B: Upper drifting secondary aurora arc
            float baseB = 0.35 + 0.065 * cos(ax * 3.0 - uTime * 0.09) + 0.028 * (foldWave - 0.5) * isRom;
            float hB = dir.y - baseB;
            float curtainB = smoothstep(-0.030, 0.014, hB) * exp(-max(0.0, hB) * mix(7.6, 8.0, uSkyStyle));
            float fineRaysB = 0.5 + 0.5 * cos(ax * 34.0 - foldWave * 7.0 + uTime * 0.28);
            float harpShaftsB = 0.40 + 0.60 * pow(fineRaysB, 2.0);

            // Princess palette: soft sakura-blush, pearl-rose, wisteria-lavender, ultra-muted moonstone-teal
            vec3 colSakura   = vec3(0.46, 0.21, 0.30);
            vec3 colPearl    = vec3(0.56, 0.34, 0.39);
            vec3 colWisteria = vec3(0.22, 0.18, 0.44);
            vec3 colMoonTeal = vec3(0.09, 0.25, 0.34);

            // Natural palette: untouched emerald / ice-cyan / violet
            vec3 colVioletNat = vec3(0.24, 0.10, 0.45);
            vec3 colEmerald   = vec3(0.05, 0.52, 0.38);
            vec3 colIce       = vec3(0.12, 0.58, 0.72);

            float waveMix = 0.5 + 0.5 * sin(ax * 2.1 + uTime * 0.13 + trigWarp);
            vec3 colARom = mix(colSakura, colPearl, waveMix * 0.78);
            colARom = mix(colARom, colWisteria, clamp(hA * 5.2, 0.0, 1.0) * 0.68);
            // Delicate luminous lower hem highlight (princess-only)
            float lowerHemA = exp(-pow(hA * 48.0, 2.0)) * isRom;

            vec3 colANat = mix(colEmerald, colIce, 0.5 + 0.5 * sin(ax * 2.0 + uTime * 0.12));
            colANat = mix(colANat, colVioletNat * vec3(0.85, 0.95, 1.05), clamp(hA * 4.8, 0.0, 1.0) * 0.42);
            vec3 colA = mix(colARom, colANat, uSkyStyle);

            vec3 auroraBRom = mix(colWisteria, colMoonTeal, 0.34 + 0.14 * sin(ax * 1.8 - uTime * 0.10));
            auroraBRom = mix(auroraBRom, colSakura, clamp(1.0 - hB * 7.0, 0.0, 1.0) * 0.25);
            vec3 auroraBNat = mix(colVioletNat * 0.9, colIce, 0.55);

            vec3 aurora = colA * curtainA * harpShaftsA
                        + colPearl * lowerHemA * harpShaftsA * 0.30
                        + mix(auroraBRom, auroraBNat, uSkyStyle) * curtainB * harpShaftsB * mix(0.60, 0.68, uSkyStyle);

            float shimmerRom = 0.90 + 0.10 * sin(uTime * 0.45 + ax * 1.4);
            sky += aurora * auroraMask * mix(0.72 * shimmerRom, 0.78, uSkyStyle) * uReveal;
        }

        // 4. Distant snow-mountain silhouettes (guarded to horizon band — skips ~85% of pixels!)
        if (dir.y < 0.14 && dir.y > -0.10) {
            vec2 circleCoord = vec2(dir.x, dir.z);
            float farPeak = 0.038 + 0.048 * fbm3(circleCoord * 3.2 + vec2(1.7, 2.3));
            float nearRidge = 0.008 + 0.032 * fbm3(circleCoord * 5.8 + vec2(4.1, -1.2));

            float centerClear = 1.0 - 0.38 * exp(-pow(dir.x * 3.5, 2.0)) * step(0.0, -dir.z);
            farPeak *= centerClear;
            nearRidge *= centerClear;

            float farMask = smoothstep(farPeak + 0.006, farPeak - 0.004, dir.y) * smoothstep(-0.08, -0.01, dir.y);
            float farH = smoothstep(-0.01, max(0.001, farPeak), dir.y);
            vec3 farMtnColRom = mix(vec3(0.022, 0.018, 0.056), vec3(0.056, 0.034, 0.078), farH);
            // Faint moonlight snow-crest rim on far ridge (princess-only)
            farMtnColRom += vec3(0.055, 0.042, 0.068) * smoothstep(0.84, 1.0, farH) * isRom;
            vec3 farMtnColNat = mix(vec3(0.028, 0.034, 0.072), vec3(0.055, 0.072, 0.12), farH);
            sky = mix(sky, mix(farMtnColRom, farMtnColNat, uSkyStyle), farMask * mix(0.72, 0.65, uSkyStyle) * uReveal);

            float nearMask = smoothstep(nearRidge + 0.004, nearRidge - 0.004, dir.y) * smoothstep(-0.08, -0.01, dir.y);
            float nearH = smoothstep(-0.02, max(0.001, nearRidge), dir.y);
            vec3 nearMtnColRom = mix(vec3(0.016, 0.013, 0.042), vec3(0.040, 0.024, 0.060), nearH);
            nearMtnColRom += vec3(0.042, 0.032, 0.052) * smoothstep(0.86, 1.0, nearH) * isRom;
            vec3 nearMtnColNat = mix(vec3(0.022, 0.028, 0.058), vec3(0.048, 0.058, 0.095), nearH);
            sky = mix(sky, mix(nearMtnColRom, nearMtnColNat, uSkyStyle), nearMask * mix(0.78, 0.72, uSkyStyle) * uReveal);
        }

        // Restrained horizon mist (never a flat pink fog)
        float horizonMist = exp(-pow((dir.y + 0.005) * 14.0, 2.0));
        vec3 mistRom = vec3(0.068, 0.036, 0.064);
        vec3 mistNat = vec3(0.048, 0.062, 0.11);
        sky = mix(sky, mix(mistRom, mistNat, uSkyStyle) * mix(0.5, 1.0, uReveal), horizonMist * mix(0.42, 0.62, uSkyStyle));

        float treeBackGlow = exp(-pow(dir.x * 2.4, 2.0)) * exp(-pow((dir.y - 0.05) * 4.8, 2.0)) * step(0.0, -dir.z);
        vec3 glowRom = vec3(0.052, 0.026, 0.042);
        vec3 glowNat = vec3(0.028, 0.042, 0.075);
        sky += mix(glowRom, glowNat, uSkyStyle) * treeBackGlow * uReveal;

        sky *= mix(0.48, 1.0, uReveal);

        // Screen-space hash dithering to suppress banding in deep midnight zenith
        sky += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
        sky = max(sky, vec3(0.0));
        gl_FragColor = vec4(sky, 1.0);
    }
`;

const STAR_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute float aPhase;
    attribute float aSpeed;
    attribute float aHero;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uOpacity;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vHero;
    varying float vTwinkle;

    void main() {
        vColor = aColor;
        vHero = aHero;
        float tw = 0.68 + 0.32 * sin(uTime * aSpeed + aPhase * 6.2831853);
        float tw2 = 0.86 + 0.14 * cos(uTime * (aSpeed * 0.57) + aPhase * 13.7);
        vTwinkle = tw * tw2;
        vAlpha = uOpacity * vTwinkle;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float px = aSize * (0.90 + 0.16 * vTwinkle) * uPixelRatio * (210.0 / max(1.0, -mvPosition.z));
        gl_PointSize = clamp(px, 2.0 * uPixelRatio, (aHero > 0.5 ? 16.0 : 6.5) * uPixelRatio);
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const STAR_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    varying float vHero;
    varying float vTwinkle;

    void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
        float d2 = dot(uv, uv);
        if (d2 > 1.0) discard;

        // Crisp anti-aliased pinpoint core (no sub-pixel vanishing) + tight soft halo
        float coreExp = vHero > 0.5 ? 18.0 : 10.5;
        float core = exp(-d2 * coreExp);
        float halo = exp(-d2 * 3.8) * 0.22;
        float intensity = core + halo;

        // Delicate 4-point diffraction sparkle on princess hero stars only
        if (vHero > 0.5) {
            float ax = abs(uv.x);
            float ay = abs(uv.y);
            float spikeH = exp(-ay * 18.0) * exp(-ax * 3.2);
            float spikeV = exp(-ax * 18.0) * exp(-ay * 3.2);
            intensity += (spikeH + spikeV) * (0.34 + 0.22 * vTwinkle);
        }

        vec3 col = mix(vColor, vec3(vHero > 0.5 ? 1.15 : 1.02), core * 0.60);
        gl_FragColor = vec4(col, min(1.0, intensity * vAlpha));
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

const SPARK_TRAIL_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute float aPhase;
    attribute float aAge;
    attribute float aLife;

    uniform float uTime;
    uniform float uPixelRatio;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        float t = aAge / max(0.001, aLife);
        if (t >= 1.0 || aAge < 0.0) {
            vAlpha = 0.0;
            gl_PointSize = 0.0;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }
        vColor = aColor;
        float fadeIn = smoothstep(0.0, 0.08, t);
        float fadeOut = pow(1.0 - t, 1.65);
        float twinkle = 0.72 + 0.28 * sin(uTime * 11.0 + aPhase * 19.0);
        vAlpha = fadeIn * fadeOut * twinkle * 0.92;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float scale = mix(1.05, 0.35, t) * (0.85 + 0.2 * twinkle);
        gl_PointSize = aSize * scale * uPixelRatio * (260.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const SPARK_TRAIL_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
        float d2 = dot(uv, uv);
        if (d2 > 1.0) discard;

        float core = exp(-d2 * 14.0);
        float halo = exp(-d2 * 3.8) * 0.50;
        vec3 col = mix(vColor, vec3(1.0), core * 0.65);
        gl_FragColor = vec4(col, min(0.95, (core + halo) * vAlpha));
    }
`;

const METEOR_TRAIL_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute float aAlpha;

    uniform float uPixelRatio;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(0.0, aSize * uPixelRatio * (240.0 / max(1.0, -mvPosition.z)));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const METEOR_TRAIL_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
        if (vAlpha <= 0.004) discard;
        vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
        float d2 = dot(uv, uv);
        if (d2 > 1.0) discard;

        float glow = exp(-d2 * 4.2);
        gl_FragColor = vec4(vColor, glow * vAlpha);
    }
`;

export class RomanticNightSky {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.skyStyle = options.skyPalette === 'natural' ? 1 : 0;
        this.renderer = options.renderer || null;
        this.pixelRatio = this._resolvePixelRatio(options.pixelRatio);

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
    }

    _resolvePixelRatio(explicitPr) {
        if (typeof explicitPr === 'number' && explicitPr > 0) return explicitPr;
        if (this.renderer && typeof this.renderer.getPixelRatio === 'function') {
            return this.renderer.getPixelRatio();
        }
        return defaultPixelRatio();
    }

    _syncPixelRatio(pr) {
        if (typeof pr !== 'number' || pr <= 0 || Math.abs(pr - this.pixelRatio) < 0.001) return;
        this.pixelRatio = pr;
        if (this.starsMat) this.starsMat.uniforms.uPixelRatio.value = pr;
        if (this.lanternMat) this.lanternMat.uniforms.uPixelRatio.value = pr;
        if (this.sleighTrailMat) this.sleighTrailMat.uniforms.uPixelRatio.value = pr;
        if (this.meteorPool) {
            for (const m of this.meteorPool) {
                if (m.streakMat) m.streakMat.uniforms.uPixelRatio.value = pr;
            }
        }
    }

    _createGlowTexture(size = 64, coreStop = 0.16) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        const half = size * 0.5;
        const g = ctx.createRadialGradient(half, half, 0, half, half, half);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(coreStop, 'rgba(255,252,246,0.92)');
        g.addColorStop(0.42, 'rgba(255,244,236,0.34)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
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
        this.skyDome.renderOrder = -15;
        // Track the active WebGLRenderer pixelRatio directly (matches main.js 1.25 mobile cap)
        this.skyDome.onBeforeRender = (renderer) => {
            if (renderer && typeof renderer.getPixelRatio === 'function') {
                this._syncPixelRatio(renderer.getPixelRatio());
            }
        };
        this.group.add(this.skyDome);
    }

    _buildCrescentMoon() {
        const isNatural = this.skyStyle === 1;
        const size = 512;
        const cx = size * 0.5;
        const cy = size * 0.5;
        const moonR = 84;

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // 1. Refined multi-stop outer corona (strictly gated on this.skyStyle)
        const outerGlow = ctx.createRadialGradient(cx, cy, moonR * 0.65, cx, cy, size * 0.48);
        if (isNatural) {
            outerGlow.addColorStop(0.0, 'rgba(232, 244, 255, 0.34)');
            outerGlow.addColorStop(0.28, 'rgba(186, 224, 255, 0.14)');
            outerGlow.addColorStop(0.62, 'rgba(140, 192, 240, 0.04)');
            outerGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        } else {
            outerGlow.addColorStop(0.0, 'rgba(255, 247, 240, 0.38)');
            outerGlow.addColorStop(0.28, 'rgba(246, 206, 224, 0.16)');
            outerGlow.addColorStop(0.62, 'rgba(196, 188, 228, 0.045)');
            outerGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = outerGlow;
        ctx.fillRect(0, 0, size, size);

        // Tight inner pearl halo around the sunlit limb
        const innerGlow = ctx.createRadialGradient(cx - 10, cy + 6, moonR * 0.4, cx - 6, cy + 4, moonR * 1.48);
        innerGlow.addColorStop(0.0, isNatural ? 'rgba(245, 250, 255, 0.30)' : 'rgba(255, 248, 242, 0.34)');
        innerGlow.addColorStop(0.65, isNatural ? 'rgba(205, 232, 255, 0.08)' : 'rgba(252, 224, 234, 0.09)');
        innerGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = innerGlow;
        ctx.fillRect(0, 0, size, size);

        // 2. Faint earthshine on the shadowed lunar disk
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, moonR - 1, 0, Math.PI * 2);
        const earthshine = ctx.createRadialGradient(cx + 18, cy - 12, moonR * 0.1, cx, cy, moonR);
        if (isNatural) {
            earthshine.addColorStop(0.0, 'rgba(42, 68, 108, 0.22)');
            earthshine.addColorStop(0.85, 'rgba(72, 108, 154, 0.14)');
            earthshine.addColorStop(1.0, 'rgba(165, 208, 248, 0.24)');
        } else {
            earthshine.addColorStop(0.0, 'rgba(54, 46, 88, 0.26)');
            earthshine.addColorStop(0.85, 'rgba(96, 78, 126, 0.16)');
            earthshine.addColorStop(1.0, 'rgba(218, 204, 232, 0.26)');
        }
        ctx.fillStyle = earthshine;
        ctx.fill();
        ctx.restore();

        // 3. Lit crescent offscreen layer with subtle lunar maria + limb brightening
        const moonCanvas = document.createElement('canvas');
        moonCanvas.width = size;
        moonCanvas.height = size;
        const mctx = moonCanvas.getContext('2d');

        // Base sunlit disk
        const discGrad = mctx.createRadialGradient(cx - 26, cy + 16, 10, cx, cy, moonR);
        if (isNatural) {
            discGrad.addColorStop(0.0, '#ffffff');
            discGrad.addColorStop(0.65, '#f0f6ff');
            discGrad.addColorStop(1.0, '#d8e6f8');
        } else {
            discGrad.addColorStop(0.0, '#fffdf9');
            discGrad.addColorStop(0.65, '#fdf3e7');
            discGrad.addColorStop(1.0, '#ead9d2');
        }
        mctx.fillStyle = discGrad;
        mctx.beginPath();
        mctx.arc(cx, cy, moonR, 0, Math.PI * 2);
        mctx.fill();

        // Subtle deterministic lunar maria patches
        mctx.save();
        mctx.globalCompositeOperation = 'source-atop';
        const maria = [
            [-36, -16, 28, 18, -0.4, 0.13],
            [-24, 24, 24, 15, 0.5, 0.11],
            [-52, 8, 18, 14, 0.2, 0.12],
            [-14, -44, 20, 12, -0.7, 0.09],
            [-38, 42, 16, 10, 0.3, 0.08],
            [-12, 6, 15, 11, -0.2, 0.09],
            [6, 48, 18, 11, -0.5, 0.08],
            [-54, -30, 12, 9, 0.1, 0.10]
        ];
        const mareBase = isNatural ? '150, 174, 204' : '182, 160, 168';
        for (const [dx, dy, rx, ry, rot, alpha] of maria) {
            mctx.save();
            mctx.translate(cx + dx, cy + dy);
            mctx.rotate(rot);
            const mg = mctx.createRadialGradient(0, 0, 1, 0, 0, rx);
            mg.addColorStop(0, `rgba(${mareBase}, ${alpha})`);
            mg.addColorStop(0.7, `rgba(${mareBase}, ${alpha * 0.45})`);
            mg.addColorStop(1, `rgba(${mareBase}, 0)`);
            mctx.fillStyle = mg;
            mctx.scale(1, ry / rx);
            mctx.beginPath();
            mctx.arc(0, 0, rx, 0, Math.PI * 2);
            mctx.fill();
            mctx.restore();
        }

        // Crisp sunlit outer limb rim
        mctx.strokeStyle = isNatural ? 'rgba(255, 255, 255, 0.86)' : 'rgba(255, 253, 248, 0.90)';
        mctx.lineWidth = 2.8;
        mctx.beginPath();
        mctx.arc(cx, cy, moonR - 1.5, 0, Math.PI * 2);
        mctx.stroke();

        // Soft inner terminator shading along shadow edge
        const cutX = cx + 36;
        const cutY = cy - 23;
        const cutR = 73;
        const termGrad = mctx.createRadialGradient(cutX, cutY, cutR * 0.86, cutX, cutY, cutR * 1.16);
        termGrad.addColorStop(0.0, isNatural ? 'rgba(90, 115, 150, 0.55)' : 'rgba(120, 96, 118, 0.52)');
        termGrad.addColorStop(0.55, isNatural ? 'rgba(130, 155, 190, 0.18)' : 'rgba(155, 130, 148, 0.16)');
        termGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        mctx.fillStyle = termGrad;
        mctx.fillRect(0, 0, size, size);
        mctx.restore();

        // Cut out crescent shadow with soft feathered edge
        mctx.globalCompositeOperation = 'destination-out';
        const cutGrad = mctx.createRadialGradient(cutX, cutY, cutR - 2.2, cutX, cutY, cutR + 1.0);
        cutGrad.addColorStop(0, 'rgba(0,0,0,1)');
        cutGrad.addColorStop(1, 'rgba(0,0,0,0)');
        mctx.fillStyle = cutGrad;
        mctx.beginPath();
        mctx.arc(cutX, cutY, cutR + 1.0, 0, Math.PI * 2);
        mctx.fill();

        ctx.drawImage(moonCanvas, 0, 0);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        this.moonMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            opacity: 0.0,
            blending: THREE.NormalBlending,
            depthWrite: false,
            fog: false
        });
        this.moonSprite = new THREE.Sprite(this.moonMat);
        this.moonSprite.position.copy(MOON_POS);
        this.moonSprite.scale.set(24, 24, 1);
        this.moonSprite.renderOrder = -13;
        this.group.add(this.moonSprite);
    }

    // 28 Distant Rising Wishing Sky-Lanterns (style-gated palette)
    _buildWishingLanterns() {
        const isNatural = this.skyStyle === 1;
        const COUNT = 28;
        this.lanternCount = COUNT;
        this.lanternPos = new Float32Array(COUNT * 3);
        this.lanternBaseX = new Float32Array(COUNT);
        this.lanternSpeeds = new Float32Array(COUNT);
        this.lanternPhases = new Float32Array(COUNT);
        const sizes = new Float32Array(COUNT);
        const colors = new Float32Array(COUNT * 3);

        const cAmber = new THREE.Color('#ffb703');
        const cWarmGold = new THREE.Color('#fde68a');
        const cAccent = new THREE.Color(isNatural ? '#fef3c7' : '#fda4af');

        for (let i = 0; i < COUNT; i++) {
            this._respawnLantern(i, true);
            sizes[i] = 1.45 + Math.random() * 1.10;
            const pick = i % 3 === 0 ? cAccent : (i % 2 === 0 ? cAmber : cWarmGold);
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
                uPixelRatio: { value: this.pixelRatio },
                uOpacity: { value: 0.0 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.lanternPoints = new THREE.Points(geo, this.lanternMat);
        this.lanternPoints.frustumCulled = false;
        this.lanternPoints.renderOrder = -12;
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

    // High-Res Stardust Constellation Reindeer Sleigh + Live Sparkling Circular Trail!
    _buildStardustSleigh() {
        const isNatural = this.skyStyle === 1;
        const cw = 768, ch = 192;
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');

        // Luminous Champagne-Gold stardust silhouette (facing right ->)
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#ffd166';
        ctx.fillStyle = '#fff3d6';
        ctx.strokeStyle = '#fde68a';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const drawReindeer = (rx, ry, sc) => {
            ctx.save();
            ctx.translate(rx, ry);
            ctx.scale(sc, sc);

            ctx.beginPath();
            ctx.ellipse(0, 0, 26, 11, -0.14, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(16, -6);
            ctx.quadraticCurveTo(28, -22, 34, -30);
            ctx.lineTo(47, -27);
            ctx.quadraticCurveTo(44, -20, 32, -19);
            ctx.quadraticCurveTo(26, -8, 20, 2);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.ellipse(-27, -6, 6, 3.5, 0.45, 0, Math.PI * 2);
            ctx.fill();

            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(18, 6); ctx.quadraticCurveTo(32, 14, 42, 6);
            ctx.moveTo(12, 8); ctx.quadraticCurveTo(24, 20, 31, 18);
            ctx.moveTo(-16, 6); ctx.quadraticCurveTo(-30, 18, -42, 22);
            ctx.moveTo(-10, 8); ctx.quadraticCurveTo(-22, 22, -30, 27);
            ctx.stroke();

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

        ctx.beginPath();
        ctx.arc(-22, -15, 14, 0, Math.PI * 2);
        ctx.arc(8, -16, 10, 0, Math.PI * 2);
        ctx.arc(10, -30, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(-62, 22);
        ctx.lineTo(48, 22);
        ctx.quadraticCurveTo(68, 22, 72, 6);
        ctx.moveTo(-32, 12); ctx.lineTo(-32, 22);
        ctx.moveTo(22, 12); ctx.lineTo(22, 22);
        ctx.stroke();
        ctx.restore();

        drawReindeer(395, 96, 0.92);
        drawReindeer(545, 84, 0.96);

        ctx.lineWidth = 2.0;
        ctx.strokeStyle = 'rgba(255, 225, 150, 0.85)';
        ctx.beginPath();
        ctx.moveTo(238, 96);
        ctx.quadraticCurveTo(315, 106, 415, 82);
        ctx.quadraticCurveTo(480, 92, 568, 70);
        ctx.stroke();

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
        tex.colorSpace = THREE.SRGBColorSpace;
        this.sleighMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false
        });

        this.sleighSprite = new THREE.Sprite(this.sleighMat);
        this.sleighSprite.scale.set(15.5, 3.88, 1);
        this.sleighSprite.visible = false;
        this.sleighSprite.renderOrder = -11;
        this.group.add(this.sleighSprite);

        // 140 Live Glittering Circular Fading Fairy Sparks (style-gated accent)
        const TRAIL_COUNT = 140;
        this.sleighTrailPos = new Float32Array(TRAIL_COUNT * 3);
        this.sleighTrailVel = new Float32Array(TRAIL_COUNT * 3);
        this.sleighTrailAge = new Float32Array(TRAIL_COUNT);
        this.sleighTrailLife = new Float32Array(TRAIL_COUNT);
        const tSizes = new Float32Array(TRAIL_COUNT);
        const tCols = new Float32Array(TRAIL_COUNT * 3);
        const tPhases = new Float32Array(TRAIL_COUNT);

        const cGold = new THREE.Color('#fde047');
        const cAccent = new THREE.Color(isNatural ? '#bae6fd' : '#f9a8d4');
        for (let i = 0; i < TRAIL_COUNT; i++) {
            this.sleighTrailAge[i] = 99;
            this.sleighTrailLife[i] = 1.0;
            this.sleighTrailPos[i * 3 + 1] = -999;
            tSizes[i] = 0.65 + Math.random() * 0.65;
            const c = i % 3 === 0 ? cAccent : cGold;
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
        tGeo.setAttribute('aAge', new THREE.BufferAttribute(this.sleighTrailAge, 1));
        tGeo.setAttribute('aLife', new THREE.BufferAttribute(this.sleighTrailLife, 1));

        this.sleighTrailMat = new THREE.ShaderMaterial({
            vertexShader: SPARK_TRAIL_VERT,
            fragmentShader: SPARK_TRAIL_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: this.pixelRatio }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.sleighTrailPoints = new THREE.Points(tGeo, this.sleighTrailMat);
        this.sleighTrailPoints.frustumCulled = false;
        this.sleighTrailPoints.renderOrder = -11;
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
        const isNatural = this.skyStyle === 1;
        const count = isNatural ? 1600 : 2600;
        const pos = new Float32Array(count * 3);
        const cols = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const phases = new Float32Array(count);
        const speeds = new Float32Array(count);
        const heroes = new Float32Array(count);

        const palette = isNatural
            ? [
                new THREE.Color('#ffffff'),
                new THREE.Color('#e0f2fe'),
                new THREE.Color('#dbeafe'),
                new THREE.Color('#fef9c3'),
                new THREE.Color('#f1f5f9')
            ]
            : [
                new THREE.Color('#ffffff'),
                new THREE.Color('#e0f2fe'),
                new THREE.Color('#fef3c7'),
                new THREE.Color('#ede9fe'),
                new THREE.Color('#fce7f3')
            ];

        for (let i = 0; i < count; i++) {
            let theta = Math.random() * Math.PI * 2;
            let cosPhi = 0.05 + Math.random() * 0.94;

            // Mildly bias ~24% of faint princess stars toward the diagonal Milky Way band
            if (!isNatural && i < count * 0.24) {
                for (let attempt = 0; attempt < 4; attempt++) {
                    const t = Math.random() * Math.PI * 2;
                    const cp = 0.08 + Math.random() * 0.90;
                    const sp = Math.sqrt(1 - cp * cp);
                    const dx = sp * Math.cos(t);
                    const dy = cp;
                    const dz = sp * Math.sin(t);
                    const mwDist = Math.abs(dx * 0.62 + dy * 0.72 - dz * 0.31 - 0.18);
                    if (mwDist < 0.22 + Math.random() * 0.14) {
                        theta = t;
                        cosPhi = cp;
                        break;
                    }
                }
            }

            const phi = Math.acos(cosPhi);
            const r = 114 + Math.random() * 40;
            pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.cos(phi) - 2;
            pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

            // Power-law star magnitudes: many sharp pinpricks, a handful of bright hero stars
            const u = Math.random();
            const isHero = !isNatural && u > 0.982;
            heroes[i] = isHero ? 1.0 : 0.0;
            sizes[i] = isHero
                ? (6.8 + Math.random() * 3.6)
                : (1.45 + Math.pow(u, 3.0) * (isNatural ? 2.4 : 2.9));

            phases[i] = Math.random();
            speeds[i] = 0.8 + Math.random() * 2.4;

            const pick = palette[i % palette.length];
            const bright = isHero
                ? (1.0 + Math.random() * 0.16)
                : (0.55 + Math.pow(u, 0.85) * 0.50);
            cols[i * 3] = pick.r * bright;
            cols[i * 3 + 1] = pick.g * bright;
            cols[i * 3 + 2] = pick.b * bright;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('aColor', new THREE.BufferAttribute(cols, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
        geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
        geo.setAttribute('aHero', new THREE.BufferAttribute(heroes, 1));

        this.starsMat = new THREE.ShaderMaterial({
            vertexShader: STAR_VERT,
            fragmentShader: STAR_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: this.pixelRatio },
                uOpacity: { value: 0.45 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.starPoints = new THREE.Points(geo, this.starsMat);
        this.starPoints.renderOrder = -14;
        this.group.add(this.starPoints);
    }

    _buildMeteorPool() {
        this.meteorPool = [];
        this.meteorHeadTex = this._createGlowTexture(64, 0.18);
        const SEGMENTS = 36;

        for (let m = 0; m < 3; m++) {
            const positions = new Float32Array(SEGMENTS * 3);
            const colors = new Float32Array(SEGMENTS * 3);
            const sizes = new Float32Array(SEGMENTS);
            const alphas = new Float32Array(SEGMENTS);

            for (let s = 0; s < SEGMENTS; s++) {
                const frac = s / (SEGMENTS - 1);
                sizes[s] = THREE.MathUtils.lerp(2.1, 0.55, Math.pow(frac, 0.72));
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
            geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
            geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

            const streakMat = new THREE.ShaderMaterial({
                vertexShader: METEOR_TRAIL_VERT,
                fragmentShader: METEOR_TRAIL_FRAG,
                uniforms: {
                    uPixelRatio: { value: this.pixelRatio }
                },
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const streak = new THREE.Points(geo, streakMat);
            streak.visible = false;
            streak.frustumCulled = false;
            streak.renderOrder = -12;

            const headMat = new THREE.SpriteMaterial({
                map: this.meteorHeadTex,
                color: 0xffffff,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                fog: false
            });
            const head = new THREE.Sprite(headMat);
            head.scale.set(2.1, 2.1, 1);
            head.visible = false;
            head.renderOrder = -12;

            this.group.add(streak);
            this.group.add(head);

            this.meteorPool.push({
                active: false,
                line: streak,
                streak,
                streakMat,
                head,
                positions,
                colors,
                alphas,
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
        slot.streak.visible = true;
        slot.head.visible = true;

        for (let s = 0; s < slot.segments; s++) {
            slot.positions[s * 3] = slot.x;
            slot.positions[s * 3 + 1] = slot.y;
            slot.positions[s * 3 + 2] = slot.z;
            slot.alphas[s] = 0;
        }
    }

    onResize(pixelRatio) {
        this._syncPixelRatio(this._resolvePixelRatio(pixelRatio));
    }

    reset() {
        this.skyMat.uniforms.uReveal.value = 0.42;
        this.moonMat.opacity = 0.18;
        this.starsMat.uniforms.uOpacity.value = 0.42;
        this.meteorCooldown = 3.2;
        this.sleighCooldown = 18.5;
        this.sleighState.active = false;
        this.sleighSprite.visible = false;
        if (this.sleighTrailAge) {
            this.sleighTrailAge.fill(99);
            this.sleighTrailPoints.geometry.attributes.aAge.needsUpdate = true;
        }
        this.meteorPool.forEach(m => {
            m.active = false;
            m.streak.visible = false;
            m.head.visible = false;
        });
    }

    update(dt, elapsed, assembleTime) {
        const reveal = 0.46 + 0.54 * THREE.MathUtils.smoothstep(assembleTime, 1.2, 9.5);
        this.skyMat.uniforms.uTime.value = elapsed;
        this.skyMat.uniforms.uReveal.value = reveal;

        this.moonMat.opacity = THREE.MathUtils.smoothstep(assembleTime, 1.0, 8.5) * 0.94;
        this.starsMat.uniforms.uTime.value = elapsed;
        this.starsMat.uniforms.uOpacity.value = 0.48 + 0.50 * reveal;
        this.starPoints.rotation.y = elapsed * 0.005;

        // 1. Update Distant Rising Wishing Sky-Lanterns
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
        let spawnedTrail = false;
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
                    spawnedTrail = true;
                }
            }
        }

        let anySleighTrail = spawnedTrail;
        const TRAIL_COUNT = this.sleighTrailAge.length;
        for (let i = 0; i < TRAIL_COUNT; i++) {
            if (this.sleighTrailAge[i] >= this.sleighTrailLife[i]) {
                continue;
            }
            anySleighTrail = true;
            this.sleighTrailAge[i] += dt;
            this.sleighTrailPos[i * 3] += this.sleighTrailVel[i * 3] * dt;
            this.sleighTrailPos[i * 3 + 1] += this.sleighTrailVel[i * 3 + 1] * dt;
        }
        if (anySleighTrail) {
            this.sleighTrailPoints.geometry.attributes.position.needsUpdate = true;
            this.sleighTrailPoints.geometry.attributes.aAge.needsUpdate = true;
            if (spawnedTrail) {
                this.sleighTrailPoints.geometry.attributes.aLife.needsUpdate = true;
            }
        }

        // 3. Wishing Meteors (tapered point streaks, textured glow heads, zero per-frame Color allocs)
        if (assembleTime > 5.5) {
            this.meteorCooldown -= dt;
            if (this.meteorCooldown <= 0) {
                this.meteorCooldown = 3.8 + Math.random() * 4.2;
                this.spawnWishingMeteor();
            }
        }

        const primaryMeteorCol = this.skyStyle === 1 ? METEOR_ICE : METEOR_SAKURA;

        for (const m of this.meteorPool) {
            if (!m.active) continue;
            m.age += dt;
            if (m.age >= m.life) {
                m.active = false;
                m.streak.visible = false;
                m.head.visible = false;
                continue;
            }

            m.x += m.vx * dt;
            m.y += m.vy * dt;
            m.vy -= 4.2 * dt;

            const env = Math.sin((m.age / m.life) * Math.PI);
            const tailSpan = 0.24;
            const midColor = m.hueMode === 0 ? primaryMeteorCol : METEOR_CYAN;

            for (let s = 0; s < m.segments; s++) {
                const frac = s / (m.segments - 1);
                const backT = frac * tailSpan;
                m.positions[s * 3] = m.x - m.vx * backT;
                m.positions[s * 3 + 1] = m.y - m.vy * backT;
                m.positions[s * 3 + 2] = m.z;

                const fade = Math.pow(1 - frac, 1.85) * env;
                if (frac < 0.35) {
                    _meteorCol.copy(METEOR_HEAD).lerp(midColor, frac / 0.35);
                } else {
                    _meteorCol.copy(midColor).lerp(METEOR_GOLD, (frac - 0.35) / 0.65);
                }
                m.colors[s * 3] = _meteorCol.r;
                m.colors[s * 3 + 1] = _meteorCol.g;
                m.colors[s * 3 + 2] = _meteorCol.b;
                m.alphas[s] = fade * 0.92;
            }

            m.streak.geometry.attributes.position.needsUpdate = true;
            m.streak.geometry.attributes.aColor.needsUpdate = true;
            m.streak.geometry.attributes.aAlpha.needsUpdate = true;

            m.head.position.set(m.x, m.y, m.z);
            m.head.material.opacity = env * 0.92;
        }
    }
}
