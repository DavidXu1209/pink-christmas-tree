// ============================================================================
// Royal Multi-Tone 3D Particle & Sculptural Ornament Christmas Tree
// - 24,000 Custom-Shader GPU Particles blending Romantic Sakura Pink, Champagne
//   Gold, Velvet Berry, PLUS jewel-like Tiffany Ice-Cyan, Warm Amber, Lavender
//   & Pearl fairy lights!
// - Real 3D Sculptural Decorations blooming onto the boughs as tree completes:
//     * Twin 3D Flowing Satin/Light Helical Ribbons (Gold & Ice-Pink)
//     * 68 PBR Metallic Mirror Baubles, Faceted Ice-Diamond Crystals, Bows & Canes
//     * Grounded Warm-Lit Tree Trunk + Celestial Astrolabe Rings around Top Star
// - Seamless morphing: TREE <-> SCATTER (Nebula) <-> HEART (3D Beating Heart)
// ============================================================================

import * as THREE from 'three';

const TREE_PARTICLE_COUNT = 24000;
const PRINCESS_TREE_PARTICLE_COUNT = 34500;
const GROUND_PARTICLE_COUNT = 950;
const SNOW_PARTICLE_COUNT = 2800;
const PIONEER_COUNT = 16;

// Shared foliage envelope for boughs, velvet core, garlands, fairy bulbs, ribbons & ornaments.
// The skirt hem has to stay ~4 units above the snow (y = -12.25), otherwise the trunk hides behind it from the hero camera.
const FOLIAGE_BASE_Y = -7.60;
const FOLIAGE_TOP_Y = 11.60;
const FOLIAGE_BASE_R = 8.90;
const WHORLS = 13;
const WHORL_SPACING = (FOLIAGE_TOP_Y - FOLIAGE_BASE_Y) / (WHORLS - 1);

function getEffectivePixelRatio(options, explicitPr) {
    if (Number.isFinite(explicitPr) && explicitPr > 0) return explicitPr;
    if (options && Number.isFinite(options.pixelRatio) && options.pixelRatio > 0) return options.pixelRatio;
    if (options && options.renderer && typeof options.renderer.getPixelRatio === 'function') {
        return options.renderer.getPixelRatio();
    }
    const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    return Math.min(dpr, w < 800 ? 1.25 : 2);
}

export const PINK_THEMES = {
    symphony: {
        name: '梦幻樱粉流金 (默认)',
        tintA: new THREE.Color('#ff9ec6'), // Sakura pink, not rose-magenta
        tintB: new THREE.Color('#ffd4e8'), // Light blush
        tintC: new THREE.Color('#ffd166'), // Warm Champagne-Gold accents
        tintD: new THREE.Color('#8a4a63'), // Deep dusty-rose velvet shadow
        bloom: 0.28
    },
    aurora: {
        name: '极光冰粉星彩',
        tintA: new THREE.Color('#ff8ec4'),
        tintB: new THREE.Color('#38bdf8'), // Sakura Pink + Ice-Blue dual tone
        tintC: new THREE.Color('#fbbf24'),
        tintD: new THREE.Color('#3b0764'),
        bloom: 0.30
    },
    classic: {
        name: '玫瑰绯红鎏金',
        tintA: new THREE.Color('#f43f5e'),
        tintB: new THREE.Color('#fb7185'),
        tintC: new THREE.Color('#f59e0b'),
        tintD: new THREE.Color('#4c0519'),
        bloom: 0.28
    },
    rosegold: {
        name: '蜜桃紫罗兰',
        tintA: new THREE.Color('#f7a1c4'),
        tintB: new THREE.Color('#c084fc'),
        tintC: new THREE.Color('#fdba74'),
        tintD: new THREE.Color('#3b0764'),
        bloom: 0.30
    },
    festival: {
        name: '缤纷彩灯',
        tintA: new THREE.Color('#ff4d8d'),
        tintB: new THREE.Color('#38bdf8'),
        tintC: new THREE.Color('#ffd166'),
        tintD: new THREE.Color('#a78bfa'),
        bloom: 0.28
    },
    evergreen: {
        name: '翠绿圣诞彩饰',
        tintA: new THREE.Color('#2d8f4e'),
        tintB: new THREE.Color('#4ade80'),
        tintC: new THREE.Color('#166534'),
        tintD: new THREE.Color('#14532d'),
        bloom: 0.28
    }
};

const TREE_VERT = /* glsl */ `
    attribute vec3 aStartPos;
    attribute vec3 aScatterPos;
    attribute vec3 aHeartPos;
    attribute vec2 aTiming;
    attribute vec4 aMixWeights;
    attribute vec3 aAccentCol;   // Multi-color fairy light tint (Cyan / Gold / Lavender / Ruby)
    attribute float aAccentMix;  // 0 = use theme mix, >0 = blend jewel fairy-light color!
    attribute vec3 aProps;       // x = baseSize, y = randomPhase, z = role (0=needle, 1=ribbon, 2=bulb, 3=pioneer, 4=sakura)

    uniform float uAssembleTime;
    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uMorphScatter;
    uniform float uMorphHeart;
    uniform float uAudioBass;
    uniform float uAudioHigh;
    uniform float uGlowBoost;
    uniform float uPrincess;

    uniform vec3 uTintA;
    uniform vec3 uTintB;
    uniform vec3 uTintC;
    uniform vec3 uTintD;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vHotCore;
    varying float vNeedleAng;
    varying float vNeedleMask;
    varying float vRole;
    varying float vDepthAO;
    varying float vTwinkle;

    void main() {
        float delay = aTiming.x;
        float dur = aTiming.y;

        if (uAssembleTime < delay) {
            gl_PointSize = 0.0;
            vAlpha = 0.0;
            vNeedleAng = 0.0;
            vNeedleMask = 0.0;
            vRole = 0.0;
            vDepthAO = 1.0;
            vTwinkle = 0.0;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }

        float rawP = clamp((uAssembleTime - delay) / dur, 0.0, 1.0);
        float inv = 1.0 - rawP;
        float ease = 1.0 - inv * inv * inv;

        vec3 treePos = position;
        float landed = step(0.999, rawP);
        float phase = aProps.y * 6.2831853;
        float role = aProps.z;

        if (uPrincess > 0.5) {
            // Spatially coherent gentle winter breeze: trunk stays rooted, outer boughs & sakura tips sway softly
            float hNorm = clamp((position.y - (-7.9)) / 20.5, 0.0, 1.0);
            float radXZ = length(position.xz);
            float expectedR = max(1.0, 8.9 * pow(max(0.05, 1.0 - hNorm * 0.90), 0.85));
            float tipReach = clamp(radXZ / expectedR, 0.0, 1.25);
            float swayMask = landed * (1.0 - max(uMorphScatter, uMorphHeart))
                           * smoothstep(-8.2, -5.8, position.y)
                           * (0.28 + 0.72 * tipReach * tipReach);
            float gustA = sin(uTime * 0.95 + position.y * 0.24 + position.x * 0.16);
            float gustB = cos(uTime * 0.68 - position.z * 0.20 + position.y * 0.14);
            float flutter = sin(uTime * 2.45 + phase * 3.0) * (role > 3.5 ? 0.045 : 0.022);
            float swayAmp = (0.14 + hNorm * 0.16) * swayMask;
            treePos.x += (gustA * 0.85 + gustB * 0.30) * swayAmp + flutter * swayMask;
            treePos.z += (gustB * 0.65 - gustA * 0.22) * swayAmp;
            treePos.y += (sin(uTime * 1.45 + phase + position.y * 0.35) * 0.042 + gustA * 0.032) * swayMask;
        } else {
            treePos.y += sin(uTime * 1.8 + phase) * 0.045 * landed;
        }

        float galAngle = uTime * 0.16 + aProps.y * 6.2831;
        float cs = cos(galAngle * 0.35), sn = sin(galAngle * 0.35);
        vec3 scatterPos = vec3(
            aScatterPos.x * cs - aScatterPos.z * sn,
            aScatterPos.y + sin(uTime * 1.2 + phase) * 0.6,
            aScatterPos.x * sn + aScatterPos.z * cs
        );

        float heartBeat = 1.0 + (0.065 + uAudioBass * 0.11) * pow(max(0.0, sin(uTime * 3.4)), 3.0);
        vec3 heartPos = aHeartPos * heartBeat;

        vec3 finalTarget = mix(treePos, scatterPos, uMorphScatter);
        finalTarget = mix(finalTarget, heartPos, uMorphHeart);

        vec3 curPos = mix(aStartPos, finalTarget, ease);
        if (rawP < 1.0) {
            float swirlAng = (1.0 - ease) * (3.2 + aProps.y * 2.2);
            float sc = cos(swirlAng), ss = sin(swirlAng);
            vec2 xz = vec2(curPos.x * sc - curPos.z * ss, curPos.x * ss + curPos.z * sc);
            curPos.xz = mix(curPos.xz, xz, 1.0 - ease);
            curPos.y += sin(rawP * 3.1415926) * (2.6 + aProps.y * 2.5);
        }

        vec3 themeCol = uTintA * aMixWeights.x
                      + uTintB * aMixWeights.y
                      + uTintC * aMixWeights.z
                      + uTintD * aMixWeights.w;

        // Blend jewel fairy-light accents (Ice Cyan, Warm Gold, Lavender, Emerald, Ruby)
        // In HEART mode, gently warm accents toward romantic rose-gold
        float effectiveAccent = aAccentMix * (1.0 - uMorphHeart * 0.65);
        vec3 baseCol = mix(themeCol, aAccentCol, effectiveAccent);

        float sizeMult = 1.0;
        float hotCore = 0.26;
        float roleAlpha = 0.25;
        float twinkleOut = 0.0;

        if (role > 3.5) {
            // Layered 5-petal sakura blossom cluster perched on outer princess boughs
            float bloomPulse = 0.90 + 0.10 * sin(uTime * 2.1 + phase * 3.0);
            sizeMult *= bloomPulse * (1.0 + uAudioBass * 0.10);
            hotCore = 0.34;
            roleAlpha = 0.88;
            twinkleOut = 0.5 + 0.5 * sin(uTime * 2.8 + phase * 5.0);
        } else if (role > 2.5) {
            float inFlightBoost = (1.0 - ease) * 2.8 + sin(rawP * 3.14159) * 1.5;
            sizeMult += inFlightBoost;
            hotCore = 0.85;
            roleAlpha = mix(0.95, 0.48, landed);
        } else if (role > 0.5 && role < 1.5) {
            // Delicate Champagne-Gold & Sakura-Rose spiral shimmer (controlled so it NEVER blobs white!)
            float wave = 0.5 + 0.5 * sin(position.y * 0.65 - uTime * 3.6 + aProps.y * 1.5);
            sizeMult *= (0.85 + wave * (0.28 + uAudioBass * 0.35));
            baseCol *= (0.95 + wave * 0.32);
            hotCore = 0.35;
            roleAlpha = uPrincess > 0.5 ? 0.36 : 0.32;
            twinkleOut = wave;
        } else if (role > 1.5 && role < 2.5) {
            // Multi-color jewel fairy-light bulbs across the pink boughs!
            float tw = 0.55 + 0.45 * sin(uTime * 5.2 + phase * 4.0);
            sizeMult *= (0.85 + tw * 0.36 + uAudioHigh * 0.32);
            baseCol *= (0.95 + tw * 0.38);
            hotCore = uPrincess > 0.5 ? 0.58 : 0.38;
            roleAlpha = uPrincess > 0.5 ? 0.54 : 0.38;
            twinkleOut = pow(tw, 2.2);
        } else {
            float tw = 0.82 + 0.18 * sin(uTime * 3.1 + phase * 5.0);
            sizeMult *= tw * (0.98 + uAudioBass * 0.14);
            roleAlpha = uPrincess > 0.5 ? mix(0.86, 0.72, aMixWeights.w) : mix(0.80, 0.58, aMixWeights.w);
        }

        roleAlpha = mix(roleAlpha, max(roleAlpha, 0.48), max(uMorphScatter, uMorphHeart * 0.78));

        // Compute directional depth/AO shading for princess foliage so bough tiers read lush & 3D, never flat
        float depthAO = 1.0;
        if (uPrincess > 0.5 && (role < 0.5 || role > 3.5)) {
            float hNorm = clamp((position.y - (-7.6)) / 19.2, 0.0, 1.0);
            float radXZ = length(position.xz);
            float shellR = max(0.8, 8.9 * pow(max(0.05, 1.0 - hNorm * 0.90), 0.85));
            float radialAO = smoothstep(0.06, 0.90, radXZ / shellR);
            vec3 outDir = normalize(vec3(position.x, 0.35 + hNorm * 0.25, position.z) + vec3(0.0001));
            float keyLight = 0.5 + 0.5 * dot(outDir, normalize(vec3(0.45, 0.65, 0.60)));
            float moonRim = pow(max(0.0, dot(outDir, normalize(vec3(-0.48, 0.52, -0.62)))), 2.0) * radialAO;
            depthAO = mix(0.46, 1.22, radialAO * 0.66 + keyLight * 0.34);
            // Lift princess foliage to compensate for main.js uGlowBoost=0.50 while preserving deep rose shadows
            baseCol *= mix(0.86, 1.44, depthAO * 0.62);
            baseCol = mix(baseCol, baseCol * vec3(1.06, 0.94, 0.99), (1.0 - radialAO) * 0.42);
            // Subtle warm golden key-rim kiss on outer upper tips + cool moonstone back-left separation rim
            baseCol = mix(baseCol, uTintC * 1.22, smoothstep(0.58, 1.0, radialAO * keyLight) * (0.16 + hNorm * 0.18));
            baseCol = mix(baseCol, vec3(0.76, 0.88, 1.0), moonRim * 0.16);
        }

        float lockFlash = exp(-pow((rawP - 0.94) * 14.0, 2.0)) * (1.0 - step(10.3, uAssembleTime));
        sizeMult += lockFlash * 0.65;
        baseCol = mix(baseCol, vec3(1.0, 0.95, 0.92), lockFlash * 0.45);

        if (uAssembleTime > 9.1 && uAssembleTime < 10.8) {
            float sweepY = -12.0 + ((uAssembleTime - 9.1) / 1.4) * 26.0;
            float band = exp(-pow((position.y - sweepY) * 0.45, 2.0));
            sizeMult += band * 0.68;
            baseCol = mix(baseCol, vec3(1.0, 0.94, 0.88), band * 0.48);
        }

        float flightAlpha = mix(0.90, roleAlpha, ease);

        vColor = baseCol * uGlowBoost;
        vAlpha = smoothstep(0.0, 0.10, rawP) * flightAlpha;
        vHotCore = hotCore;
        vNeedleAng = atan(position.z, position.x + 0.0001) + (aProps.y - 0.5) * 1.15;
        vNeedleMask = step(role, 0.4) * landed * (1.0 - max(uMorphScatter, uMorphHeart));
        vRole = (role > 3.5) ? mix(0.0, role, landed * (1.0 - max(uMorphScatter, uMorphHeart))) : role;
        vDepthAO = depthAO;
        vTwinkle = twinkleOut * landed * (1.0 - max(uMorphScatter, uMorphHeart));

        vec4 mvPosition = modelViewMatrix * vec4(curPos, 1.0);
        gl_PointSize = aProps.x * sizeMult * uPixelRatio * (212.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const TREE_FRAG = /* glsl */ `
    uniform float uPrincess;
    varying vec3 vColor;
    varying float vAlpha;
    varying float vHotCore;
    varying float vNeedleAng;
    varying float vNeedleMask;
    varying float vRole;
    varying float vDepthAO;
    varying float vTwinkle;

    void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
        float orbD = length(uv);
        if (orbD > 1.0) discard;

        // Sakura 5-petal blossom shape (role == 4 in princess mode, only while landed in TREE)
        if (uPrincess > 0.5 && vRole > 3.5) {
            float ca = cos(vNeedleAng), sa = sin(vNeedleAng);
            vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
            float ang = atan(ruv.y, ruv.x);
            float petalWave = 0.5 + 0.5 * cos(ang * 5.0);
            // Delicate sakura petal notch at each tip
            float notch = 0.07 * pow(max(0.0, cos(ang * 10.0)), 6.0);
            float petalR = 0.42 + 0.54 * pow(petalWave, 0.72) - notch;
            float blossomMask = smoothstep(petalR + 0.06, petalR - 0.18, orbD);
            if (blossomMask <= 0.01) discard;
            float center = exp(-orbD * orbD * 18.0);
            float rimSheen = smoothstep(0.25, petalR, orbD) * 0.26;
            vec3 stamenCol = vec3(1.0, 0.84, 0.48) * 1.18;
            vec3 col = mix(vColor * (1.06 + rimSheen), stamenCol, center * 0.58);
            float peak = max(col.r, max(col.g, col.b));
            if (peak > 0.94) col *= (0.94 + (peak - 0.94) * 0.40) / peak;
            gl_FragColor = vec4(col, min(0.95, blossomMask * vAlpha));
            return;
        }

        // Princess fairy-bulb 4-point star sparkle glint on bright twinkle peaks
        if (uPrincess > 0.5 && vRole > 1.5 && vRole < 2.5 && vTwinkle > 0.01) {
            float ca = cos(vNeedleAng), sa = sin(vNeedleAng);
            vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
            float core = exp(-orbD * orbD * 10.5);
            float halo = pow(max(0.0, 1.0 - orbD), 2.4) * 0.52;
            float spikeH = exp(-abs(ruv.y) * 14.0) * smoothstep(1.0, 0.05, abs(ruv.x));
            float spikeV = exp(-abs(ruv.x) * 14.0) * smoothstep(1.0, 0.05, abs(ruv.y));
            float star = max(spikeH, spikeV) * vTwinkle * 0.85;
            float lum = core + halo + star;
            vec3 col = vColor * (1.28 + core * 0.65) + vec3(1.0, 0.94, 0.82) * (star * 0.45);
            float peak = max(col.r, max(col.g, col.b));
            if (peak > 1.15) col *= (1.15 + (peak - 1.15) * 0.35) / peak;
            gl_FragColor = vec4(col, min(0.98, lum * vAlpha));
            return;
        }

        // Anisotropic feathered velvet spruce needle spray when in TREE foliage mode, silky orb in HEART/SCATTER!
        float d = orbD;
        if (vNeedleMask > 0.01) {
            float ca = cos(vNeedleAng), sa = sin(vNeedleAng);
            vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
            float needleA = length(ruv * vec2(0.76, 1.56));
            float needleB = length(vec2(ruv.x * 0.90 + ruv.y * 0.54, -ruv.x * 0.54 + ruv.y * 0.90) * vec2(0.88, 1.62));
            float needleC = length(vec2(ruv.x * 0.90 - ruv.y * 0.54,  ruv.x * 0.54 + ruv.y * 0.90) * vec2(0.88, 1.62));
            float tuftD = min(needleA, min(needleB, needleC));
            if (uPrincess > 0.5) {
                // Extra fine 4th & 5th side fronds for velvety layered pine needle silhouettes
                float needleD = length(vec2(ruv.x * 0.68 + ruv.y * 0.74, -ruv.x * 0.74 + ruv.y * 0.68) * vec2(1.02, 1.68));
                float needleE = length(vec2(ruv.x * 0.68 - ruv.y * 0.74,  ruv.x * 0.74 + ruv.y * 0.68) * vec2(1.02, 1.68));
                tuftD = min(tuftD, min(needleD, needleE));
            }
            d = mix(orbD, tuftD, vNeedleMask * (uPrincess > 0.5 ? 0.86 : 0.72));
            if (d > 1.0) discard;
        }

        float core = exp(-d * d * (uPrincess > 0.5 ? 5.2 : 6.2));
        float glow = pow(max(0.0, 1.0 - d), 2.15) * (uPrincess > 0.5 ? 0.62 : 0.70);
        // Soft velvet edge sheen along needle tips in princess mode
        float velvetRim = (uPrincess > 0.5 && vNeedleMask > 0.5)
            ? smoothstep(0.35, 0.88, d) * (1.0 - d) * 0.42 * vDepthAO
            : 0.0;
        vec3 col = vColor * (1.14 + core * vHotCore * 0.45 + velvetRim);
        // Smooth highlight roll-off that preserves true multi-color hues without white-out
        float peakCap = uPrincess > 0.5 ? 0.90 : 0.78;
        float peak = max(col.r, max(col.g, col.b));
        if (peak > peakCap) {
            col *= (peakCap + (peak - peakCap) * 0.45) / peak;
        }
        gl_FragColor = vec4(col, min(0.96, (core + glow) * vAlpha));
    }
`;

const SNOW_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute float aPhase;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uGlobalAlpha;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vSpin;
    varying float vBokeh;

    void main() {
        vColor = aColor;
        float tw = 0.78 + 0.22 * sin(uTime * 2.6 + aPhase * 6.2831);
        vAlpha = uGlobalAlpha * tw;
        vSpin = uTime * (0.45 + fract(aPhase * 7.13) * 0.85) + aPhase * 6.2831;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mvPosition.z);
        // Foreground flakes close to camera (< 25 units) or large bokeh flakes bloom into soft aperture circles!
        vBokeh = clamp((25.0 - dist) / 11.0, 0.0, 1.0);
        if (aSize > 1.25) vBokeh = max(vBokeh, 0.82);

        float bokehScale = 1.0 + vBokeh * 0.85;
        gl_PointSize = aSize * bokehScale * uPixelRatio * (235.0 / dist);
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const SNOW_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    varying float vSpin;
    varying float vBokeh;

    void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
        float r = length(uv);
        if (r > 1.0) discard;

        // 1. Crisp 6-fold dendritic ice-crystal snowflake (Wang Zhaojun frost aesthetic!)
        float ca = cos(vSpin), sa = sin(vSpin);
        vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
        float ang = atan(ruv.y, ruv.x);

        float mainArms = pow(max(0.0, cos(ang * 6.0)), 10.0) * smoothstep(0.98, 0.12, r);
        float sideFronds = pow(max(0.0, cos(ang * 6.0 + (r - 0.52) * 9.0)), 6.0)
                         * exp(-pow((r - 0.54) * 5.2, 2.0)) * 0.72;
        float hexCore = exp(-r * r * 14.0) + exp(-pow((r - 0.28) * 9.0, 2.0)) * 0.35;
        float crystalAlpha = clamp(hexCore + mainArms * 0.92 + sideFronds, 0.0, 1.0) * smoothstep(1.0, 0.78, r);

        // 2. Cinematographic translucent foreground Bokeh lens circle (soft rim + dreamy interior)
        float bokehDisc = smoothstep(1.0, 0.74, r) * (0.34 + 0.30 * smoothstep(0.38, 0.84, r));

        float shapeAlpha = mix(crystalAlpha, bokehDisc, vBokeh);
        if (shapeAlpha <= 0.008) discard;

        vec3 col = vColor * mix(1.22, 1.05, vBokeh);
        gl_FragColor = vec4(col, min(0.88, shapeAlpha * vAlpha));
    }
`;

const PINE_CORE_VERT = /* glsl */ `
    uniform float uTime;
    uniform float uPrincess;
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    void main() {
        vUv = uv;
        vec3 pos = position;
        if (uPrincess > 0.5) {
            float swayMask = smoothstep(0.02, 0.18, uv.y);
            float worldY = position.y + 2.25;
            float gustA = sin(uTime * 0.95 + worldY * 0.24 + position.x * 0.16);
            float gustB = cos(uTime * 0.68 - position.z * 0.20 + worldY * 0.14);
            float swayAmp = (0.10 + uv.y * 0.13) * swayMask;
            pos.x += (gustA * 0.85 + gustB * 0.30) * swayAmp;
            pos.z += (gustB * 0.65 - gustA * 0.22) * swayAmp;
        }
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
    }
`;

const PINE_CORE_FRAG = /* glsl */ `
    uniform float uOpacity;
    uniform float uTierFreq;
    uniform float uTierPhase;
    uniform vec3 uTintA;
    uniform vec3 uTintB;
    uniform vec3 uTintC;
    uniform vec3 uTintD;
    uniform float uColorful;
    uniform float uEvergreen;
    uniform float uPrincess;
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    void main() {
        if (uOpacity <= 0.004) discard;
        // Wide velvet coverage (pow 0.50) so outer bough tips never get washed out by bright snow behind the tree!
        float facing = clamp(abs(dot(vNormalView, vViewDir)), 0.0, 1.0);
        float silhouette = pow(facing, uPrincess > 0.5 ? 0.58 : 0.50);

        // Whorl-aligned pine shading: tierWave 0 = drooping bough tips (lit sakura), -> 1 = deep hollow under the next tier
        float hNorm = vUv.y;
        float tierWave = fract(hNorm * uTierFreq + uTierPhase);
        float tierCrest = 1.0 - smoothstep(uPrincess > 0.5 ? 0.34 : 0.42, 0.92, tierWave);

        float bottomFeather = smoothstep(0.0, 0.024, hNorm);
        float topFeather = smoothstep(1.0, 0.93, hNorm);
        float alpha = clamp(silhouette * (uPrincess > 0.5 ? 1.26 : 1.32), 0.0, 0.95) * bottomFeather * topFeather * uOpacity;
        if (alpha <= 0.005) discard;

        vec3 col;
        if (uEvergreen > 0.5) {
            // Pure deep spruce green hollows & lit pine crests (zero plum/pink leak on blank evergreen site)
            float tierShade = 0.5 + 0.5 * sin(hNorm * 9.0 + vUv.x * 4.0);
            vec3 spruceHollow = uTintD * 0.56 + vec3(0.01, 0.032, 0.018);
            vec3 pineBody = uTintA * 0.52 + uTintB * 0.26 + uTintD * 0.22;
            col = mix(spruceHollow, pineBody, tierCrest * (0.78 + 0.22 * tierShade));
            col = mix(col, uTintC * 0.42 + uTintB * 0.14, smoothstep(0.72, 0.98, hNorm) * 0.28);
        } else if (uPrincess > 0.5) {
            // Deep dusty-rose velvet interior shadows contrasting luminous sakura crests & warm champagne-gold rim
            vec3 roseHollow = uTintD * 0.40 + vec3(0.04, 0.012, 0.032);
            vec3 sakuraVelvet = uTintA * 0.46 + uTintB * 0.18 + uTintD * 0.16;
            vec3 blushRim = uTintB * 0.62 + uTintC * 0.16;
            float lobeShade = 0.5 + 0.5 * sin(vUv.x * 62.8318 + hNorm * 18.0);
            float crest = tierCrest * (0.72 + 0.28 * lobeShade);
            col = mix(roseHollow, sakuraVelvet, crest);
            // Soft velvet Fresnel rim along silhouettes so layered boughs pop against the twilight sky
            float rim = pow(1.0 - facing, 2.2) * tierCrest;
            col = mix(col, blushRim, rim * 0.48);
            // Subtle warm champagne-gold glow near the top star
            col = mix(col, uTintC * 0.50 + uTintB * 0.18, smoothstep(0.68, 0.98, hNorm) * 0.46);
        } else {
            vec3 plumHollow = uTintD * 0.72 + vec3(0.06, 0.015, 0.12);
            vec3 sakuraBody = uTintA * 0.36 + uTintB * 0.16 + uTintD * 0.24;
            vec3 goldCrown  = vec3(0.42, 0.24, 0.14);
            vec3 frostSkirt = vec3(0.26, 0.16, 0.34);

            col = mix(plumHollow, sakuraBody, tierCrest);
            // Subtle vertical ombre: warm champagne-peach glow near Top Star, dreamy lavender-rose richness on wide lower skirt!
            col = mix(col, goldCrown, smoothstep(0.70, 0.98, hNorm) * 0.45);
            col = mix(col, frostSkirt, smoothstep(0.28, 0.0, hNorm) * (1.0 - facing) * 0.42);
        }
        if (uColorful > 0.5) {
            float spin = fract(hNorm * 4.5 + vUv.x * 1.6);
            vec3 bandCol = vec3(0.72, 0.22, 0.40);
            if (spin < 0.16) bandCol = vec3(0.72, 0.22, 0.40);
            else if (spin < 0.33) bandCol = vec3(0.78, 0.52, 0.16);
            else if (spin < 0.50) bandCol = vec3(0.16, 0.42, 0.72);
            else if (spin < 0.66) bandCol = vec3(0.42, 0.26, 0.68);
            else if (spin < 0.83) bandCol = vec3(0.16, 0.52, 0.36);
            else bandCol = vec3(0.78, 0.36, 0.24);
            col = mix(col, bandCol * 0.70, 0.50);
        }
        gl_FragColor = vec4(col, alpha);
    }
`;

const GODRAY_VERT = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
    }
`;

const GODRAY_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uOpacity;
    uniform float uPrincess;
    uniform float uEvergreen;
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    void main() {
        if (uOpacity <= 0.002) discard;
        // Soft grazing vanish so cone silhouette has ZERO visible edge!
        float facing = pow(abs(dot(vNormalView, vViewDir)), 1.85);
        // vUv.y: 1.0 = Top Star apex, 0.0 = ice lake base
        float verticalFade = smoothstep(0.0, 0.26, vUv.y) * pow(vUv.y, 1.15);
        float ang = vUv.x * 6.2831853;
        float shafts = 0.52 + 0.48 * sin(ang * 9.0 + uTime * 0.32) * cos(ang * 5.0 - uTime * 0.21);

        vec3 topGold = vec3(1.0, 0.84, 0.52);
        vec3 midCol = vec3(1.0, 0.38, 0.68);
        if (uEvergreen > 0.5) {
            // Neutral pine-silver & pale star-gold rays so zero pink leaks onto the blank evergreen tree
            topGold = vec3(1.0, 0.90, 0.68);
            midCol = vec3(0.42, 0.72, 0.56);
        } else if (uPrincess > 0.5) {
            topGold = vec3(1.0, 0.84, 0.45);
            midCol = vec3(1.0, 0.62, 0.78);
        }
        vec3 col = mix(midCol, topGold, smoothstep(0.35, 0.95, vUv.y));
        float alpha = facing * verticalFade * shafts * uOpacity;
        gl_FragColor = vec4(col, alpha);
    }
`;

const SIMPLE_GLOW_VERT = /* glsl */ `
    attribute float aSize;
    attribute vec3 aColor;
    attribute float aPhase;

    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uGlobalAlpha;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vHotCore;
    varying float vNeedleAng;
    varying float vNeedleMask;
    varying float vRole;
    varying float vDepthAO;
    varying float vTwinkle;

    void main() {
        vColor = aColor;
        float tw = 0.7 + 0.3 * sin(uTime * 2.4 + aPhase * 6.2831);
        vAlpha = uGlobalAlpha * tw;
        vHotCore = 0.35;
        vNeedleAng = 0.0;
        vNeedleMask = 0.0;
        vRole = 0.0;
        vDepthAO = 1.0;
        vTwinkle = 0.0;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (250.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

// Flowing satin-light shader for the 3D Helical Tree Ribbons!
const RIBBON_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const RIBBON_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uColA;
    uniform vec3 uColB;
    varying vec2 vUv;

    void main() {
        if (uOpacity <= 0.005) discard;
        // Traveling golden-crystal light pulse up the spiral ribbon
        float pulse = 0.55 + 0.45 * sin(vUv.x * 28.0 - uTime * 4.2);
        float edgeGlow = 1.0 - abs(vUv.y - 0.5) * 1.6;
        vec3 col = mix(uColA, uColB, pulse) * (0.85 + pulse * 0.65);
        float alpha = clamp(edgeGlow, 0.15, 1.0) * uOpacity * (0.55 + 0.45 * pulse);
        gl_FragColor = vec4(col, alpha);
    }
`;

export class PinkParticleChristmasTree {
    constructor(scene, camera, audioEngine = null, options = {}) {
        this.scene = scene;
        this.camera = camera;
        this.audio = audioEngine;
        this.colorful = !!(options && options.colorful);
        this.evergreen = !!(options && options.evergreen);
        this.isPrincess = !this.evergreen && !this.colorful;
        this._options = options || {};
        this.pixelRatio = getEffectivePixelRatio(this._options);

        this.rootGroup = new THREE.Group();
        this.scene.add(this.rootGroup);

        this.decorGroup = new THREE.Group();
        this.rootGroup.add(this.decorGroup);

        this.photoGroup = new THREE.Group();
        this.rootGroup.add(this.photoGroup);
        this.photoCards = [];
        this.focusedPhoto = null;

        this.mode = 'TREE';
        this.morphScatter = 0;
        this.morphHeart = 0;

        this.snowDensity = 1.0;
        this.pioneerArrivals = [];
        this.ornamentMeshes = [];

        this._buildVelvetPineCore();
        this._buildTreeParticles();
        this._buildSculpturalDecorations();
        this._buildPioneerCometTrails();
        this._buildTopBethlehemStar();
        this._buildMirrorRippleGround();
        this._buildPinkSnow();
    }

    // Volumetric Scalloped Velvet-Berry & Sakura Inner Pine Core (renderOrder = 0)
    // Tucked inside the needle tips and ending above the skirt hem, so it never hides the trunk below the tree.
    _buildVelvetPineCore() {
        const coreBottomY = FOLIAGE_BASE_Y - 0.30;
        const coreTopY = 12.40;
        const coreH = coreTopY - coreBottomY;
        const bottomR = FOLIAGE_BASE_R * 0.90;
        const tierFreq = coreH / WHORL_SPACING;
        const tierPhase = (coreBottomY - (FOLIAGE_BASE_Y - 0.80)) / WHORL_SPACING;
        const radialSegs = 72;
        const heightSegs = 64;
        const geo = new THREE.CylinderGeometry(0.18, bottomR, coreH, radialSegs, heightSegs, true);
        const pos = geo.attributes.position;

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const hNorm = THREE.MathUtils.clamp((y + coreH * 0.5) / coreH, 0, 1);
            const ang = Math.atan2(z, x);

            // Tapered conical spruce envelope + whorl-aligned scalloped tiers + organic branch lobes
            let baseR = bottomR * Math.pow(1.0 - hNorm * 0.95, 0.85);
            const tierPos = hNorm * tierFreq + tierPhase;
            const tierFrac = tierPos - Math.floor(tierPos);
            let tierScallop = 0.82 + 0.18 * Math.pow(1.0 - tierFrac, 1.20);
            let lobe = 0.93 + 0.07 * Math.sin(ang * 16.0 + hNorm * 22.0);
            if (this.isPrincess) {
                // Soft bell-curved spruce silhouette + deeper asymmetric branch lobes (breaks up flat cone!)
                baseR *= (1.0 + 0.065 * Math.sin(hNorm * Math.PI * 1.15) - 0.04 * Math.pow(hNorm, 1.8));
                tierScallop = 0.74 + 0.26 * Math.pow(1.0 - tierFrac, 1.38);
                lobe = 0.88 + 0.08 * Math.sin(ang * 11.0 + hNorm * 19.0) + 0.045 * Math.cos(ang * 7.0 - hNorm * 13.0);
            }
            const targetR = baseR * tierScallop * lobe;

            pos.setX(i, Math.cos(ang) * targetR);
            pos.setZ(i, Math.sin(ang) * targetR);
        }
        geo.computeVertexNormals();

        const defaultTheme = this.evergreen
            ? PINK_THEMES.evergreen
            : (this.colorful ? PINK_THEMES.festival : PINK_THEMES.symphony);
        this.pineCoreMat = new THREE.ShaderMaterial({
            vertexShader: PINE_CORE_VERT,
            fragmentShader: PINE_CORE_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0 },
                uTierFreq: { value: tierFreq },
                uTierPhase: { value: tierPhase },
                uColorful: { value: this.colorful ? 1 : 0 },
                uEvergreen: { value: this.evergreen ? 1 : 0 },
                uPrincess: { value: this.isPrincess ? 1 : 0 },
                uTintA: { value: defaultTheme.tintA.clone() },
                uTintB: { value: defaultTheme.tintB.clone() },
                uTintC: { value: defaultTheme.tintC.clone() },
                uTintD: { value: defaultTheme.tintD.clone() }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending
        });

        this.pineCoreMesh = new THREE.Mesh(geo, this.pineCoreMat);
        this.pineCoreMesh.position.y = coreBottomY + coreH * 0.5;
        this.pineCoreMesh.renderOrder = 0;
        // Live-sync uPixelRatio to renderer.getPixelRatio() before particle draws (matches main.js 1.25 phone cap)
        this.pineCoreMesh.onBeforeRender = (renderer) => {
            if (!renderer || typeof renderer.getPixelRatio !== 'function') return;
            const pr = renderer.getPixelRatio();
            if (pr > 0 && pr !== this.pixelRatio) {
                this.pixelRatio = pr;
                if (this.treeMaterial) this.treeMaterial.uniforms.uPixelRatio.value = pr;
                if (this.cometMaterial) this.cometMaterial.uniforms.uPixelRatio.value = pr;
                if (this.groundMaterial) this.groundMaterial.uniforms.uPixelRatio.value = pr;
                if (this.snowMaterial) this.snowMaterial.uniforms.uPixelRatio.value = pr;
            }
        };
        this.rootGroup.add(this.pineCoreMesh);
    }

    _buildTreeParticles() {
        const particleCount = this.isPrincess ? PRINCESS_TREE_PARTICLE_COUNT : TREE_PARTICLE_COUNT;
        const positions = new Float32Array(particleCount * 3);
        const startPositions = new Float32Array(particleCount * 3);
        const scatterPositions = new Float32Array(particleCount * 3);
        const heartPositions = new Float32Array(particleCount * 3);
        const timings = new Float32Array(particleCount * 2);
        const mixWeights = new Float32Array(particleCount * 4);
        const accentCols = new Float32Array(particleCount * 3);
        const accentMixes = new Float32Array(particleCount);
        const props = new Float32Array(particleCount * 3);

        // Rich multi-tone secondary palette complementing the Sakura-Pink main body!
        const jewelLights = [
            new THREE.Color('#ffd166'), // 0: Warm Champagne Fairy Gold
            new THREE.Color('#38bdf8'), // 1: Aurora Frost Ice-Blue
            new THREE.Color('#c084fc'), // 2: Dreamy Wisteria Lavender
            new THREE.Color('#ff9a8b'), // 3: Sunset Peach-Coral
            new THREE.Color('#34d399'), // 4: Mint-Aurora Emerald
            new THREE.Color('#f0f9ff'), // 5: Crisp Winter Rime-Snow White
            new THREE.Color('#fb7185')  // 6: Velvet Rose-Coral
        ];
        // Cohesive sakura-pink & champagne-gold princess palette (never magenta #ff1e7a)
        const princessAccents = [
            new THREE.Color('#ffd166'), // 0: Champagne Gold
            new THREE.Color('#fff2cc'), // 1: Warm Ivory Pearl
            new THREE.Color('#ffd4e8'), // 2: Soft Sakura Blush
            new THREE.Color('#ff9ec6'), // 3: True Sakura Pink
            new THREE.Color('#ffe1d6'), // 4: Creamy Peach-Blush
            new THREE.Color('#fff6fa'), // 5: Delicate Frost-Petal White
            new THREE.Color('#8a4a63')  // 6: Deep Dusty-Rose Shadow
        ];

        // 13 overlapping whorls of radiating spruce boughs (~170 primary branches) between FOLIAGE_BASE_Y and FOLIAGE_TOP_Y
        const boughs = [];
        for (let w = 0; w < WHORLS; w++) {
            const wNorm = w / (WHORLS - 1); // 0 = bottom wide skirt, 1 = upper crown
            const baseY = FOLIAGE_BASE_Y + w * WHORL_SPACING;
            const branchCount = Math.max(7, Math.round(20 - wNorm * 13));
            let baseLen = FOLIAGE_BASE_R * Math.pow(1.0 - wNorm * 0.92, 0.86);
            if (this.isPrincess) {
                // Graceful slightly fuller mid-lower bell curve + subtle alternating whorl swell (less rigid cone)
                const tierWave = (w % 2 === 0) ? 1.055 : 0.945;
                baseLen *= (1.0 + 0.065 * Math.sin(wNorm * Math.PI * 1.15) - 0.035 * Math.pow(wNorm, 1.8)) * tierWave;
            }
            const whorlTwist = w * 1.18;
            // Bottom two whorls sweep out nearly level, giving the skirt a crisp hem above the trunk, gifts & pets
            const skirtGuard = w === 0 ? 0.40 : (w === 1 ? 0.75 : 1.0);

            for (let b = 0; b < branchCount; b++) {
                const az = (b / branchCount) * Math.PI * 2 + whorlTwist + (Math.random() - 0.5) * (this.isPrincess ? 0.24 : 0.16);
                const lenJitter = this.isPrincess ? (0.82 + Math.random() * 0.34) : (0.90 + Math.random() * 0.20);
                const len = baseLen * lenJitter;
                const droopBase = this.isPrincess ? (1.02 + Math.random() * 0.34) : (0.92 + Math.random() * 0.28);
                const droop = droopBase * (1.0 - wNorm * 0.50) * skirtGuard;
                boughs.push({
                    y: baseY + (Math.random() - 0.5) * (this.isPrincess ? 0.42 : 0.30),
                    az,
                    cosA: Math.cos(az),
                    sinA: Math.sin(az),
                    len,
                    droop,
                    wNorm,
                    skirtGuard,
                    areaWeight: len * len
                });
            }
        }

        // Cumulative foliage-area CDF (bough area ∝ len²) so needle density is uniform from the wide skirt to the crown
        const boughCdf = new Float32Array(boughs.length);
        let totalBoughWeight = 0;
        for (let bi = 0; bi < boughs.length; bi++) {
            totalBoughWeight += boughs[bi].areaWeight;
            boughCdf[bi] = totalBoughWeight;
        }

        const foliageSpan = FOLIAGE_TOP_Y - FOLIAGE_BASE_Y;
        const BULB_COUNT = this.isPrincess ? 420 : 300;
        const ribbonEnd = Math.floor(particleCount * (this.isPrincess ? 0.072 : 0.085));
        const barkEnd = Math.floor(particleCount * (this.isPrincess ? 0.098 : 0.115));
        const crownEnd = Math.floor(particleCount * (this.isPrincess ? 0.115 : 0.13));

        for (let i = 0; i < particleCount; i++) {
            const i3 = i * 3;
            const i4 = i * 4;
            const isPioneer = i < PIONEER_COUNT;

            let tx = 0, ty = 0, tz = 0;
            let wA = 0, wB = 0, wC = 0, wD = 0;
            let accCol = jewelLights[i % jewelLights.length];
            let accMix = 0.0;
            let baseSize = 1.0;
            let role = 0;

            if (isPioneer) {
                const hNorm = 0.08 + (i / (PIONEER_COUNT - 1)) * 0.86;
                ty = -9.5 + hNorm * 21.6;
                const r = 8.6 * Math.pow(1.0 - hNorm, 0.88);
                const ang = i * 1.65;
                tx = Math.cos(ang) * r;
                tz = Math.sin(ang) * r;
                wA = 0.45; wB = 0.20; wC = 0.35; wD = 0.0;
                accMix = (i % 3 === 0) ? 0.55 : 0.0;
                baseSize = 2.15;
                role = 3;
            } else if (i < PIONEER_COUNT + BULB_COUNT) {
                // Discrete Multi-Color Jewel Fairy Bulbs (area-weighted so wide lower tiers sparkle richly too!)
                const k = i - PIONEER_COUNT;
                const u = k / BULB_COUNT;
                const hNorm = 0.02 + (1.0 - Math.sqrt(1.0 - u * 0.96)) * 0.93;
                ty = FOLIAGE_BASE_Y - 0.40 + hNorm * (foliageSpan + 1.0);
                const tierFrac = (hNorm * 12.0) % 1.0;
                const flare = 0.76 + 0.32 * Math.pow(1.0 - tierFrac, 1.3);
                const r = (FOLIAGE_BASE_R - 0.05) * Math.pow(1.0 - hNorm, 0.86) * flare + 0.14;
                const ang = k * 2.399963;
                tx = Math.cos(ang) * r;
                tz = Math.sin(ang) * r;

                if (this.isPrincess) {
                    // Warm champagne-gold, ivory pearl & soft sakura-blush fairy bulbs (never harsh cyan/magenta)
                    const bulbPalette = [0, 0, 1, 2, 0, 3];
                    wA = 0.22; wB = 0.28; wC = 0.50; wD = 0.0;
                    accCol = princessAccents[bulbPalette[k % bulbPalette.length]];
                    accMix = 0.88;
                    baseSize = 1.75 + (k % 3) * 0.28;
                } else {
                    wA = 0.30; wB = 0.35; wC = 0.35; wD = 0.0;
                    accCol = jewelLights[k % 5]; // Gold, Ice-Blue, Lavender, Peach-Coral, Mint-Emerald!
                    accMix = 0.92;
                    baseSize = 1.68 + (k % 3) * 0.26;
                }
                role = 2;
            } else if (i < ribbonEnd) {
                // Triple Flowing Stardust Ribbons
                const strand = i % 3;
                const u = (i - (PIONEER_COUNT + BULB_COUNT)) / (ribbonEnd - (PIONEER_COUNT + BULB_COUNT));
                const hNorm = (1.0 - Math.sqrt(1.0 - Math.max(0, Math.min(1, u)) * 0.97)) * 0.96;
                ty = FOLIAGE_BASE_Y - 0.30 + hNorm * (foliageSpan + 1.2) + (Math.random() - 0.5) * 0.55;
                const baseR = (FOLIAGE_BASE_R + 0.05) * Math.pow(1.0 - hNorm, 0.86) + 0.18;
                const turns = 6.5;
                const ang = hNorm * Math.PI * 2.0 * turns + strand * (Math.PI * 2 / 3) + (Math.random() - 0.5) * 0.34;
                const radialJitter = (Math.random() - 0.5) * 0.55;
                tx = Math.cos(ang) * (baseR + radialJitter);
                tz = Math.sin(ang) * (baseR + radialJitter);

                if (this.isPrincess) {
                    if (strand === 0) {
                        wA = 0.10; wB = 0.12; wC = 0.78; wD = 0.0;
                        accCol = princessAccents[0]; // Champagne gold
                        accMix = 0.58;
                    } else if (strand === 1) {
                        wA = 0.38; wB = 0.44; wC = 0.18; wD = 0.0;
                        accCol = princessAccents[2]; // Soft sakura blush
                        accMix = 0.52;
                    } else {
                        wA = 0.20; wB = 0.42; wC = 0.38; wD = 0.0;
                        accCol = princessAccents[1]; // Warm ivory pearl
                        accMix = 0.50;
                    }
                } else if (strand === 0) {
                    // 24K Champagne-Gold Ribbon
                    wA = 0.12; wB = 0.14; wC = 0.74; wD = 0.0;
                    accCol = jewelLights[0];
                    accMix = 0.45;
                } else if (strand === 1) {
                    // Dreamy Lavender & Ice-Cyan Aurora Ribbon
                    wA = 0.28; wB = 0.36; wC = 0.36; wD = 0.0;
                    accCol = (i % 2 === 0) ? jewelLights[1] : jewelLights[2];
                    accMix = 0.68;
                } else {
                    // Warm Sunset Peach-Sakura Ribbon
                    wA = 0.46; wB = 0.34; wC = 0.20; wD = 0.0;
                    accCol = jewelLights[3];
                    accMix = 0.42;
                }
                baseSize = 0.92 + Math.random() * 0.44;
                role = 1;
            } else if (i < barkEnd) {
                // Rosewood bark flecks & root flare (y = -12.25 .. -7.95), climbing up into the skirt
                const tH = Math.random();
                ty = -12.25 + tH * 4.30;
                const rootFlare = 0.70 + Math.pow(1.0 - tH, 2.2) * 0.95;
                const tang = Math.random() * Math.PI * 2;
                const flute = 1.0 + 0.18 * Math.sin(tang * 5.0 + tH * 2.0);
                const tr = rootFlare * flute * (0.65 + 0.35 * Math.sqrt(Math.random()));
                tx = Math.cos(tang) * tr;
                tz = Math.sin(tang) * tr;
                if (Math.random() < 0.26) {
                    // Champagne-gold fairy-light glints winding up the bark
                    wA = 0.16; wB = 0.10; wC = 0.64; wD = 0.10;
                    accCol = jewelLights[0];
                    accMix = 0.35;
                    baseSize = 0.70 + Math.random() * 0.30;
                } else {
                    wA = 0.18; wB = 0.06; wC = 0.16; wD = 0.60;
                    baseSize = 0.66 + Math.random() * 0.30;
                }
                role = 0;
            } else if (i < crownEnd) {
                // Spire Crown Tip (y = 10.6 .. 12.8) — slender feathery pink-gold apex leading to Top Star
                const cNorm = Math.random();
                ty = 10.5 + cNorm * 2.35;
                const maxR = 1.45 * Math.pow(1.0 - cNorm, 0.92);
                const r = maxR * Math.pow(Math.random(), 0.55);
                const ang = Math.random() * Math.PI * 2;
                tx = Math.cos(ang) * r;
                tz = Math.sin(ang) * r;
                wA = 0.52; wB = 0.28; wC = 0.20; wD = 0.0;
                baseSize = 0.86 + Math.random() * 0.40;
                role = 0;
            } else {
                // 13-Whorl Fractal Feathered Spruce Boughs: Primary Bough -> Herringbone Sub-Twigs -> Fine Pine Needles!
                // Sample bough strictly proportional to branch surface area (binary search on boughCdf)
                const rTarget = Math.random() * totalBoughWeight;
                let lo = 0, hi = boughs.length - 1;
                while (lo < hi) {
                    const mid = (lo + hi) >> 1;
                    if (boughCdf[mid] < rTarget) lo = mid + 1;
                    else hi = mid;
                }
                const bough = boughs[lo];

                // Position s along primary branch (0.08 .. 1.0), biased toward leafy outer 2/3
                const s = 0.08 + 0.92 * Math.pow(Math.random(), 0.72);
                const mainDist = bough.len * s;

                // Natural spruce catenary droop + slight graceful upward curl at snowy outer tip!
                const tipCurl = Math.pow(Math.max(0, s - 0.72), 2.0) * 1.45;
                let bx = bough.cosA * mainDist;
                let bz = bough.sinA * mainDist;
                let by = bough.y - (s * 0.42 + s * s * 0.75 - tipCurl) * bough.droop;

                // Tangent & horizontal perpendicular vectors of the primary bough
                const perpX = -bough.sinA;
                const perpZ = bough.cosA;

                // 80% of particles sprout along paired herringbone lateral sub-twigs (±42° forward)!
                let twigFrac = 0;
                if (Math.random() < 0.82) {
                    const side = Math.random() < 0.5 ? -1 : 1;
                    // Discrete 7 pairs of feathered side-shoots per bough
                    const pairIdx = Math.floor(s * 7.5);
                    const subOriginS = Math.min(0.96, (pairIdx + 0.35) / 7.5);
                    const originDist = bough.len * subOriginS;
                    const originY = bough.y - (subOriginS * 0.42 + subOriginS * subOriginS * 0.75) * bough.droop;

                    // Sub-twig envelope: longest around middle of branch, tapering cleanly to tip!
                    const maxSubLen = bough.len * 0.32 * Math.sin(Math.min(1, subOriginS * 1.02) * Math.PI * 0.92) + 0.18;
                    twigFrac = Math.pow(Math.random(), 0.65);
                    const subDist = maxSubLen * twigFrac;

                    // Angled 42° forward toward branch tip (cos42 = 0.743, sin42 = 0.669)
                    const dirX = bough.cosA * 0.743 + perpX * side * 0.669;
                    const dirZ = bough.sinA * 0.743 + perpZ * side * 0.669;

                    bx = bough.cosA * originDist + dirX * subDist;
                    bz = bough.sinA * originDist + dirZ * subDist;
                    by = originY - subDist * 0.32 * bough.skirtGuard;
                }

                // Pine-needle tuft around the twig axis; skirt whorls bias upward so the hem stays crisp
                const needleRad = (0.16 + (1.0 - bough.wNorm) * 0.14) * Math.cbrt(Math.random());
                const nAng = Math.random() * Math.PI * 2;
                const nyBias = bough.skirtGuard < 1.0 ? 0.30 : 0.46;
                const nyOff = (Math.random() - nyBias) * (0.26 + (1.0 - bough.wNorm) * 0.22);
                tx = bx + Math.cos(nAng) * needleRad;
                ty = by + nyOff;
                tz = bz + Math.sin(nAng) * needleRad;

                const lowerPlushScale = 1.0 + (1.0 - bough.wNorm) * 0.10;
                const tipFactor = Math.max(s, twigFrac * 0.85);

                // Macro 3D botanical color-cluster waves (prevents sub-pixel averaging into flat monochrome pink!)
                const clusterA = Math.sin(tx * 0.52 + ty * 0.38 + 0.7) * Math.cos(tz * 0.52 - ty * 0.34);
                const clusterB = Math.sin(tx * 0.44 - tz * 0.48 + ty * 0.29);

                if (this.colorful) {
                    const dim = (color) => color.clone().multiplyScalar(0.64);
                    const bands = [6, 0, 1, 2, 4, 3].map((i) => dim(jewelLights[i]));
                    const band = ((Math.floor((clusterA + 1) * 1.5) + Math.floor((clusterB + 1) * 1.5) * 3) % 6 + 6) % 6;
                    if (tipFactor > 0.9 && nyOff > 0.05 && clusterB > 0.45) {
                        wA = 0.28; wB = 0.22; wC = 0.18; wD = 0.16;
                        accCol = dim(jewelLights[5]);
                        accMix = 0.32;
                    } else if (tipFactor < 0.32) {
                        wA = 0.16; wB = 0.12; wC = 0.12; wD = 0.60;
                        accCol = bands[band];
                        accMix = 0.46;
                    } else {
                        wA = 0.22; wB = 0.18; wC = 0.16; wD = 0.18;
                        accCol = bands[band];
                        accMix = 0.60;
                    }
                    baseSize = (0.70 + Math.random() * 0.26) * lowerPlushScale;
                } else if (this.evergreen) {
                    const band = ((Math.floor((clusterA + 1) * 2.0) + Math.floor((clusterB + 1) * 1.8)) % 6 + 6) % 6;
                    if (tipFactor > 0.72 && (clusterA > 0.22 || clusterB > 0.28)) {
                        wA = 0.14; wB = 0.58; wC = 0.10; wD = 0.18;
                        accCol = jewelLights[band];
                        accMix = 0.58;
                    } else if (tipFactor < 0.30) {
                        wA = 0.12; wB = 0.42; wC = 0.08; wD = 0.38;
                        accMix = 0.18;
                    } else if (bough.wNorm > 0.78 && clusterA > 0.12) {
                        wA = 0.16; wB = 0.48; wC = 0.28; wD = 0.08;
                        accCol = jewelLights[0];
                        accMix = 0.42;
                    } else {
                        wA = 0.10; wB = 0.68; wC = 0.06; wD = 0.16;
                        if (clusterB > 0.35 && tipFactor > 0.45) {
                            accCol = jewelLights[(band + 2) % 6];
                            accMix = 0.38;
                        }
                    }
                    baseSize = (0.82 + Math.random() * 0.36) * lowerPlushScale;
                } else if (tipFactor > 0.70 && clusterA > 0.18 && nyOff > -0.02 && Math.random() < 0.36) {
                    // 1. Layered 5-Petal Sakura Blossom Clusters perched organically on outer sweeping boughs!
                    const paleBlush = clusterB > 0.10;
                    wA = paleBlush ? 0.34 : 0.62;
                    wB = paleBlush ? 0.60 : 0.34;
                    wC = 0.06;
                    wD = 0.0;
                    accCol = paleBlush ? princessAccents[2] : princessAccents[3];
                    accMix = 0.48;
                    baseSize = (1.18 + Math.random() * 0.52) * lowerPlushScale;
                    role = 4;
                } else if (tipFactor > 0.88 && nyOff > 0.03 && (clusterB > 0.26 || (bough.wNorm < 0.24 && clusterB > 0.0))) {
                    // 2. Delicate Frost-Petal & Soft Blush Tips (~9% luminous winter frost without harsh cyan)
                    wA = 0.24; wB = 0.58; wC = 0.18; wD = 0.0;
                    accCol = princessAccents[5]; // Delicate frost-petal white
                    accMix = 0.62;
                    baseSize = (0.78 + Math.random() * 0.34) * lowerPlushScale;
                    role = 0;
                } else if (bough.wNorm > 0.78 && clusterA > 0.02) {
                    // 3. Soft Champagne-Gold Star-Crown Kiss cascading into Sakura-Pink
                    const crownT = (bough.wNorm - 0.78) / 0.22;
                    wA = 0.38 * (1.0 - crownT * 0.55); wB = 0.32; wC = 0.30 + 0.26 * crownT; wD = 0.0;
                    accCol = princessAccents[0]; // Champagne gold
                    accMix = 0.45 + crownT * 0.24;
                    baseSize = (0.78 + Math.random() * 0.36) * lowerPlushScale;
                    role = 0;
                } else if (clusterA > 0.52 && tipFactor > 0.44) {
                    // 4. Warm Champagne-Gold & Creamy Peach-Blush Velvet Sprays
                    wA = 0.36; wB = 0.34; wC = 0.30; wD = 0.0;
                    accCol = (clusterB > 0.05) ? princessAccents[0] : princessAccents[4];
                    accMix = 0.50;
                    baseSize = (0.78 + Math.random() * 0.36) * lowerPlushScale;
                    role = 0;
                } else if (tipFactor > 0.36) {
                    // 5. Dominant Romantic Sakura-Pink & Soft Blush Velvet Needles (#ff9ec6 / #ffd4e8)
                    const blushShift = 0.5 + 0.5 * clusterB;
                    wA = 0.48 + 0.26 * blushShift;
                    wB = 0.42 - 0.22 * blushShift;
                    wC = 0.04;
                    wD = 0.06;
                    baseSize = (0.78 + Math.random() * 0.36) * lowerPlushScale;
                    role = 0;
                } else {
                    // 6. Deep Dusty-Rose Velvet Inner Bough Shadows (#8a4a63, sculpts the 13 lush 3D tiers!)
                    wA = 0.26; wB = 0.10; wC = 0.04; wD = 0.60;
                    accCol = princessAccents[6];
                    accMix = 0.28;
                    baseSize = (0.76 + Math.random() * 0.34) * lowerPlushScale;
                    role = 0;
                }
            }

            positions[i3] = tx;
            positions[i3 + 1] = ty;
            positions[i3 + 2] = tz;

            const sAng = Math.random() * Math.PI * 2;
            const sRad = isPioneer ? (22 + Math.random() * 10) : (28 + Math.random() * 38);
            startPositions[i3] = Math.cos(sAng) * sRad;
            startPositions[i3 + 1] = (Math.random() - 0.35) * 42;
            startPositions[i3 + 2] = Math.sin(sAng) * sRad + (isPioneer ? 6 : 0);

            const gAng = Math.random() * Math.PI * 2;
            const gRad = 7 + Math.pow(Math.random(), 0.65) * 26;
            const armOffset = Math.sin(gAng * 2 + gRad * 0.22) * 2.2;
            scatterPositions[i3] = Math.cos(gAng) * gRad;
            scatterPositions[i3 + 1] = (Math.random() - 0.5) * 18 + armOffset * 0.5;
            scatterPositions[i3 + 2] = Math.sin(gAng) * gRad;

            // Plump Full-Winged 3D Cushion Heart (crisp outer silhouette + rounded pillow dome!)
            const ht = Math.random() * Math.PI * 2;
            const hFill = Math.pow(Math.random(), 0.36); // Biased toward outer surface for unmistakable heart outline
            const hx = 16 * Math.pow(Math.sin(ht), 3);
            const hy = 13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht);
            const domeProfile = Math.sqrt(Math.max(0.0, 1.0 - hFill * hFill * 0.92));
            const sideSign = Math.random() < 0.5 ? -1 : 1;
            const hz = sideSign * domeProfile * 4.8 * (0.75 + 0.25 * Math.random()) + (Math.random() - 0.5) * 0.65;
            heartPositions[i3] = hx * 0.74 * hFill;
            heartPositions[i3 + 1] = hy * 0.72 * hFill + 2.2;
            heartPositions[i3 + 2] = hz;

            let delay, duration;
            if (isPioneer) {
                delay = 0.12 + i * 0.145;
                duration = 0.92;
                this.pioneerArrivals.push({
                    index: i,
                    delay,
                    duration,
                    arrivalTime: delay + duration * 0.9,
                    fired: false,
                    start: new THREE.Vector3(startPositions[i3], startPositions[i3 + 1], startPositions[i3 + 2]),
                    target: new THREE.Vector3(tx, ty, tz)
                });
            } else {
                const normIdx = (i - PIONEER_COUNT) / (particleCount - PIONEER_COUNT);
                const accelCurve = Math.pow(normIdx, 0.36);
                delay = 2.05 + accelCurve * 6.80 + (Math.random() * 0.16);
                duration = 1.05 + Math.random() * 0.22;
            }

            timings[i * 2] = delay;
            timings[i * 2 + 1] = duration;

            mixWeights[i4] = wA;
            mixWeights[i4 + 1] = wB;
            mixWeights[i4 + 2] = wC;
            mixWeights[i4 + 3] = wD;

            accentCols[i3] = accCol.r;
            accentCols[i3 + 1] = accCol.g;
            accentCols[i3 + 2] = accCol.b;
            accentMixes[i] = accMix;

            props[i3] = baseSize;
            props[i3 + 1] = Math.random();
            props[i3 + 2] = role;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('aStartPos', new THREE.BufferAttribute(startPositions, 3));
        geo.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPositions, 3));
        geo.setAttribute('aHeartPos', new THREE.BufferAttribute(heartPositions, 3));
        geo.setAttribute('aTiming', new THREE.BufferAttribute(timings, 2));
        geo.setAttribute('aMixWeights', new THREE.BufferAttribute(mixWeights, 4));
        geo.setAttribute('aAccentCol', new THREE.BufferAttribute(accentCols, 3));
        geo.setAttribute('aAccentMix', new THREE.BufferAttribute(accentMixes, 1));
        geo.setAttribute('aProps', new THREE.BufferAttribute(props, 3));
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 90);

        const defaultTheme = this.evergreen
            ? PINK_THEMES.evergreen
            : (this.colorful ? PINK_THEMES.festival : PINK_THEMES.symphony);
        this.treeMaterial = new THREE.ShaderMaterial({
            vertexShader: TREE_VERT,
            fragmentShader: TREE_FRAG,
            uniforms: {
                uAssembleTime: { value: 0 },
                uTime: { value: 0 },
                uPixelRatio: { value: this.pixelRatio },
                uMorphScatter: { value: 0 },
                uMorphHeart: { value: 0 },
                uAudioBass: { value: 0 },
                uAudioHigh: { value: 0 },
                uGlowBoost: { value: 1.12 },
                uPrincess: { value: this.isPrincess ? 1 : 0 },
                uTintA: { value: defaultTheme.tintA.clone() },
                uTintB: { value: defaultTheme.tintB.clone() },
                uTintC: { value: defaultTheme.tintC.clone() },
                uTintD: { value: defaultTheme.tintD.clone() }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.treePoints = new THREE.Points(geo, this.treeMaterial);
        this.treePoints.frustumCulled = false;
        this.treePoints.renderOrder = 2;
        this.rootGroup.add(this.treePoints);
    }

    // Real 3D Sculpted Trunk, Snow Skirt, Draped Catenary Pearl Garlands, Volumetric God-Rays & 72 Ornaments!
    _buildSculpturalDecorations() {
        this.ribbonMats = [];

        // 0. Particle-Unified Rosewood Core + Royal Rose-Gold Celestial Pedestal Rings & Velvet Snow Cushion!
        this.trunkGroup = new THREE.Group();
        const trunkH = 4.6;
        const trunkGeo = new THREE.CylinderGeometry(0.50, 1.08, trunkH, 20, 8, false);
        const tPos = trunkGeo.attributes.position;
        for (let i = 0; i < tPos.count; i++) {
            const x = tPos.getX(i);
            const y = tPos.getY(i);
            const z = tPos.getZ(i);
            const ny = (y + trunkH * 0.5) / trunkH;
            const ang = Math.atan2(z, x);
            const rootButtress = 1.0 + Math.pow(1.0 - ny, 2.4) * 0.45 * (0.65 + 0.35 * Math.sin(ang * 5.0));
            tPos.setX(i, x * rootButtress);
            tPos.setZ(i, z * rootButtress);
        }
        trunkGeo.computeVertexNormals();

        // Tiny procedural vertical-bark bump texture so the trunk reads like grounded organic wood, never plastic
        let barkBumpTex = null;
        if (typeof document !== 'undefined') {
            const bCanvas = document.createElement('canvas');
            bCanvas.width = 128;
            bCanvas.height = 128;
            const bCtx = bCanvas.getContext('2d');
            if (bCtx) {
                bCtx.fillStyle = '#808080';
                bCtx.fillRect(0, 0, 128, 128);
                for (let x = 0; x < 128; x += 2) {
                    const shade = 70 + Math.floor((Math.sin(x * 0.47) * 0.5 + 0.5) * 85 + (Math.sin(x * 1.9) * 0.5 + 0.5) * 40);
                    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
                    bCtx.fillRect(x, 0, 2, 128);
                }
                barkBumpTex = new THREE.CanvasTexture(bCanvas);
                barkBumpTex.wrapS = THREE.RepeatWrapping;
                barkBumpTex.wrapT = THREE.RepeatWrapping;
                barkBumpTex.repeat.set(3, 2);
            }
        }

        const trunkMat = new THREE.MeshStandardMaterial(this.evergreen ? {
            color: 0x4a2e1b,
            emissive: 0x1a0f08,
            emissiveIntensity: 0.18,
            metalness: 0.0,
            roughness: 0.88,
            bumpMap: barkBumpTex,
            bumpScale: 0.06
        } : this.isPrincess ? {
            color: 0x5a2735,
            emissive: 0x240a14,
            emissiveIntensity: 0.22,
            metalness: 0.0,
            roughness: 0.86,
            bumpMap: barkBumpTex,
            bumpScale: 0.06
        } : {
            color: 0x6b2436,
            emissive: 0x3b0d1d,
            emissiveIntensity: 0.28,
            metalness: 0.0,
            roughness: 0.86,
            bumpMap: barkBumpTex,
            bumpScale: 0.05
        });
        const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
        trunkMesh.position.y = -12.25 + trunkH * 0.5;
        trunkMesh.renderOrder = -2;
        this.trunkGroup.add(trunkMesh);

        // Soft snow-bank root collar hugging the trunk seamlessly into the winter snowfield with grounded contact AO!
        const skirtGeo = new THREE.CircleGeometry(5.6, 56, 0, Math.PI * 2);
        skirtGeo.rotateX(-Math.PI / 2);
        this.snowSkirtMat = new THREE.ShaderMaterial({
            vertexShader: /* glsl */ `
                varying vec2 vLocalXZ;
                void main() {
                    vLocalXZ = position.xz;
                    float r = length(position.xz);
                    float mound = 0.42 * exp(-r * r * 0.16);
                    vec3 displaced = vec3(position.x, position.y + mound, position.z);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uTime;
                uniform float uOpacity;
                uniform float uEvergreen;
                varying vec2 vLocalXZ;
                void main() {
                    float r = length(vLocalXZ);
                    if (r > 5.6 || uOpacity <= 0.005) discard;
                    float mask = smoothstep(5.5, 1.6, r);
                    float t = exp(-r * r * 0.14);
                    // Neutral cool winter snow on evergreen (zero lavender/pink leak); seam-matched with gifts.js on princess
                    vec3 outerCol = uEvergreen > 0.5 ? vec3(0.32, 0.36, 0.40) : vec3(0.30, 0.29, 0.36);
                    vec3 innerCol = uEvergreen > 0.5 ? vec3(0.37, 0.41, 0.44) : vec3(0.40, 0.35, 0.39);
                    vec3 rootSnow = mix(outerCol, innerCol, t);
                    // Soft radial contact-AO shadow directly beneath the trunk root so the tree sits firmly planted
                    float rootAO = 1.0 - 0.38 * exp(-r * r * 0.68);
                    rootSnow *= rootAO;
                    gl_FragColor = vec4(rootSnow, mask * 0.88 * uOpacity);
                }
            `,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0 },
                uEvergreen: { value: this.evergreen ? 1 : 0 }
            },
            transparent: true,
            depthWrite: false
        });
        const snowSkirtMesh = new THREE.Mesh(skirtGeo, this.snowSkirtMat);
        snowSkirtMesh.position.y = -12.23;
        snowSkirtMesh.renderOrder = -5;
        this.trunkGroup.add(snowSkirtMesh);

        // Warm Hearth PointLight under lowest boughs so Trunk, Snow Skirt & 7 Gift Boxes glow richly!
        this.baseWarmLight = new THREE.PointLight(this.isPrincess ? 0xffd194 : 0xffb870, 0, 19);
        this.baseWarmLight.position.set(0, -9.6, 0);
        this.trunkGroup.add(this.baseWarmLight);
        this.trunkGroup.scale.setScalar(0.0001);
        this.decorGroup.add(this.trunkGroup);

        // 1. 8-Tier Gravity-Draped Catenary Champagne-Gold & Sakura-Pearl Garlands!
        //    Replaces stiff floating spirals with real scalloped swags draped from bough tip to bough tip!
        const garlandMatGold = new THREE.ShaderMaterial({
            vertexShader: RIBBON_VERT,
            fragmentShader: RIBBON_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0 },
                uColA: { value: new THREE.Color(this.isPrincess ? '#ffd166' : '#ffb703') },
                uColB: { value: new THREE.Color(this.isPrincess ? '#fff4cc' : '#fff0b3') }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const garlandMatPink = new THREE.ShaderMaterial({
            vertexShader: RIBBON_VERT,
            fragmentShader: RIBBON_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0 },
                uColA: { value: new THREE.Color(this.evergreen ? '#f5d08a' : (this.isPrincess ? '#ff9ec6' : '#ff5da2')) },
                uColB: { value: new THREE.Color(this.evergreen ? '#fff4d6' : (this.isPrincess ? '#ffd4e8' : '#ffd6e8')) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.ribbonMats.push(garlandMatGold, garlandMatPink);

        const pearlGeo = new THREE.SphereGeometry(0.115, 10, 10);
        const pearlGoldMat = new THREE.MeshStandardMaterial(this.isPrincess ? {
            color: 0xffe9a3, emissive: 0xb87d14, emissiveIntensity: 0.52, metalness: 0.96, roughness: 0.10
        } : {
            color: 0xfff3c4, emissive: 0xd97706, emissiveIntensity: 0.72, metalness: 0.92, roughness: 0.12
        });
        const pearlRoseMat = new THREE.MeshStandardMaterial(this.evergreen ? {
            color: 0xf8fafc, emissive: 0x94a3b8, emissiveIntensity: 0.45, metalness: 0.88, roughness: 0.14
        } : this.isPrincess ? {
            color: 0xffd4e8, emissive: 0xc96b92, emissiveIntensity: 0.42, metalness: 0.86, roughness: 0.14
        } : {
            color: 0xffd6e8, emissive: 0xdb2777, emissiveIntensity: 0.65, metalness: 0.88, roughness: 0.14
        });

        const GARLAND_TIERS = 8;
        for (let t = 0; t < GARLAND_TIERS; t++) {
            const tNorm = t / (GARLAND_TIERS - 1); // 0 = bottom tier, 1 = upper tier
            const baseY = FOLIAGE_BASE_Y + 0.30 + tNorm * 17.9;
            const baseR = (FOLIAGE_BASE_R - 0.05) * Math.pow(1.0 - tNorm * 0.89, 0.86);
            const swagCount = Math.max(5, Math.round(11 - tNorm * 6));
            const twist = t * 0.55;
            const sagAmp = (0.72 - tNorm * 0.40);

            const ringPts = [];
            const samplesPerSwag = 14;
            const totalSamples = swagCount * samplesPerSwag;

            for (let s = 0; s <= totalSamples; s++) {
                const swagFloat = s / samplesPerSwag;
                const u = swagFloat - Math.floor(swagFloat); // 0..1 within single catenary swag
                const catenary = 4.0 * u * (1.0 - u);         // 0 at bough anchor tips, 1 at lowest drape belly!
                const ang = (swagFloat / swagCount) * Math.PI * 2.0 + twist;
                const r = baseR * (1.02 - 0.055 * catenary);
                const y = baseY - sagAmp * catenary - (s / totalSamples) * 0.18;
                ringPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));

                // Hang gleaming pearl beads at anchor knots & lowest catenary bellies!
                if (s < totalSamples && (s % 7 === 0)) {
                    const bead = new THREE.Mesh(pearlGeo, (s % 14 === 0) ? pearlGoldMat : pearlRoseMat);
                    bead.position.set(Math.cos(ang) * r, y - 0.04, Math.sin(ang) * r);
                    bead.scale.setScalar(0.0001);
                    this.decorGroup.add(bead);
                    this.ornamentMeshes.push({
                        mesh: bead,
                        targetScale: (s % 14 === 0) ? 1.15 : 0.88,
                        spin: 0,
                        appearDelay: 8.2 + tNorm * 1.4
                    });
                }
            }

            const curve = new THREE.CatmullRomCurve3(ringPts);
            const tubeGeo = new THREE.TubeGeometry(curve, swagCount * 16, 0.022, 6, false);
            const mesh = new THREE.Mesh(tubeGeo, t % 2 === 0 ? garlandMatGold : garlandMatPink);
            mesh.renderOrder = 3;
            this.decorGroup.add(mesh);
        }

        // Sheer Volumetric Top-Star God-Ray Cone streaming softly around the tree!
        const godRayGeo = new THREE.ConeGeometry(11.6, 25.4, 48, 1, true);
        this.godRayMat = new THREE.ShaderMaterial({
            vertexShader: GODRAY_VERT,
            fragmentShader: GODRAY_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0 },
                uPrincess: { value: this.isPrincess ? 1 : 0 },
                uEvergreen: { value: this.evergreen ? 1 : 0 }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        this.godRayMesh = new THREE.Mesh(godRayGeo, this.godRayMat);
        this.godRayMesh.position.set(0, 0.55, 0);
        this.godRayMesh.renderOrder = 1;
        this.decorGroup.add(this.godRayMesh);

        // 2. Real 3D PBR Ornaments (Baubles + Crystals + Bows)
        const sphereGeo = new THREE.SphereGeometry(0.32, 16, 16);
        const crystalGeo = new THREE.OctahedronGeometry(0.35, 0);
        const bowLoopGeo = new THREE.TorusGeometry(0.22, 0.058, 8, 16);
        const bowKnotGeo = new THREE.SphereGeometry(0.09, 8, 8);

        const ornMaterials = this.isPrincess ? [
            // Royal sakura & champagne-gold suite with varied finishes (mirror, satin, pearl, matte-rose)
            new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x8a5a08, emissiveIntensity: 0.42, metalness: 0.96, roughness: 0.10 }), // Mirror champagne gold
            new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0x7c5a18, emissiveIntensity: 0.36, metalness: 0.90, roughness: 0.18 }), // Warm ivory champagne satin
            new THREE.MeshStandardMaterial({ color: 0xffb3d1, emissive: 0x7a3150, emissiveIntensity: 0.32, metalness: 0.78, roughness: 0.24 }), // Brushed sakura rose-gold
            new THREE.MeshStandardMaterial({ color: 0xffd4e8, emissive: 0x6e3a52, emissiveIntensity: 0.30, metalness: 0.42, roughness: 0.22 }), // Soft sakura pearl quartz
            new THREE.MeshStandardMaterial({ color: 0xf4b942, emissive: 0x784a06, emissiveIntensity: 0.40, metalness: 0.94, roughness: 0.16 })  // Rich antique gold
        ] : [
            new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0x785006, emissiveIntensity: 0.55, metalness: 0.95, roughness: 0.12 }),
            new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0e4f68, emissiveIntensity: 0.50, metalness: 0.88, roughness: 0.14 }),
            new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0x691028, emissiveIntensity: 0.48, metalness: 0.82, roughness: 0.18 }),
            new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x064e3b, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.16 }),
            new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0x3b0764, emissiveIntensity: 0.52, metalness: 0.90, roughness: 0.12 })
        ];

        const ornamentCount = this.isPrincess ? 84 : 72;
        for (let k = 0; k < ornamentCount; k++) {
            const u = k / ornamentCount;
            // Area-weighted distribution synced to WHORLS = 13 for princess so lower skirt is richly adorned
            const hNorm = this.isPrincess
                ? (0.04 + (1.0 - Math.sqrt(1.0 - u * 0.94)) * 0.88)
                : (0.03 + u * 0.89);
            const y = FOLIAGE_BASE_Y - 0.05 + hNorm * (FOLIAGE_TOP_Y - FOLIAGE_BASE_Y + 0.4);
            const tierVal = hNorm * (this.isPrincess ? (WHORLS - 1) : 8.0);
            const tierFrac = tierVal - Math.floor(tierVal);
            const flare = 0.74 + 0.34 * Math.pow(1.0 - tierFrac, 1.32);
            let r = (FOLIAGE_BASE_R - 0.45) * Math.pow(1.0 - hNorm, 0.88) * flare + 0.16;
            if (this.isPrincess) {
                r *= (1.0 + 0.06 * Math.sin(hNorm * Math.PI * 1.15) - 0.03 * Math.pow(hNorm, 1.8));
            }
            const ang = k * 2.39996 + 0.6;

            // Bias toward champagne-gold & rose-gold baubles for princess
            const mat = this.isPrincess
                ? ((k % 3 === 0) ? ornMaterials[0] : (k % 5 === 0 ? ornMaterials[4] : ornMaterials[k % ornMaterials.length]))
                : ((k % 3 === 0) ? ornMaterials[0] : ornMaterials[k % ornMaterials.length]);
            let item;

            if (k % 7 === 0) {
                item = new THREE.Group();
                const loopL = new THREE.Mesh(bowLoopGeo, ornMaterials[2]);
                loopL.position.x = -0.15;
                loopL.rotation.z = 0.45;
                const loopR = new THREE.Mesh(bowLoopGeo, ornMaterials[2]);
                loopR.position.x = 0.15;
                loopR.rotation.z = -0.45;
                const knot = new THREE.Mesh(bowKnotGeo, ornMaterials[0]);
                item.add(loopL, loopR, knot);
                item.lookAt(Math.cos(ang) * 20, y, Math.sin(ang) * 20);
            } else if (k % 4 === 0) {
                item = new THREE.Mesh(crystalGeo, mat);
            } else {
                item = new THREE.Mesh(sphereGeo, mat);
            }

            // Three couture size tiers (hero / medium / micro) for princess
            const tierScale = this.isPrincess ? (k % 6 === 0 ? 1.24 : (k % 3 === 0 ? 0.92 : 0.68)) : 1.0;
            const sizeScale = (0.72 + (1.0 - hNorm) * 0.40) * tierScale;
            item.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
            item.scale.setScalar(0.0001);
            this.decorGroup.add(item);

            this.ornamentMeshes.push({
                mesh: item,
                targetScale: sizeScale,
                spin: (k % 4 === 0) ? (0.8 + Math.random() * 0.8) : 0,
                appearDelay: 8.1 + u * 1.6
            });
        }
    }

    _buildPioneerCometTrails() {
        const TRAIL_LEN = 14;
        const total = PIONEER_COUNT * TRAIL_LEN;
        this.cometPositions = new Float32Array(total * 3);
        this.cometSizes = new Float32Array(total);
        this.cometColors = new Float32Array(total * 3);
        this.cometPhases = new Float32Array(total);

        const cGold = new THREE.Color(this.isPrincess ? '#ffd166' : '#fde68a');
        const cPink = new THREE.Color(this.isPrincess ? '#ff9ec6' : '#ff5da2');
        const cCyan = new THREE.Color(this.isPrincess ? '#ffd4e8' : '#67e8f9');

        for (let i = 0; i < PIONEER_COUNT; i++) {
            const tipCol = i % 3 === 0 ? cCyan : cPink;
            for (let t = 0; t < TRAIL_LEN; t++) {
                const idx = i * TRAIL_LEN + t;
                const col = cGold.clone().lerp(tipCol, t / TRAIL_LEN);
                this.cometColors[idx * 3] = col.r;
                this.cometColors[idx * 3 + 1] = col.g;
                this.cometColors[idx * 3 + 2] = col.b;
                this.cometPhases[idx] = t * 0.1;
            }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.cometPositions, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(this.cometSizes, 1));
        geo.setAttribute('aColor', new THREE.BufferAttribute(this.cometColors, 3));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(this.cometPhases, 1));
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 90);

        this.cometMaterial = new THREE.ShaderMaterial({
            vertexShader: SIMPLE_GLOW_VERT,
            fragmentShader: TREE_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: this.pixelRatio },
                uGlobalAlpha: { value: 1.0 },
                uPrincess: { value: 0.0 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.cometPoints = new THREE.Points(geo, this.cometMaterial);
        this.cometPoints.frustumCulled = false;
        this.cometPoints.renderOrder = 4;
        this.rootGroup.add(this.cometPoints);
    }

    _buildTopBethlehemStar() {
        this.topStarGroup = new THREE.Group();
        this.topStarGroup.position.set(0, 13.25, 0);
        this.topStarGroup.scale.setScalar(0.0001);

        const starMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color('#fffbeb'),
            emissive: new THREE.Color('#fbbf24'),
            emissiveIntensity: this.isPrincess ? 1.52 : 1.85,
            metalness: 0.92,
            roughness: 0.10
        });

        const roseAccentMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(this.evergreen ? '#fff3c4' : (this.isPrincess ? '#ffd4e8' : '#ffd6e8')),
            emissive: new THREE.Color(this.evergreen ? '#f59e0b' : (this.isPrincess ? '#ff9ec6' : '#ff4da6')),
            emissiveIntensity: this.evergreen ? 1.15 : (this.isPrincess ? 1.12 : 1.65),
            metalness: 0.85,
            roughness: 0.15
        });

        const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 0), starMat);
        this.topStarGroup.add(coreMesh);

        const subMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 0), roseAccentMat);
        subMesh.rotation.set(0, Math.PI / 4, Math.PI / 4);
        this.topStarGroup.add(subMesh);

        const spikeGeo = new THREE.ConeGeometry(0.22, 2.5, 4);
        [
            [0, 1, 0, 0, 0, 0],
            [0, -1, 0, Math.PI, 0, 0],
            [1, 0, 0, 0, 0, -Math.PI / 2],
            [-1, 0, 0, 0, 0, Math.PI / 2]
        ].forEach(([dx, dy, dz, rx, ry, rz]) => {
            const spike = new THREE.Mesh(spikeGeo, starMat);
            spike.position.set(dx * 0.95, dy * 0.95, dz * 0.95);
            spike.rotation.set(rx, ry, rz);
            this.topStarGroup.add(spike);
        });

        // Subtle Rotating Celestial Astrolabe Rings + Razor-Sharp Diffraction Cross-Starflare!
        const ringMatA = new THREE.MeshBasicMaterial({ color: this.isPrincess ? 0xffd166 : 0xfde68a, transparent: true, opacity: this.isPrincess ? 0.48 : 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
        const ringMatB = new THREE.MeshBasicMaterial({ color: this.isPrincess ? 0xffd4e8 : 0x7dd3fc, transparent: true, opacity: this.isPrincess ? 0.36 : 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
        this.astroRingA = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.024, 8, 64), ringMatA);
        this.astroRingB = new THREE.Mesh(new THREE.TorusGeometry(2.30, 0.020, 8, 64), ringMatB);
        this.astroRingA.rotation.x = 0.65;
        this.astroRingB.rotation.y = 0.75;
        this.topStarGroup.add(this.astroRingA, this.astroRingB);

        // High-res Anamorphic 4-Point + 8-Point Diffraction Cross-Starflare (iconic celestial star芒!)
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        const cx = 256, cy = 256;

        // Soft warm-gold & diamond halo
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 175);
        grad.addColorStop(0, 'rgba(255, 255, 250, 0.98)');
        grad.addColorStop(0.14, 'rgba(254, 240, 180, 0.65)');
        grad.addColorStop(0.38, 'rgba(186, 230, 253, 0.16)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);

        // Helper to draw razor-sharp tapered diffraction light spikes
        const drawSpike = (angleRad, lengthPx, thicknessPx, alpha) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angleRad);
            const sg = ctx.createLinearGradient(-lengthPx, 0, lengthPx, 0);
            sg.addColorStop(0, 'rgba(255, 250, 230, 0)');
            sg.addColorStop(0.36, `rgba(254, 243, 199, ${alpha * 0.45})`);
            sg.addColorStop(0.50, `rgba(255, 255, 255, ${alpha})`);
            sg.addColorStop(0.64, `rgba(254, 243, 199, ${alpha * 0.45})`);
            sg.addColorStop(1, 'rgba(255, 250, 230, 0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.moveTo(-lengthPx, 0);
            ctx.quadraticCurveTo(0, -thicknessPx, lengthPx, 0);
            ctx.quadraticCurveTo(0, thicknessPx, -lengthPx, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        };

        // Long primary vertical & horizontal Bethlehem cross-rays + delicate diagonal rays
        drawSpike(Math.PI / 2, 248, 8.5, 0.96); // Vertical ray |
        drawSpike(0.06, 236, 7.5, 0.92);        // Slightly tilted horizontal ray —
        drawSpike(Math.PI / 4, 118, 4.2, 0.55); // Diagonal ray /
        drawSpike(-Math.PI / 4, 118, 4.2, 0.55);// Diagonal ray \

        const haloTex = new THREE.CanvasTexture(canvas);
        this.starHalo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: haloTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        this.starHalo.scale.set(11.5, 11.5, 1);
        this.starHalo.renderOrder = 4;
        this.topStarGroup.add(this.starHalo);

        this.starLight = new THREE.PointLight(0xffd166, 0, 32);
        this.topStarGroup.add(this.starLight);

        this.rootGroup.add(this.topStarGroup);
    }

    _buildMirrorRippleGround() {
        const positions = new Float32Array(GROUND_PARTICLE_COUNT * 3);
        const sizes = new Float32Array(GROUND_PARTICLE_COUNT);
        const colors = new Float32Array(GROUND_PARTICLE_COUNT * 3);
        const phases = new Float32Array(GROUND_PARTICLE_COUNT);
        this.groundBaseRadii = new Float32Array(GROUND_PARTICLE_COUNT);
        this.groundAngles = new Float32Array(GROUND_PARTICLE_COUNT);

        const cPink = new THREE.Color(this.isPrincess ? '#ff9ec6' : '#ff6eb4');
        const cCyan = new THREE.Color(this.isPrincess ? '#ffd4e8' : '#7dd3fc');
        const cGold = new THREE.Color(this.isPrincess ? '#ffd166' : '#fcd34d');
        const cSnow = new THREE.Color('#f7fbff');
        const cIce = new THREE.Color('#dbeafe');

        for (let i = 0; i < GROUND_PARTICLE_COUNT; i++) {
            // Organic snow-glint stardust scattered naturally across the snowfield (no concentric rings, no center trunk glare!)
            const baseR = 5.6 + Math.pow(Math.random(), 0.82) * 19.5;
            const ang = Math.random() * Math.PI * 2;
            this.groundBaseRadii[i] = baseR;
            this.groundAngles[i] = ang;

            positions[i * 3] = Math.cos(ang) * baseR;
            positions[i * 3 + 1] = -12.12 + Math.random() * 0.14;
            positions[i * 3 + 2] = Math.sin(ang) * baseR;

            sizes[i] = (0.34 + Math.random() * 0.42) * (1.10 - baseR / 36);
            const col = this.evergreen
                ? (i % 4 === 0 ? cIce : cSnow)
                : (i % 3 === 0 ? cGold : (i % 3 === 1 ? cPink : cCyan));
            colors[i * 3] = col.r;
            colors[i * 3 + 1] = col.g;
            colors[i * 3 + 2] = col.b;
            phases[i] = Math.random();
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

        this.groundMaterial = new THREE.ShaderMaterial({
            vertexShader: SIMPLE_GLOW_VERT,
            fragmentShader: TREE_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: this.pixelRatio },
                uGlobalAlpha: { value: 0.0 },
                uPrincess: { value: 0.0 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.groundPoints = new THREE.Points(geo, this.groundMaterial);
        this.groundPoints.renderOrder = 1;
        this.rootGroup.add(this.groundPoints);
    }

    _buildPinkSnow() {
        this.snowPositions = new Float32Array(SNOW_PARTICLE_COUNT * 3);
        this.snowVelocities = new Float32Array(SNOW_PARTICLE_COUNT);
        this.snowSeeds = new Float32Array(SNOW_PARTICLE_COUNT);
        const sizes = new Float32Array(SNOW_PARTICLE_COUNT);
        const colors = new Float32Array(SNOW_PARTICLE_COUNT * 3);

        const cIceWhite = new THREE.Color('#f0f9ff');
        const cSakura = new THREE.Color('#ffd6e8');
        const cGold = new THREE.Color('#fef3c7');
        const cCool = new THREE.Color('#e8f1fb');

        for (let i = 0; i < SNOW_PARTICLE_COUNT; i++) {
            this.snowPositions[i * 3] = (Math.random() - 0.5) * 90;
            this.snowPositions[i * 3 + 1] = -18 + Math.random() * 58;
            this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 70;
            this.snowVelocities[i] = 1.2 + Math.random() * 2.2;
            this.snowSeeds[i] = Math.random() * Math.PI * 2;
            // 7% foreground soft bokeh snowflakes for dreamy depth-of-field!
            const isBokeh = i % 14 === 0;
            sizes[i] = isBokeh ? (1.35 + Math.random() * 0.85) : (0.42 + Math.random() * 0.68);

            const r = Math.random();
            const col = this.evergreen
                ? (r < 0.86 ? cIceWhite : cCool)
                : (r < 0.58 ? cIceWhite : (r < 0.85 ? cSakura : cGold));
            colors[i * 3] = col.r;
            colors[i * 3 + 1] = col.g;
            colors[i * 3 + 2] = col.b;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
        geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('aPhase', new THREE.BufferAttribute(this.snowSeeds, 1));

        this.snowMaterial = new THREE.ShaderMaterial({
            vertexShader: SNOW_VERT,
            fragmentShader: SNOW_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: this.pixelRatio },
                uGlobalAlpha: { value: 0.0 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending
        });

        this.snowPoints = new THREE.Points(geo, this.snowMaterial);
        this.snowPoints.renderOrder = 7;
        this.scene.add(this.snowPoints);
    }

    addPhotoOrnament(texture) {
        const idx = this.photoCards.length;
        const group = new THREE.Group();

        const frameGeo = new THREE.BoxGeometry(1.75, 2.05, 0.06);
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0xffe4ec,
            emissive: 0x441028,
            metalness: 0.85,
            roughness: 0.20
        });
        const frame = new THREE.Mesh(frameGeo, frameMat);

        const photoGeo = new THREE.PlaneGeometry(1.5, 1.5);
        const photoMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
        const photo = new THREE.Mesh(photoGeo, photoMat);
        photo.position.set(0, 0.14, 0.04);

        group.add(frame, photo);

        const hNorm = 0.16 + ((idx * 0.19) % 0.68);
        const y = FOLIAGE_BASE_Y + 0.35 + hNorm * (FOLIAGE_TOP_Y - FOLIAGE_BASE_Y - 0.70);
        const r = FOLIAGE_BASE_R * Math.pow(1.0 - hNorm, 0.88) + 0.55;
        const ang = idx * 2.2;

        const treePos = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
        const scatterPos = new THREE.Vector3(
            (Math.random() - 0.5) * 26,
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 18
        );

        group.position.copy(treePos);
        group.lookAt(treePos.x * 2, y, treePos.z * 2);

        const card = { group, treePos, scatterPos, baseScale: 0.85 };
        this.photoGroup.add(group);
        this.photoCards.push(card);
    }

    focusNextPhoto() {
        if (this.photoCards.length === 0) return false;
        const nextIdx = this.focusedPhoto
            ? (this.photoCards.indexOf(this.focusedPhoto) + 1) % this.photoCards.length
            : 0;
        this.focusedPhoto = this.photoCards[nextIdx];
        this.mode = 'FOCUS';
        return true;
    }

    setMode(newMode) {
        this.mode = newMode;
        if (newMode !== 'FOCUS') {
            this.focusedPhoto = null;
        }
    }

    applyTheme(themeKey) {
        const fallbackKey = this.evergreen ? 'evergreen' : (this.colorful ? 'festival' : 'symphony');
        const resolvedKey = PINK_THEMES[themeKey] ? themeKey : fallbackKey;
        const theme = PINK_THEMES[resolvedKey];
        const isEvergreenTheme = resolvedKey === 'evergreen';
        const isColorfulTheme = resolvedKey === 'festival';
        this.treeMaterial.uniforms.uTintA.value.copy(theme.tintA);
        this.treeMaterial.uniforms.uTintB.value.copy(theme.tintB);
        this.treeMaterial.uniforms.uTintC.value.copy(theme.tintC);
        this.treeMaterial.uniforms.uTintD.value.copy(theme.tintD);
        if (this.pineCoreMat) {
            this.pineCoreMat.uniforms.uTintA.value.copy(theme.tintA);
            this.pineCoreMat.uniforms.uTintB.value.copy(theme.tintB);
            this.pineCoreMat.uniforms.uTintC.value.copy(theme.tintC);
            this.pineCoreMat.uniforms.uTintD.value.copy(theme.tintD);
            this.pineCoreMat.uniforms.uEvergreen.value = isEvergreenTheme ? 1 : 0;
            this.pineCoreMat.uniforms.uColorful.value = isColorfulTheme ? 1 : 0;
            this.pineCoreMat.uniforms.uPrincess.value = (!isEvergreenTheme && !isColorfulTheme) ? 1 : 0;
        }
        if (this.godRayMat) {
            this.godRayMat.uniforms.uEvergreen.value = isEvergreenTheme ? 1 : 0;
            this.godRayMat.uniforms.uPrincess.value = (!isEvergreenTheme && !isColorfulTheme) ? 1 : 0;
        }
        if (this.snowSkirtMat) {
            this.snowSkirtMat.uniforms.uEvergreen.value = isEvergreenTheme ? 1 : 0;
        }
        return theme;
    }

    setGlowBoost(val) {
        this.treeMaterial.uniforms.uGlowBoost.value = val;
    }

    setSnowDensity(val) {
        this.snowDensity = Math.max(0, Math.min(2, val));
    }

    resetAssembly() {
        this.mode = 'TREE';
        this.morphScatter = 0;
        this.morphHeart = 0;
        this.focusedPhoto = null;
        this.treeMaterial.uniforms.uAssembleTime.value = 0;
        this.topStarGroup.scale.setScalar(0.0001);
        this.starLight.intensity = 0;
        this.groundMaterial.uniforms.uGlobalAlpha.value = 0;
        this.snowMaterial.uniforms.uGlobalAlpha.value = 0;
        this.ribbonMats.forEach(m => { m.uniforms.uOpacity.value = 0; });
        if (this.trunkGroup) this.trunkGroup.scale.setScalar(0.0001);
        if (this.pineCoreMat) this.pineCoreMat.uniforms.uOpacity.value = 0;
        if (this.snowSkirtMat) this.snowSkirtMat.uniforms.uOpacity.value = 0;
        if (this.baseWarmLight) this.baseWarmLight.intensity = 0;
        if (this.godRayMat) this.godRayMat.uniforms.uOpacity.value = 0;
        this.ornamentMeshes.forEach(o => { o.mesh.scale.setScalar(0.0001); });
        this.pioneerArrivals.forEach(p => { p.fired = false; });
    }

    onResize(explicitPr) {
        const pr = getEffectivePixelRatio(this._options, explicitPr);
        this.pixelRatio = pr;
        this.treeMaterial.uniforms.uPixelRatio.value = pr;
        this.cometMaterial.uniforms.uPixelRatio.value = pr;
        this.groundMaterial.uniforms.uPixelRatio.value = pr;
        this.snowMaterial.uniforms.uPixelRatio.value = pr;
    }

    update(dt, elapsed, assembleTime, audioEnergy) {
        const bass = (audioEnergy && Number.isFinite(audioEnergy.bass)) ? audioEnergy.bass : 0.2;
        const high = (audioEnergy && Number.isFinite(audioEnergy.high)) ? audioEnergy.high : 0.2;
        this.treeMaterial.uniforms.uTime.value = elapsed;
        this.treeMaterial.uniforms.uAssembleTime.value = assembleTime;
        this.treeMaterial.uniforms.uAudioBass.value = bass;
        this.treeMaterial.uniforms.uAudioHigh.value = high;

        const targetScatter = (this.mode === 'SCATTER' || this.mode === 'FOCUS') ? 1.0 : 0.0;
        const targetHeart = (this.mode === 'HEART') ? 1.0 : 0.0;
        this.morphScatter = THREE.MathUtils.lerp(this.morphScatter, targetScatter, Math.min(1, dt * 3.4));
        this.morphHeart = THREE.MathUtils.lerp(this.morphHeart, targetHeart, Math.min(1, dt * 3.4));
        this.treeMaterial.uniforms.uMorphScatter.value = this.morphScatter;
        this.treeMaterial.uniforms.uMorphHeart.value = this.morphHeart;

        // Update Velvet Pine Core, Trunk, Snow Skirt, 8-Tier Catenary Garlands, God-Rays & Ornaments
        const treeSolidFactor = (1.0 - this.morphScatter) * (1.0 - this.morphHeart);
        if (this.pineCoreMat) {
            const coreAppear = THREE.MathUtils.smoothstep(assembleTime, 4.2, 8.6) * treeSolidFactor;
            this.pineCoreMat.uniforms.uTime.value = elapsed;
            this.pineCoreMat.uniforms.uOpacity.value = coreAppear * 0.94;
        }
        const trunkAppear = THREE.MathUtils.smoothstep(assembleTime, 6.2, 9.2) * treeSolidFactor;
        if (this.trunkGroup) {
            this.trunkGroup.scale.setScalar(Math.max(0.0001, trunkAppear));
        }
        if (this.snowSkirtMat) {
            this.snowSkirtMat.uniforms.uTime.value = elapsed;
            this.snowSkirtMat.uniforms.uOpacity.value = trunkAppear;
        }
        if (this.baseWarmLight) {
            this.baseWarmLight.intensity = trunkAppear * (0.82 + bass * 0.32);
        }

        const ribbonAppear = THREE.MathUtils.smoothstep(assembleTime, 8.2, 10.1) * treeSolidFactor;
        this.ribbonMats.forEach((m, idx) => {
            m.uniforms.uTime.value = elapsed;
            m.uniforms.uOpacity.value = ribbonAppear * (idx === 0 ? 0.52 : 0.42);
        });

        if (this.godRayMat) {
            const rayAppear = THREE.MathUtils.smoothstep(assembleTime, 9.4, 11.2) * treeSolidFactor;
            this.godRayMat.uniforms.uTime.value = elapsed;
            this.godRayMat.uniforms.uOpacity.value = rayAppear * (0.058 + bass * 0.018);
        }

        for (const o of this.ornamentMeshes) {
            const appear = THREE.MathUtils.smoothstep(assembleTime, o.appearDelay, o.appearDelay + 0.55) * treeSolidFactor;
            const s = Math.max(0.0001, o.targetScale * appear);
            o.mesh.scale.setScalar(s);
            if (o.spin > 0 && appear > 0.05) {
                o.mesh.rotation.y = elapsed * o.spin;
            }
        }

        // Pioneer Hero Comet Trails (0.0s -> 4.0s)
        const TRAIL_LEN = 14;
        if (assembleTime < 4.0) {
            this.cometPoints.visible = true;
            this.cometMaterial.uniforms.uTime.value = elapsed;
            for (let i = 0; i < PIONEER_COUNT; i++) {
                const p = this.pioneerArrivals[i];
                if (!p.fired && assembleTime >= p.arrivalTime) {
                    p.fired = true;
                    if (this.audio) this.audio.playStarArrival(i);
                }

                for (let t = 0; t < TRAIL_LEN; t++) {
                    const idx = i * TRAIL_LEN + t;
                    const sampleT = assembleTime - t * 0.022;
                    const rawP = (sampleT - p.delay) / p.duration;

                    if (rawP <= 0 || rawP >= 1.0) {
                        this.cometSizes[idx] = 0;
                        continue;
                    }
                    const inv = 1 - rawP;
                    const ease = 1 - inv * inv * inv;
                    let cx = THREE.MathUtils.lerp(p.start.x, p.target.x, ease);
                    let cy = THREE.MathUtils.lerp(p.start.y, p.target.y, ease) + Math.sin(rawP * Math.PI) * 3.2;
                    let cz = THREE.MathUtils.lerp(p.start.z, p.target.z, ease);

                    const swirlAng = (1 - ease) * 3.6;
                    const sc = Math.cos(swirlAng), ss = Math.sin(swirlAng);
                    const rx = cx * sc - cz * ss;
                    const rz = cx * ss + cz * sc;
                    cx = THREE.MathUtils.lerp(cx, rx, 1 - ease);
                    cz = THREE.MathUtils.lerp(cz, rz, 1 - ease);

                    this.cometPositions[idx * 3] = cx;
                    this.cometPositions[idx * 3 + 1] = cy;
                    this.cometPositions[idx * 3 + 2] = cz;
                    this.cometSizes[idx] = (1 - t / TRAIL_LEN) * 2.3 * Math.sin(rawP * Math.PI);
                }
            }
            this.cometPoints.geometry.attributes.position.needsUpdate = true;
            this.cometPoints.geometry.attributes.aSize.needsUpdate = true;
        } else if (this.cometPoints.visible) {
            this.cometPoints.visible = false;
        }

        // Top Bethlehem Star + Twin Rotating Celestial Rings
        const calmBass = Math.min(0.65, bass);
        let targetStarScale = 0.0001;
        if (assembleTime >= 9.35) {
            const bloomP = Math.min(1, (assembleTime - 9.35) / 0.85);
            const pop = bloomP < 1 ? (1 + Math.sin(bloomP * Math.PI) * 0.35) * bloomP : 1.0;
            targetStarScale = pop * (1.0 - this.morphHeart * 0.98) * (1.0 - this.morphScatter * 0.55);
            this.starLight.intensity = 2.8 * targetStarScale + (this.isPrincess ? calmBass * 0.72 : bass * 1.8);
        }
        const curScale = THREE.MathUtils.lerp(this.topStarGroup.scale.x, Math.max(0.0001, targetStarScale), Math.min(1, dt * 8));
        this.topStarGroup.scale.setScalar(curScale);
        this.topStarGroup.rotation.y = elapsed * 0.75;
        this.astroRingA.rotation.z = elapsed * 1.15;
        this.astroRingB.rotation.x = elapsed * -0.95;
        if (this.starHalo) {
            const haloPulse = 8.4 + Math.sin(elapsed * 3.0) * 0.45 + (this.isPrincess ? calmBass * 0.48 : bass * 1.2);
            this.starHalo.scale.set(haloPulse, haloPulse, 1);
            this.starHalo.material.opacity = 0.76;
        }

        // Subtle Stardust Sparkles on Mirror Lake (kept airy so real planar water reflection shines clearly!)
        this.groundMaterial.uniforms.uTime.value = elapsed;
        const groundFade = THREE.MathUtils.smoothstep(assembleTime, 3.8, 9.5) * (1.0 - this.morphScatter * 0.6);
        this.groundMaterial.uniforms.uGlobalAlpha.value = groundFade * 0.24;

        if (groundFade > 0.01) {
            const gPos = this.groundPoints.geometry.attributes.position.array;
            for (let i = 0; i < GROUND_PARTICLE_COUNT; i++) {
                const baseR = this.groundBaseRadii[i];
                const ang = this.groundAngles[i] + elapsed * 0.045;
                const ripple = Math.sin(baseR * 1.35 - elapsed * 2.6) * 0.12;
                gPos[i * 3] = Math.cos(ang) * baseR;
                gPos[i * 3 + 1] = -12.15 + ripple;
                gPos[i * 3 + 2] = Math.sin(ang) * baseR;
            }
            this.groundPoints.geometry.attributes.position.needsUpdate = true;
        }

        // Gentle Winter Snowflakes (starts softly around 4.5s)
        const snowIntro = THREE.MathUtils.smoothstep(assembleTime, 4.5, 9.5);
        const activeSnowAlpha = snowIntro * Math.min(1.0, this.snowDensity) * 0.80;
        this.snowMaterial.uniforms.uTime.value = elapsed;
        this.snowMaterial.uniforms.uGlobalAlpha.value = activeSnowAlpha;

        if (activeSnowAlpha > 0.01) {
            const speedScale = 0.5 + this.snowDensity * 0.65;
            for (let i = 0; i < SNOW_PARTICLE_COUNT; i++) {
                const i3 = i * 3;
                this.snowPositions[i3 + 1] -= this.snowVelocities[i] * speedScale * dt;
                this.snowPositions[i3] += Math.sin(elapsed * 0.9 + this.snowSeeds[i]) * 0.48 * dt;
                if (this.snowPositions[i3 + 1] < -18) {
                    this.snowPositions[i3 + 1] = 36;
                    this.snowPositions[i3] = (Math.random() - 0.5) * 90;
                }
            }
            this.snowPoints.geometry.attributes.position.needsUpdate = true;
        }

        // Optional Floating 3D Memory Photo Cards
        if (this.photoCards.length > 0) {
            const cardFade = THREE.MathUtils.smoothstep(assembleTime, 8.5, 10.2);
            this.photoCards.forEach(card => {
                let targetPos = card.treePos;
                let targetS = card.baseScale * cardFade;

                if (this.mode === 'FOCUS' && card === this.focusedPhoto) {
                    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
                    const worldFront = this.camera.position.clone().addScaledVector(camDir, 12);
                    this.rootGroup.worldToLocal(worldFront);
                    targetPos = worldFront;
                    targetS = 2.6;
                    card.group.lookAt(this.camera.position);
                } else if (this.mode === 'SCATTER' || this.mode === 'FOCUS') {
                    targetPos = card.scatterPos;
                    targetS = 1.45 * cardFade;
                    card.group.rotation.y += dt * 0.35;
                } else if (this.mode === 'HEART') {
                    targetS = 0.001;
                }

                card.group.position.lerp(targetPos, Math.min(1, dt * 4.5));
                const s = THREE.MathUtils.lerp(card.group.scale.x, Math.max(0.001, targetS), Math.min(1, dt * 5));
                card.group.scale.setScalar(s);
            });
        }
    }
}
