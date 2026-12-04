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

export const PINK_THEMES = {
    symphony: {
        name: '梦幻樱粉流金 (默认)',
        tintA: new THREE.Color('#ff9ec6'), // Sakura pink, not rose-magenta
        tintB: new THREE.Color('#ffd4e8'), // Light blush
        tintC: new THREE.Color('#ffb703'), // Warm Champagne-Gold accents
        tintD: new THREE.Color('#c47b96'), // Dusty pink shadow
        bloom: 0.45
    },
    aurora: {
        name: '极光冰粉星彩',
        tintA: new THREE.Color('#ff2e93'),
        tintB: new THREE.Color('#38bdf8'), // Sakura Pink + Ice-Blue dual tone
        tintC: new THREE.Color('#fbbf24'),
        tintD: new THREE.Color('#3b0764'),
        bloom: 0.46
    },
    classic: {
        name: '玫瑰绯红鎏金',
        tintA: new THREE.Color('#f43f5e'),
        tintB: new THREE.Color('#fb7185'),
        tintC: new THREE.Color('#f59e0b'),
        tintD: new THREE.Color('#4c0519'),
        bloom: 0.45
    },
    rosegold: {
        name: '蜜桃紫罗兰',
        tintA: new THREE.Color('#ec4899'),
        tintB: new THREE.Color('#c084fc'),
        tintC: new THREE.Color('#fdba74'),
        tintD: new THREE.Color('#3b0764'),
        bloom: 0.46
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
    attribute vec3 aProps;       // x = baseSize, y = randomPhase, z = role

    uniform float uAssembleTime;
    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uMorphScatter;
    uniform float uMorphHeart;
    uniform float uAudioBass;
    uniform float uAudioHigh;
    uniform float uGlowBoost;

    uniform vec3 uTintA;
    uniform vec3 uTintB;
    uniform vec3 uTintC;
    uniform vec3 uTintD;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vHotCore;
    varying float vNeedleAng;
    varying float vNeedleMask;

    void main() {
        float delay = aTiming.x;
        float dur = aTiming.y;

        if (uAssembleTime < delay) {
            gl_PointSize = 0.0;
            vAlpha = 0.0;
            vNeedleAng = 0.0;
            vNeedleMask = 0.0;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
        }

        float rawP = clamp((uAssembleTime - delay) / dur, 0.0, 1.0);
        float inv = 1.0 - rawP;
        float ease = 1.0 - inv * inv * inv;

        vec3 treePos = position;
        float landed = step(0.999, rawP);
        float phase = aProps.y * 6.2831853;
        treePos.y += sin(uTime * 1.8 + phase) * 0.045 * landed;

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

        float role = aProps.z;
        float sizeMult = 1.0;
        float hotCore = 0.26;
        float roleAlpha = 0.25;

        if (role > 2.5) {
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
            roleAlpha = 0.32;
        } else if (role > 1.5 && role < 2.5) {
            // Multi-color jewel fairy-light bulbs across the pink boughs!
            float tw = 0.55 + 0.45 * sin(uTime * 5.2 + phase * 4.0);
            sizeMult *= (0.85 + tw * 0.36 + uAudioHigh * 0.32);
            baseCol *= (0.95 + tw * 0.38);
            hotCore = 0.38;
            roleAlpha = 0.38;
        } else {
            float tw = 0.82 + 0.18 * sin(uTime * 3.1 + phase * 5.0);
            sizeMult *= tw * (0.98 + uAudioBass * 0.14);
            roleAlpha = mix(0.80, 0.58, aMixWeights.w);
        }

        roleAlpha = mix(roleAlpha, max(roleAlpha, 0.48), max(uMorphScatter, uMorphHeart * 0.78));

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
        vNeedleAng = atan(position.y * 0.18, position.x + 0.001) + (aProps.y - 0.5) * 1.15;
        vNeedleMask = step(role, 0.4) * landed * (1.0 - max(uMorphScatter, uMorphHeart));

        vec4 mvPosition = modelViewMatrix * vec4(curPos, 1.0);
        gl_PointSize = aProps.x * sizeMult * uPixelRatio * (212.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const TREE_FRAG = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    varying float vHotCore;
    varying float vNeedleAng;
    varying float vNeedleMask;

    void main() {
        if (vAlpha <= 0.005) discard;
        vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;

        // Anisotropic 3-tuft velvet spruce needle shape when in TREE foliage mode, silky orb in HEART/SCATTER!
        float ca = cos(vNeedleAng), sa = sin(vNeedleAng);
        vec2 ruv = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
        float orbD = length(uv);
        float needleA = length(ruv * vec2(0.84, 1.48));
        float needleB = length(vec2(ruv.x * 0.92 + ruv.y * 0.52, -ruv.x * 0.52 + ruv.y * 0.92) * vec2(0.95, 1.55));
        float needleC = length(vec2(ruv.x * 0.92 - ruv.y * 0.52,  ruv.x * 0.52 + ruv.y * 0.92) * vec2(0.95, 1.55));
        float tuftD = min(needleA, min(needleB, needleC));

        float d = mix(orbD, tuftD, vNeedleMask * 0.72);
        if (d > 1.0) discard;

        float core = exp(-d * d * 6.2);
        float glow = pow(max(0.0, 1.0 - d), 2.15) * 0.70;
        vec3 col = vColor * (1.14 + core * vHotCore * 0.45);
        // Smooth highlight roll-off that preserves true multi-color hues (Gold, Ice-Cyan, Snow-Frost, Lavender & Sakura!) without white-out
        float peak = max(col.r, max(col.g, col.b));
        if (peak > 0.78) {
            col *= (0.78 + (peak - 0.78) * 0.45) / peak;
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
    varying vec2 vUv;
    varying vec3 vNormalView;
    varying vec3 vViewDir;

    void main() {
        if (uOpacity <= 0.004) discard;
        // Wide velvet coverage (pow 0.50) so outer bough tips never get washed out by bright snow behind the tree!
        float facing = clamp(abs(dot(vNormalView, vViewDir)), 0.0, 1.0);
        float silhouette = pow(facing, 0.50);

        // Whorl-aligned pine shading: tierWave 0 = drooping bough tips (lit sakura), -> 1 = plum hollow under the next tier
        float hNorm = vUv.y;
        float tierWave = fract(hNorm * uTierFreq + uTierPhase);
        float tierCrest = 1.0 - smoothstep(0.42, 0.92, tierWave);

        float bottomFeather = smoothstep(0.0, 0.024, hNorm);
        float topFeather = smoothstep(1.0, 0.93, hNorm);
        float alpha = clamp(silhouette * 1.32, 0.0, 0.95) * bottomFeather * topFeather * uOpacity;
        if (alpha <= 0.005) discard;

        vec3 plumHollow = uTintD * 0.72 + vec3(0.06, 0.015, 0.12);
        vec3 sakuraBody = uTintA * 0.36 + uTintB * 0.16 + uTintD * 0.24;
        vec3 goldCrown  = vec3(0.42, 0.24, 0.14);
        vec3 frostSkirt = vec3(0.26, 0.16, 0.34);

        vec3 col = mix(plumHollow, sakuraBody, tierCrest);
        // Subtle vertical ombre: warm champagne-peach glow near Top Star, dreamy lavender-rose richness on wide lower skirt!
        col = mix(col, goldCrown, smoothstep(0.70, 0.98, hNorm) * 0.45);
        col = mix(col, frostSkirt, smoothstep(0.28, 0.0, hNorm) * (1.0 - facing) * 0.42);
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
        } else if (uEvergreen > 0.5) {
            float tierShade = 0.5 + 0.5 * sin(hNorm * 9.0 + vUv.x * 4.0);
            vec3 pineBand = uTintB * 0.55 + uTintA * 0.35;
            vec3 shadowBand = uTintD * 0.75 + uTintC * 0.15;
            col = mix(col, mix(shadowBand, pineBand, tierShade), 0.32);
            col = mix(col, uTintC * 0.35, smoothstep(0.70, 0.98, hNorm) * 0.28);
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
        vec3 midRose = vec3(1.0, 0.38, 0.68);
        vec3 col = mix(midRose, topGold, smoothstep(0.35, 0.95, vUv.y));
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

    void main() {
        vColor = aColor;
        float tw = 0.7 + 0.3 * sin(uTime * 2.4 + aPhase * 6.2831);
        vAlpha = uGlobalAlpha * tw;
        vHotCore = 0.35;
        vNeedleAng = 0.0;
        vNeedleMask = 0.0;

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
            const baseR = bottomR * Math.pow(1.0 - hNorm * 0.95, 0.85);
            const tierPos = hNorm * tierFreq + tierPhase;
            const tierFrac = tierPos - Math.floor(tierPos);
            const tierScallop = 0.82 + 0.18 * Math.pow(1.0 - tierFrac, 1.20);
            const lobe = 0.93 + 0.07 * Math.sin(ang * 16.0 + hNorm * 22.0);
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
                uOpacity: { value: 0 },
                uTierFreq: { value: tierFreq },
                uTierPhase: { value: tierPhase },
                uColorful: { value: this.colorful ? 1 : 0 },
                uEvergreen: { value: this.evergreen ? 1 : 0 },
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
        this.rootGroup.add(this.pineCoreMesh);
    }

    _buildTreeParticles() {
        const positions = new Float32Array(TREE_PARTICLE_COUNT * 3);
        const startPositions = new Float32Array(TREE_PARTICLE_COUNT * 3);
        const scatterPositions = new Float32Array(TREE_PARTICLE_COUNT * 3);
        const heartPositions = new Float32Array(TREE_PARTICLE_COUNT * 3);
        const timings = new Float32Array(TREE_PARTICLE_COUNT * 2);
        const mixWeights = new Float32Array(TREE_PARTICLE_COUNT * 4);
        const accentCols = new Float32Array(TREE_PARTICLE_COUNT * 3);
        const accentMixes = new Float32Array(TREE_PARTICLE_COUNT);
        const props = new Float32Array(TREE_PARTICLE_COUNT * 3);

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

        // 13 overlapping whorls of radiating spruce boughs (~170 primary branches) between FOLIAGE_BASE_Y and FOLIAGE_TOP_Y
        const boughs = [];
        for (let w = 0; w < WHORLS; w++) {
            const wNorm = w / (WHORLS - 1); // 0 = bottom wide skirt, 1 = upper crown
            const baseY = FOLIAGE_BASE_Y + w * WHORL_SPACING;
            const branchCount = Math.max(7, Math.round(20 - wNorm * 13));
            const baseLen = FOLIAGE_BASE_R * Math.pow(1.0 - wNorm * 0.92, 0.86);
            const whorlTwist = w * 1.18;
            // Bottom two whorls sweep out nearly level, giving the skirt a crisp hem above the trunk, gifts & pets
            const skirtGuard = w === 0 ? 0.40 : (w === 1 ? 0.75 : 1.0);

            for (let b = 0; b < branchCount; b++) {
                const az = (b / branchCount) * Math.PI * 2 + whorlTwist + (Math.random() - 0.5) * 0.16;
                const len = baseLen * (0.90 + Math.random() * 0.20);
                const droop = (0.92 + Math.random() * 0.28) * (1.0 - wNorm * 0.52) * skirtGuard;
                boughs.push({
                    y: baseY + (Math.random() - 0.5) * 0.30,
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
        const BULB_COUNT = 300;
        const ribbonEnd = TREE_PARTICLE_COUNT * 0.085;
        const barkEnd = TREE_PARTICLE_COUNT * 0.115;
        const crownEnd = TREE_PARTICLE_COUNT * 0.13;

        for (let i = 0; i < TREE_PARTICLE_COUNT; i++) {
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

                wA = 0.30; wB = 0.35; wC = 0.35; wD = 0.0;
                accCol = jewelLights[k % 5]; // Gold, Ice-Blue, Lavender, Peach-Coral, Mint-Emerald!
                accMix = 0.92;
                baseSize = 1.68 + (k % 3) * 0.26;
                role = 2;
            } else if (i < ribbonEnd) {
                // Triple Flowing Stardust Ribbons (Champagne-Gold, Aurora Ice-Blue/Lavender & Peach-Sakura!)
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

                if (strand === 0) {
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
                } else if (tipFactor > 0.88 && nyOff > 0.03 && (clusterB > 0.24 || (bough.wNorm < 0.24 && clusterB > -0.05))) {
                    // 1. Delicate Scalloped Winter Rime-Snow & Ice-Blue Frosted Tips (~11% crisp winter frost!)
                    wA = 0.22; wB = 0.50; wC = 0.28; wD = 0.0;
                    accCol = (clusterA > 0.20) ? jewelLights[1] : jewelLights[5]; // Crisp Snow-White & Frost Ice-Blue!
                    accMix = 0.76;
                    baseSize = (0.88 + Math.random() * 0.42) * lowerPlushScale;
                } else if (bough.wNorm > 0.80 && clusterA > 0.05) {
                    // 2. Soft Golden Bethlehem-Star Crown Kiss cascading into Sakura-Pink!
                    const crownT = (bough.wNorm - 0.80) / 0.20;
                    wA = 0.38 * (1.0 - crownT * 0.6); wB = 0.30; wC = 0.32 + 0.24 * crownT; wD = 0.0;
                    accCol = jewelLights[0];
                    accMix = 0.42 + crownT * 0.25;
                    baseSize = (0.88 + Math.random() * 0.42) * lowerPlushScale;
                } else if (clusterA > 0.56 && tipFactor > 0.42) {
                    // 3. Macro Warm Champagne-Gold & Sunset Apricot-Peach Blossom Clusters (~14% of boughs)
                    wA = 0.34; wB = 0.28; wC = 0.38; wD = 0.0;
                    accCol = (clusterB > 0.0) ? jewelLights[0] : jewelLights[3];
                    accMix = 0.62;
                    baseSize = (0.88 + Math.random() * 0.42) * lowerPlushScale;
                } else if (clusterA < -0.54 && tipFactor > 0.42) {
                    // 4. Macro Dreamy Wisteria-Lavender & Aurora Ice-Blue Blossom Clusters (~12% of boughs)
                    wA = 0.34; wB = 0.42; wC = 0.14; wD = 0.10;
                    accCol = (clusterB > 0.25) ? jewelLights[1] : jewelLights[2];
                    accMix = 0.66;
                    baseSize = (0.86 + Math.random() * 0.40) * lowerPlushScale;
                } else if (tipFactor > 0.34) {
                    // 5. Dominant Romantic Sakura-Pink, Raspberry & Soft Blush Main Body (~62% unmistakably Pink!)
                    const blushShift = 0.5 + 0.5 * clusterB;
                    wA = 0.46 + 0.26 * blushShift;
                    wB = 0.42 - 0.20 * blushShift;
                    wC = 0.06;
                    wD = 0.06;
                    baseSize = (0.86 + Math.random() * 0.42) * lowerPlushScale;
                } else {
                    // 6. Sculptural Deep Mulberry-Plum & Velvet-Rose Inner Bough Shadows (defines the 13 lush 3D tiers!)
                    wA = 0.34; wB = 0.16; wC = 0.08; wD = 0.42;
                    accCol = jewelLights[2];
                    accMix = 0.24;
                    baseSize = (0.82 + Math.random() * 0.38) * lowerPlushScale;
                }
                role = 0;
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
                const normIdx = (i - PIONEER_COUNT) / (TREE_PARTICLE_COUNT - PIONEER_COUNT);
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
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
                uMorphScatter: { value: 0 },
                uMorphHeart: { value: 0 },
                uAudioBass: { value: 0 },
                uAudioHigh: { value: 0 },
                uGlowBoost: { value: 1.12 },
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

        const trunkMat = new THREE.MeshStandardMaterial({
            color: 0x6b2436,
            emissive: 0x3b0d1d,
            emissiveIntensity: 0.34,
            metalness: 0.25,
            roughness: 0.62,
            transparent: true,
            opacity: 0.94
        });
        const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
        trunkMesh.position.y = -12.25 + trunkH * 0.5;
        trunkMesh.renderOrder = -2;
        this.trunkGroup.add(trunkMesh);

        // Soft snow-bank root collar hugging the rosewood trunk seamlessly into the rolling winter snowfield!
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
                varying vec2 vLocalXZ;
                void main() {
                    float r = length(vLocalXZ);
                    if (r > 5.6 || uOpacity <= 0.005) discard;
                    float mask = smoothstep(5.5, 1.6, r);
                    vec3 rootSnow = mix(vec3(0.33, 0.33, 0.39), vec3(0.42, 0.35, 0.39), exp(-r * r * 0.14));
                    gl_FragColor = vec4(rootSnow, mask * 0.88 * uOpacity);
                }
            `,
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0 }
            },
            transparent: true,
            depthWrite: false
        });
        const snowSkirtMesh = new THREE.Mesh(skirtGeo, this.snowSkirtMat);
        snowSkirtMesh.position.y = -12.23;
        snowSkirtMesh.renderOrder = -5;
        this.trunkGroup.add(snowSkirtMesh);

        // Warm Hearth PointLight under lowest boughs so Trunk, Snow Skirt & 7 Gift Boxes glow richly!
        this.baseWarmLight = new THREE.PointLight(0xffb870, 0, 19);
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
                uColA: { value: new THREE.Color('#ffb703') },
                uColB: { value: new THREE.Color('#fff0b3') }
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
                uColA: { value: new THREE.Color('#ff5da2') },
                uColB: { value: new THREE.Color('#ffd6e8') }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.ribbonMats.push(garlandMatGold, garlandMatPink);

        const pearlGeo = new THREE.SphereGeometry(0.115, 10, 10);
        const pearlGoldMat = new THREE.MeshStandardMaterial({
            color: 0xfff3c4, emissive: 0xd97706, emissiveIntensity: 0.72, metalness: 0.92, roughness: 0.12
        });
        const pearlRoseMat = new THREE.MeshStandardMaterial({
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
                uOpacity: { value: 0 }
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

        // 2. 72 Real 3D PBR Ornaments (Warm Gold, Ice Cyan, Ruby Rose, Emerald & Lavender Baubles + Crystals + Bows)
        const sphereGeo = new THREE.SphereGeometry(0.32, 16, 16);
        const crystalGeo = new THREE.OctahedronGeometry(0.35, 0);
        const bowLoopGeo = new THREE.TorusGeometry(0.22, 0.058, 8, 16);

        const ornMaterials = [
            new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0x785006, emissiveIntensity: 0.55, metalness: 0.95, roughness: 0.12 }),
            new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0e4f68, emissiveIntensity: 0.50, metalness: 0.88, roughness: 0.14 }),
            new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0x691028, emissiveIntensity: 0.48, metalness: 0.82, roughness: 0.18 }),
            new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x064e3b, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.16 }),
            new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0x3b0764, emissiveIntensity: 0.52, metalness: 0.90, roughness: 0.12 })
        ];

        for (let k = 0; k < 72; k++) {
            const hNorm = 0.03 + (k / 72) * 0.89;
            const y = FOLIAGE_BASE_Y - 0.05 + hNorm * (FOLIAGE_TOP_Y - FOLIAGE_BASE_Y + 0.4);
            const tierVal = hNorm * 8.0;
            const tierFrac = tierVal - Math.floor(tierVal);
            const flare = 0.72 + 0.36 * Math.pow(1.0 - tierFrac, 1.35);
            const r = (FOLIAGE_BASE_R - 0.5) * Math.pow(1.0 - hNorm, 0.88) * flare + 0.15;
            const ang = k * 2.39996 + 0.6;

            // Bias slightly toward warm champagne-gold baubles so they pop richly against icy-silver foliage!
            const mat = (k % 3 === 0) ? ornMaterials[0] : ornMaterials[k % ornMaterials.length];
            let item;

            if (k % 7 === 0) {
                item = new THREE.Group();
                const loopL = new THREE.Mesh(bowLoopGeo, ornMaterials[2]);
                loopL.position.x = -0.15;
                loopL.rotation.z = 0.45;
                const loopR = new THREE.Mesh(bowLoopGeo, ornMaterials[2]);
                loopR.position.x = 0.15;
                loopR.rotation.z = -0.45;
                const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), ornMaterials[0]);
                item.add(loopL, loopR, knot);
                item.lookAt(Math.cos(ang) * 20, y, Math.sin(ang) * 20);
            } else if (k % 4 === 0) {
                item = new THREE.Mesh(crystalGeo, mat);
            } else {
                item = new THREE.Mesh(sphereGeo, mat);
            }

            const sizeScale = (0.70 + (1.0 - hNorm) * 0.42);
            item.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
            item.scale.setScalar(0.0001);
            this.decorGroup.add(item);

            this.ornamentMeshes.push({
                mesh: item,
                targetScale: sizeScale,
                spin: (k % 4 === 0) ? (0.8 + Math.random() * 0.8) : 0,
                appearDelay: 8.1 + (k / 72) * 1.6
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

        const cGold = new THREE.Color('#fde68a');
        const cPink = new THREE.Color('#ff5da2');
        const cCyan = new THREE.Color('#67e8f9');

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
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
                uGlobalAlpha: { value: 1.0 }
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
            emissiveIntensity: 1.85,
            metalness: 0.92,
            roughness: 0.10
        });

        const roseAccentMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color('#ffd6e8'),
            emissive: new THREE.Color('#ff4da6'),
            emissiveIntensity: 1.65,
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
        const ringMatA = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending });
        const ringMatB = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending });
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

        const cPink = new THREE.Color('#ff6eb4');
        const cCyan = new THREE.Color('#7dd3fc');
        const cGold = new THREE.Color('#fcd34d');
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
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
                uGlobalAlpha: { value: 0.0 }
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
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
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
        const y = -11.0 + hNorm * 22.0;
        const r = 9.2 * Math.pow(1.0 - hNorm, 0.88) + 0.55;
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
        const theme = PINK_THEMES[themeKey] || PINK_THEMES.symphony;
        this.treeMaterial.uniforms.uTintA.value.copy(theme.tintA);
        this.treeMaterial.uniforms.uTintB.value.copy(theme.tintB);
        this.treeMaterial.uniforms.uTintC.value.copy(theme.tintC);
        this.treeMaterial.uniforms.uTintD.value.copy(theme.tintD);
        if (this.pineCoreMat) {
            this.pineCoreMat.uniforms.uTintA.value.copy(theme.tintA);
            this.pineCoreMat.uniforms.uTintB.value.copy(theme.tintB);
            this.pineCoreMat.uniforms.uTintC.value.copy(theme.tintC);
            this.pineCoreMat.uniforms.uTintD.value.copy(theme.tintD);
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

    onResize() {
        const pr = Math.min(window.devicePixelRatio || 1, 2);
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
        let targetStarScale = 0.0001;
        if (assembleTime >= 9.35) {
            const bloomP = Math.min(1, (assembleTime - 9.35) / 0.85);
            const pop = bloomP < 1 ? (1 + Math.sin(bloomP * Math.PI) * 0.35) * bloomP : 1.0;
            targetStarScale = pop * (1.0 - this.morphHeart * 0.98) * (1.0 - this.morphScatter * 0.55);
            this.starLight.intensity = 2.8 * targetStarScale + bass * 1.8;
        }
        const curScale = THREE.MathUtils.lerp(this.topStarGroup.scale.x, Math.max(0.0001, targetStarScale), Math.min(1, dt * 8));
        this.topStarGroup.scale.setScalar(curScale);
        this.topStarGroup.rotation.y = elapsed * 0.75;
        this.astroRingA.rotation.z = elapsed * 1.15;
        this.astroRingB.rotation.x = elapsed * -0.95;
        if (this.starHalo) {
            const haloPulse = 8.4 + Math.sin(elapsed * 3.0) * 0.55 + bass * 1.2;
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
