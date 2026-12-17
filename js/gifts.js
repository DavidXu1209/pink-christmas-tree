// ============================================================================
// Enchanted Snow-Island, Calm Starlight Lake & 7 Wrapped Interactive Gifts
//   1. Sculpted Snow-Island transitioning through an organic frosted shoreline
//      into a calm night lake with gentle capillary ripples, Fresnel sky &
//      aurora reflections, moon shimmer path, and smoothed firework reflections.
//      No planar WebGLRenderTarget pass -> zero black flicker / overlay.
//   2. 7 Tactile Wrapped 3D Gifts with beveled boxes & overhanging lids,
//      procedural canvas wrapping-paper textures, satin ribbons, sculpted
//      4-loop teardrop bows, curved draping tails, blank gift tags, interior
//      tissue-paper peeks, and ground-locked soft rounded-rect contact shadows.
//   3. Shared across both site profiles via `SITE` (`site-config`):
//      - Sakura night (`skyPalette !== 'natural'`)
//      - Natural twilight (`skyPalette === 'natural'`)
// ============================================================================

import * as THREE from 'three';
import { SITE } from 'site-config';

const MAX_BURST_LIGHTS = 4;
const _tmpWorldPos = new THREE.Vector3();

const LAKE_SHORE_GLSL = /* glsl */ `
    float shoreRadius(vec2 xz) {
        float ang = atan(xz.y, xz.x);
        return 11.05
             + 0.48 * sin(ang * 3.0 + 0.7)
             + 0.32 * cos(ang * 5.0 - 1.1)
             + 0.20 * sin(ang * 2.0 - 0.4);
    }

    float outerShoreRadius(vec2 xz) {
        float ang = atan(xz.y, xz.x);
        // Intimate small reflective pond cradling the snow island, slightly wider toward the front camera
        float base = 22.5 + 3.2 * sin(ang * 2.0 - 0.85) + 2.1 * cos(ang * 3.0 + 1.35) + 1.1 * sin(ang * 4.0 + 0.4);
        float frontLobe = smoothstep(-3.0, 16.0, xz.y) * (1.0 - 0.55 * smoothstep(10.0, 28.0, abs(xz.x)));
        return base + frontLobe * 10.5;
    }
`;

const SNOWFIELD_VERT = /* glsl */ `
    uniform float uEnableLake;

    varying vec3 vWorldPos;
    varying vec3 vSnowNormal;
    varying float vHillHeight;

    ${LAKE_SHORE_GLSL}

    float snowHeight(vec2 xz) {
        float r = length(xz);
        float outerR = outerShoreRadius(xz);
        float lakeOuterMask = smoothstep(outerR + 0.8, outerR + 20.0, r);
        float blankOuterMask = smoothstep(7.5, 30.0, r);
        float blankFrontClear = 1.0 - 0.65 * smoothstep(6.0, 14.0, xz.y) * (1.0 - smoothstep(7.0, 15.0, abs(xz.x)));

        float h1 = sin(xz.x * 0.11 + 0.6) * cos(xz.y * 0.095 - 0.4) * 1.15;
        float h2 = sin(xz.x * 0.21 - xz.y * 0.17 + 1.3) * 0.45;
        float dune = (0.5 - abs(sin(xz.x * 0.14 + sin(xz.y * 0.11) * 1.4))) * 0.95;

        float rawBlank = (h1 + h2) * 0.55 + dune;
        float hBlank = rawBlank * blankOuterMask * blankFrontClear;
        float lakeFrontLow = 1.0 - 0.78 * smoothstep(4.0, 18.0, xz.y) * (1.0 - smoothstep(10.0, 26.0, abs(xz.x)));
        float hLake = max(0.0, rawBlank + 0.22) * lakeOuterMask * lakeFrontLow;
        return mix(hBlank, hLake, uEnableLake);
    }

    void main() {
        vec2 xz = position.xz;
        float h = snowHeight(xz);
        vHillHeight = h;

        float eps = 0.60;
        float hx = snowHeight(xz + vec2(eps, 0.0)) - h;
        float hz = snowHeight(xz + vec2(0.0, eps)) - h;
        vec3 localN = normalize(vec3(-hx * 0.40 / eps, 1.0, -hz * 0.40 / eps));

        vec3 displaced = vec3(position.x, position.y + h, position.z);
        vec4 wp = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = wp.xyz;
        vSnowNormal = normalize(mat3(modelMatrix) * localN);
        gl_Position = projectionMatrix * viewMatrix * wp;
    }
`;

const SNOWFIELD_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uFade;
    uniform float uAudioBass;
    uniform float uAudioHigh;
    uniform float uSkyStyle;
    uniform float uEnableLake;
    uniform vec3 uFireworkFlash;
    uniform vec3 uBurstPos[${MAX_BURST_LIGHTS}];
    uniform vec3 uBurstCol[${MAX_BURST_LIGHTS}];

    varying vec3 vWorldPos;
    varying vec3 vSnowNormal;
    varying float vHillHeight;

    ${LAKE_SHORE_GLSL}

    float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
        );
    }

    float waterRipple(vec2 p, float t) {
        vec2 p1 = p * 0.38 + vec2(t * 0.14, -t * 0.10);
        vec2 p2 = vec2(p.x * 0.80 - p.y * 0.60, p.x * 0.60 + p.y * 0.80) * 0.68 + vec2(-t * 0.11, t * 0.15);
        vec2 p3 = p * 1.35 + vec2(t * 0.09, t * 0.12);
        return vnoise(p1) * 0.52 + vnoise(p2) * 0.32 + vnoise(p3) * 0.16;
    }

    void main() {
        vec2 xz = vWorldPos.xz;
        float r = length(xz);
        if (r > 86.0) discard;

        vec3 N = normalize(vSnowNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Organic snow-island shoreline & distant snowdrift basin (princess lake only; blank stays pure snowfield)
        float innerR = shoreRadius(xz);
        float outerR = outerShoreRadius(xz);
        float inLakeInner = smoothstep(innerR - 0.45, innerR + 0.75, r);
        float inLakeOuter = 1.0 - smoothstep(outerR - 1.10, outerR + 1.60, r);
        float waterMask = inLakeInner * inLakeOuter * uEnableLake;

        float distInner = r - innerR;
        float distOuter = outerR - r;
        float frostRim = (smoothstep(0.95, 0.0, abs(distInner + 0.12)) * (1.0 - waterMask * 0.55)
                       + smoothstep(1.25, 0.0, abs(distOuter + 0.15)) * (1.0 - waterMask * 0.60) * 0.72) * uEnableLake;
        float wetEdge = (smoothstep(0.65, 0.0, abs(distInner - 0.35))
                      + smoothstep(0.85, 0.0, abs(distOuter - 0.40)) * 0.75) * waterMask;

        // Shared sky horizon/mid/zenith tones (aligned with sky.js confirmed linear stops)
        vec3 zenithCol   = mix(vec3(0.006, 0.011, 0.042), vec3(0.006, 0.012, 0.048), uSkyStyle);
        vec3 upperMidCol = mix(vec3(0.018, 0.018, 0.068), vec3(0.012, 0.024, 0.076), uSkyStyle);
        vec3 lowerMidCol = mix(vec3(0.042, 0.024, 0.074), vec3(0.024, 0.042, 0.112), uSkyStyle);
        vec3 horizonCol  = mix(vec3(0.082, 0.040, 0.068), vec3(0.050, 0.075, 0.140), uSkyStyle);

        // --- 1. Snowfield & Central Snow-Island ---
        float grain = vnoise(xz * 0.28) * 0.55 + vnoise(xz * 0.78 + 3.1) * 0.45;
        vec3 moonDir = normalize(vec3(-30.0, 36.25, -76.0));
        float moonWrap = clamp(dot(N, moonDir) * 0.62 + 0.48, 0.0, 1.0);

        vec3 shadowSnow = mix(vec3(0.086, 0.090, 0.158), vec3(0.125, 0.145, 0.245), uSkyStyle);
        vec3 midSnow    = mix(vec3(0.182, 0.182, 0.250), vec3(0.245, 0.258, 0.335), uSkyStyle);
        vec3 crestSnow  = mix(vec3(0.290, 0.278, 0.340), vec3(0.355, 0.358, 0.415), uSkyStyle);

        vec3 snowCol = mix(shadowSnow, midSnow, smoothstep(0.12, 0.58, moonWrap));
        snowCol = mix(snowCol, crestSnow, smoothstep(0.52, 0.92, moonWrap + vHillHeight * 0.12 + (grain - 0.5) * 0.16));

        // Smooth transition toward tree.js snowSkirtMesh (r <= 5.5, rootSnow outer ~ 0.33, 0.33, 0.39) to avoid a disc seam
        float collarBlend = smoothstep(7.8, 2.2, r) * (1.0 - uSkyStyle);
        snowCol = mix(snowCol, vec3(0.325, 0.320, 0.382), collarBlend * 0.78);

        // Warm hearth glow softly illuminating the snow under the tree
        vec3 toTree = vec3(0.0, -7.2, 0.0) - vWorldPos;
        float treeLambert = clamp(dot(N, normalize(toTree)) * 0.6 + 0.4, 0.0, 1.0);
        float warmPool = exp(-r * r * 0.015) * (0.52 + uAudioBass * 0.12) * treeLambert;
        vec3 hearthTint = mix(vec3(0.092, 0.048, 0.068), vec3(0.082, 0.064, 0.036), uSkyStyle);
        snowCol += hearthTint * warmPool;

        // Sub-pixel diamond-dust ice sparkles on snow
        vec2 spCell = floor(xz * 3.8);
        vec2 spUv = fract(xz * 3.8);
        float rnd = hash(spCell);
        vec2 jitter = vec2(0.20 + 0.60 * rnd, 0.20 + 0.60 * fract(rnd * 19.37));
        float glint = smoothstep(0.092, 0.0, length(spUv - jitter)) * step(0.85, rnd);
        float twinkle = glint * (0.35 + 0.65 * sin(uTime * 3.2 + rnd * 52.0));
        vec3 glintTint = mix(vec3(0.22, 0.20, 0.25), vec3(0.20, 0.23, 0.28), uSkyStyle);
        snowCol += glintTint * twinkle * smoothstep(56.0, 8.0, r) * (1.0 - waterMask);

        // Soft sky firework wash on snowdrifts
        snowCol += uFireworkFlash * 0.095 * smoothstep(72.0, 14.0, r);

        // --- 2. Small Calm Reflective Starlight Lake (princess only) ---
        vec3 waterCol = snowCol;
        if (waterMask > 0.002) {
            float rippleFade = smoothstep(68.0, 14.0, r);
            float epsW = 0.24;
            float w0 = waterRipple(xz, uTime);
            float wx = waterRipple(xz + vec2(epsW, 0.0), uTime) - w0;
            float wz = waterRipple(xz + vec2(0.0, epsW), uTime) - w0;
            float rippleAmp = 0.026 * (1.0 + uAudioHigh * 0.14) * rippleFade;
            vec3 Nw = normalize(vec3(-wx / epsW * rippleAmp, 1.0, -wz / epsW * rippleAmp));

            vec3 R = reflect(-V, Nw);
            R.y = max(R.y, 0.008);

            float ndotv = max(dot(Nw, V), 0.02);
            float fresnel = 0.08 + 0.62 * pow(1.0 - ndotv, 3.1);

            // Deep glossy midnight-indigo water base (never pure black)
            vec3 deepWater = vec3(0.015, 0.014, 0.042);

            // Reflected sky dome gradient (2-stop mid-sky matching sky.js)
            vec3 reflSky = mix(horizonCol, lowerMidCol, smoothstep(0.0, 0.18, R.y));
            reflSky = mix(reflSky, upperMidCol, smoothstep(0.16, 0.42, R.y));
            reflSky = mix(reflSky, zenithCol, smoothstep(0.38, 0.82, R.y));

            // Soft aurora sheen in reflected back sky (muted moonstone-teal + sakura-blush + wisteria)
            float aurBand = smoothstep(0.38, -0.34, R.z) * smoothstep(0.03, 0.22, R.y) * smoothstep(0.58, 0.26, R.y);
            float aurWave = 0.5 + 0.5 * sin(R.x * 5.0 + w0 * 2.4 + uTime * 0.20);
            vec3 aurCol = mix(vec3(0.07, 0.18, 0.24), vec3(0.22, 0.11, 0.16), aurWave);
            aurCol = mix(aurCol, vec3(0.14, 0.09, 0.23), smoothstep(0.20, 0.44, R.y) * 0.55);
            reflSky += aurCol * aurBand * 0.46;

            // Delicate ripple-distorted reflected star pinpricks
            vec2 starProj = (R.xz / (R.y + 0.18)) * 18.0 + vec2(wx, wz) * 14.0;
            vec2 stCell = floor(starProj);
            vec2 stUv = fract(starProj);
            float stRnd = hash(stCell);
            vec2 stJit = vec2(0.22 + 0.56 * stRnd, 0.22 + 0.56 * fract(stRnd * 31.7));
            float stDot = smoothstep(0.11, 0.0, length(stUv - stJit)) * step(0.90, stRnd);
            float stTwk = 0.55 + 0.45 * sin(uTime * 2.6 + stRnd * 47.0);
            reflSky += vec3(0.28, 0.26, 0.34) * stDot * stTwk * rippleFade;

            waterCol = mix(deepWater, reflSky, fresnel);

            // Crescent moon glitter path aligned with (-30, 24, -76)
            vec3 Hm = normalize(V + moonDir);
            float ndothm = max(dot(Nw, Hm), 0.0);
            float moonSpec = pow(ndothm, 38.0) * 0.10 + pow(ndothm, 240.0) * 0.28 * rippleFade;
            waterCol += vec3(0.95, 0.90, 0.95) * moonSpec * (0.45 + 0.55 * fresnel);

            // Soft shimmering sakura-tree & golden-star reflection column toward the viewer
            vec2 camDirXZ = normalize(vec2(cameraPosition.x, cameraPosition.z) + vec2(0.0, 0.0001));
            float alongTree = dot(xz, camDirXZ);
            float acrossTree = length(xz - camDirXZ * alongTree);
            if (alongTree > innerR - 1.5) {
                float tRefl = clamp((alongTree - innerR) / 14.5, 0.0, 1.0);
                float coneW = mix(5.8, 1.2, tRefl) + (w0 - 0.5) * 1.4;
                float horizMask = exp(-(acrossTree * acrossTree) / max(0.8, coneW * coneW * 0.55));
                float vertMask = (1.0 - smoothstep(0.72, 1.0, tRefl)) * (0.68 + 0.32 * sin(alongTree * 2.8 - uTime * 2.1 + w0 * 4.5));
                vec3 treeBodyCol = mix(vec3(0.16, 0.082, 0.115), vec3(0.22, 0.135, 0.165), tRefl);
                waterCol += treeBodyCol * horizMask * vertMask * (0.62 + uAudioBass * 0.12);

                // Warm champagne-gold top-star shimmer near the tip of the tree reflection
                float starDist = length(vec2(acrossTree * 0.95, (alongTree - (innerR + 12.6)) * 0.42));
                float starRefl = exp(-starDist * starDist * 0.95) * (0.65 + 0.35 * sin(uTime * 3.8 + w0 * 6.0));
                waterCol += vec3(0.28, 0.22, 0.13) * starRefl * rippleFade;
            }

            // Gentle near-island sakura glow hugging the inner shore
            float shoreGlow = exp(-max(0.0, distInner) * 0.22) * (0.76 + 0.24 * w0);
            waterCol += vec3(0.085, 0.044, 0.068) * shoreGlow * (0.55 + uAudioBass * 0.10);

            // Dynamic smoothed directional firework burst reflections (inverted ripple shimmer)
            for (int i = 0; i < ${MAX_BURST_LIGHTS}; i++) {
                vec3 bCol = uBurstCol[i];
                if (bCol.r + bCol.g + bCol.b < 0.002) continue;
                vec3 toB = uBurstPos[i] - vWorldPos;
                toB.y = max(toB.y, 4.0);
                float distB = length(toB);
                vec3 Lb = toB / distB;
                vec3 Hb = normalize(V + Lb);
                float ndothb = max(dot(Nw, Hb), 0.0);
                float atten = 1.0 / (1.0 + distB * distB * 0.00038);
                float bSpec = pow(ndothb, 22.0) * 0.22 + pow(ndothb, 120.0) * 0.32 * rippleFade;
                waterCol += bCol * bSpec * atten * (0.45 + 0.55 * fresnel);
            }

            // Subtle ambient firework sky-flash tint on water
            waterCol += uFireworkFlash * 0.10 * (0.35 + 0.65 * fresnel);

            // Subtle darker wet-ice shoreline band for crisp land/water separation
            waterCol *= (1.0 - wetEdge * 0.24);
        }

        vec3 col = mix(snowCol, waterCol, waterMask);

        // Delicate pale frosted-ice rim where snow meets the lake
        col = mix(col, vec3(0.28, 0.26, 0.34), clamp(frostRim * 0.44, 0.0, 0.44));

        // Seamless misty horizon dissolve into the night sky
        float horizonFade = smoothstep(78.0, 24.0, r);
        col = mix(horizonCol, col, smoothstep(70.0, 22.0, r));

        // Subtle screen-space dither to prevent 8-bit banding across dark lake/snow gradients
        col += (hash(gl_FragCoord.xy + fract(uTime * 0.07)) - 0.5) / 255.0;

        // Clamp strictly below UnrealBloomPass threshold to prevent whiteout/flicker
        col = clamp(col, vec3(0.0), vec3(0.48));
        gl_FragColor = vec4(col, clamp(horizonFade * uFade * 0.98, 0.0, 1.0));
    }
`;

const CONTACT_SHADOW_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const CONTACT_SHADOW_FRAG = /* glsl */ `
    uniform vec2 uHalfSize;
    uniform float uOpacity;
    uniform float uLift;
    uniform vec3 uShadowCol;
    varying vec2 vUv;

    void main() {
        vec2 p = vUv - 0.5;
        vec2 q = abs(p) - uHalfSize;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);

        float core = smoothstep(0.075 + uLift * 0.12, -0.04, d) * (0.68 - uLift * 0.28);
        float penumbra = exp(-max(0.0, d) * (6.8 - uLift * 2.2)) * (0.32 - uLift * 0.12);
        float edgeMask = smoothstep(0.50, 0.30, max(abs(p.x), abs(p.y)));
        float alpha = clamp((core + penumbra) * edgeMask * uOpacity, 0.0, 0.78);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uShadowCol, alpha);
    }
`;

function createRoundedBoxGeo(w, h, d, radius = 0.055) {
    const bevel = Math.min(radius, w * 0.14, h * 0.22, d * 0.14);
    const hw = Math.max(0.01, w * 0.5 - bevel);
    const hd = Math.max(0.01, d * 0.5 - bevel);
    const cr = Math.min(bevel * 0.9, hw * 0.45, hd * 0.45);

    const shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo(hw - cr, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    shape.lineTo(hw, hd - cr);
    shape.quadraticCurveTo(hw, hd, hw - cr, hd);
    shape.lineTo(-hw + cr, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    shape.lineTo(-hw, -hd + cr);
    shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.008, h - bevel * 2),
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 4
    });
    geo.rotateX(-Math.PI / 2);
    geo.center();
    return geo;
}

function createBowLoopGeo() {
    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.0, 0.0, 0.0),
        new THREE.Vector3(0.11, 0.14, 0.06),
        new THREE.Vector3(0.24, 0.16, 0.02),
        new THREE.Vector3(0.27, 0.05, -0.02),
        new THREE.Vector3(0.16, -0.01, -0.05),
        new THREE.Vector3(0.0, 0.0, 0.0)
    ], true, 'centripetal', 0.5);
    const geo = new THREE.TubeGeometry(curve, 20, 0.052, 7, true);
    geo.scale(1.0, 0.92, 0.56);
    return geo;
}

function createBowTailGeo() {
    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.0, 0.025, 0.0),
        new THREE.Vector3(0.07, 0.05, 0.16),
        new THREE.Vector3(0.13, 0.015, 0.34),
        new THREE.Vector3(0.16, -0.055, 0.48)
    ]);
    const geo = new THREE.TubeGeometry(curve, 14, 0.044, 6, false);
    geo.scale(1.0, 0.24, 1.0);
    return geo;
}

function createRibbonSatinTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, size, size);
    // Fine woven satin weft ribs
    for (let y = 0; y < size; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? '#a8a8a8' : '#7c7c7c';
        ctx.fillRect(0, y, size, 1);
    }
    // Crisp stitched selvedge edges
    ctx.fillStyle = '#e0e0e0';
    for (let y = 2; y < size; y += 6) {
        ctx.fillRect(3, y, 2, 3);
        ctx.fillRect(size - 5, y, 2, 3);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.0, 4.0);
    return tex;
}

function createPaperGrainTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    let seed = 1337;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(158 + (rand() - 0.5) * 44);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.8, 1.8);
    return tex;
}

function createWrappingTexture(baseHex, accentHex, pattern) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle matte-paper tone variation
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.02)');
    grad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = accentHex;
    ctx.fillStyle = accentHex;

    if (pattern === 'pinstripe') {
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 3;
        for (let i = -size; i < size * 2; i += 28) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + size, size);
            ctx.stroke();
        }
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 1.2;
        for (let i = -size + 10; i < size * 2; i += 28) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i + size, size);
            ctx.stroke();
        }
    } else if (pattern === 'dots') {
        ctx.globalAlpha = 0.34;
        for (let y = 16; y < size; y += 36) {
            const offset = ((y / 36) | 0) % 2 === 0 ? 0 : 18;
            for (let x = 16 + offset; x < size; x += 36) {
                ctx.beginPath();
                ctx.arc(x, y, 4.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    } else if (pattern === 'tartan') {
        ctx.globalAlpha = 0.16;
        for (let i = 0; i < size; i += 64) {
            ctx.fillRect(i, 0, 14, size);
            ctx.fillRect(0, i, size, 14);
        }
        ctx.globalAlpha = 0.30;
        ctx.lineWidth = 2;
        for (let i = 32; i < size; i += 64) {
            ctx.beginPath();
            ctx.moveTo(i, 0); ctx.lineTo(i, size);
            ctx.moveTo(0, i); ctx.lineTo(size, i);
            ctx.stroke();
        }
    } else if (pattern === 'stars') {
        const pts = [
            [32, 34, 7], [116, 28, 5], [198, 52, 8], [76, 108, 6],
            [162, 126, 7], [228, 168, 5], [44, 184, 8], [126, 208, 6], [202, 224, 5]
        ];
        ctx.globalAlpha = 0.38;
        for (const [cx, cy, sr] of pts) {
            ctx.beginPath();
            ctx.moveTo(cx, cy - sr);
            ctx.quadraticCurveTo(cx + 1.4, cy - 1.4, cx + sr, cy);
            ctx.quadraticCurveTo(cx + 1.4, cy + 1.4, cx, cy + sr);
            ctx.quadraticCurveTo(cx - 1.4, cy + 1.4, cx - sr, cy);
            ctx.quadraticCurveTo(cx - 1.4, cy - 1.4, cx, cy - sr);
            ctx.fill();
        }
    } else if (pattern === 'stripes') {
        ctx.globalAlpha = 0.22;
        for (let x = 0; x < size; x += 32) {
            ctx.fillRect(x, 0, 10, size);
        }
    } else if (pattern === 'diamond') {
        ctx.globalAlpha = 0.26;
        ctx.lineWidth = 1.8;
        const step = 42;
        for (let y = -step; y < size + step; y += step) {
            for (let x = -step; x < size + step; x += step) {
                ctx.beginPath();
                ctx.moveTo(x, y - step * 0.5);
                ctx.lineTo(x + step * 0.5, y);
                ctx.lineTo(x, y + step * 0.5);
                ctx.lineTo(x - step * 0.5, y);
                ctx.closePath();
                ctx.stroke();
            }
        }
    } else {
        // Delicate 6-spoke snowflake / blossom lattice
        ctx.globalAlpha = 0.30;
        ctx.lineWidth = 1.8;
        const step = 64;
        for (let y = 32; y < size; y += step) {
            for (let x = 32; x < size; x += step) {
                for (let k = 0; k < 3; k++) {
                    const a = (k * Math.PI) / 3;
                    ctx.beginPath();
                    ctx.moveTo(x - Math.cos(a) * 11, y - Math.sin(a) * 11);
                    ctx.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
                    ctx.stroke();
                }
            }
        }
    }

    ctx.globalAlpha = 1.0;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.68, 0.68);
    return tex;
}

function createSparkTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0.0, 'rgba(255,252,235,1.0)');
    g.addColorStop(0.32, 'rgba(255,230,150,0.85)');
    g.addColorStop(0.7, 'rgba(255,196,120,0.22)');
    g.addColorStop(1.0, 'rgba(255,180,100,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export class IceLakeAndGifts {
    constructor(scene, treeRootGroup, fireworksSystem, onGiftOpened) {
        this.scene = scene;
        this.treeRootGroup = treeRootGroup;
        this.fireworksSystem = fireworksSystem;
        this.onGiftOpened = onGiftOpened;

        this.isNaturalSky = SITE && SITE.skyPalette === 'natural';
        this.isPrincess = !!(SITE && SITE.id === 'princess' && !SITE.evergreen && !SITE.colorful);
        this.skyStyle = this.isNaturalSky ? 1.0 : 0.0;

        this.lakeY = -12.25;
        this.giftBoxes = [];
        this.hoveredGift = null;
        this.raycaster = new THREE.Raycaster();
        this.pointerNDC = new THREE.Vector2();

        this._smoothBass = 0.2;
        this._smoothHigh = 0.1;
        this._smoothFlash = new THREE.Color(0, 0, 0);
        this._burstPosArr = Array.from({ length: MAX_BURST_LIGHTS }, () => new THREE.Vector3(0, 20, -20));
        this._burstColArr = Array.from({ length: MAX_BURST_LIGHTS }, () => new THREE.Color(0, 0, 0));

        this._buildSnowfieldTerrain();
        this._buildGiftBoxes();
        this._buildLidSparkPool();
    }

    onResize() {}

    // Lightweight no-op: no planar WebGLRenderTarget pass -> avoids black flicker over EffectComposer.
    renderReflection() {}

    _buildSnowfieldTerrain() {
        const geo = new THREE.PlaneGeometry(172, 172, 136, 136);
        geo.rotateX(-Math.PI / 2);

        this.lakeMat = new THREE.ShaderMaterial({
            vertexShader: SNOWFIELD_VERT,
            fragmentShader: SNOWFIELD_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uFade: { value: 0.45 },
                uAudioBass: { value: 0.2 },
                uAudioHigh: { value: 0.1 },
                uSkyStyle: { value: this.skyStyle },
                uEnableLake: { value: this.isPrincess ? 1.0 : 0.0 },
                uFireworkFlash: { value: this._smoothFlash },
                uBurstPos: { value: this._burstPosArr },
                uBurstCol: { value: this._burstColArr }
            },
            transparent: true,
            depthWrite: false
        });

        this.lakeMesh = new THREE.Mesh(geo, this.lakeMat);
        this.lakeMesh.position.y = this.lakeY;
        this.lakeMesh.renderOrder = -6;
        this.scene.add(this.lakeMesh);
    }

    _buildGiftBoxes() {
        this.giftsContainer = new THREE.Group();
        this.treeRootGroup.add(this.giftsContainer);

        // Cohesive palettes: sakura night vs natural holiday (zero biography/text).
        const palette = this.isNaturalSky
            ? [
                { boxHex: '#b23a48', accHex: '#f6e3b4', ribCol: 0xf4d58d, tissueCol: 0xfff3d6, pattern: 'pinstripe' },
                { boxHex: '#2f5d62', accHex: '#dfeee8', ribCol: 0xf3e5c0, tissueCol: 0xf4faf7, pattern: 'tartan' },
                { boxHex: '#f2eadc', accHex: '#c9a66b', ribCol: 0xb23a48, tissueCol: 0xfff9ee, pattern: 'dots' },
                { boxHex: '#2e4a7d', accHex: '#dbeafe', ribCol: 0xe6edf5, tissueCol: 0xeef5ff, pattern: 'stars' },
                { boxHex: '#c9a050', accHex: '#fff5d6', ribCol: 0xfaf3e0, tissueCol: 0xfff8e6, pattern: 'stripes' },
                { boxHex: '#6c5b7b', accHex: '#ede3f5', ribCol: 0xf3d5b5, tissueCol: 0xf7f1fc, pattern: 'diamond' },
                { boxHex: '#5b8291', accHex: '#e6f2f5', ribCol: 0xf7e1ae, tissueCol: 0xf2f9fb, pattern: 'blossom' }
            ]
            : [
                { boxHex: '#f4b0c7', accHex: '#fff6e8', ribCol: 0xf5d487, tissueCol: 0xfff4f7, pattern: 'pinstripe' },
                { boxHex: '#4f7d96', accHex: '#e6f3f8', ribCol: 0xfaf3e6, tissueCol: 0xf2f8fb, pattern: 'stars' },
                { boxHex: '#f7eee4', accHex: '#d88ca5', ribCol: 0xd47693, tissueCol: 0xfff8f2, pattern: 'dots' },
                { boxHex: '#9e4260', accHex: '#fce6ee', ribCol: 0xf6d892, tissueCol: 0xfff0f5, pattern: 'tartan' },
                { boxHex: '#7f6ea8', accHex: '#f2ecff', ribCol: 0xfadce6, tissueCol: 0xf6f2ff, pattern: 'stripes' },
                { boxHex: '#dfb28d', accHex: '#fff6ec', ribCol: 0xfdf4e4, tissueCol: 0xfff7ef, pattern: 'diamond' },
                { boxHex: '#5c8c8a', accHex: '#e8f5f4', ribCol: 0xf4d58d, tissueCol: 0xf2f9f8, pattern: 'blossom' }
            ];

        // Compact heights & radii r ≈ 5.5..6.15 keep tree trunk visible and pet lane (r ≈ 7.3..9.2) clear.
        const layout = [
            { x: -4.35, z:  4.20, w: 1.50, h: 1.18, d: 1.46, rotY:  0.42 },
            { x:  4.45, z:  4.00, w: 1.32, h: 1.40, d: 1.32, rotY: -0.52 },
            { x: -1.90, z:  5.30, w: 1.42, h: 0.96, d: 1.30, rotY:  0.22 },
            { x:  2.10, z:  5.15, w: 1.36, h: 1.12, d: 1.36, rotY: -0.26 },
            { x: -5.85, z:  0.45, w: 1.48, h: 1.24, d: 1.38, rotY:  0.95 },
            { x:  5.75, z: -0.30, w: 1.46, h: 1.06, d: 1.52, rotY: -0.85 },
            { x:  0.00, z: -5.50, w: 1.40, h: 1.22, d: 1.40, rotY:  3.05 }
        ];

        const grainTex = createPaperGrainTexture();
        const satinTex = createRibbonSatinTexture();
        const shadowGeo = new THREE.PlaneGeometry(1, 1);
        shadowGeo.rotateX(-Math.PI / 2);
        const shadowCol = this.isNaturalSky
            ? new THREE.Color(0.025, 0.038, 0.082)
            : new THREE.Color(0.035, 0.022, 0.078);

        const bowLoopGeo = createBowLoopGeo();
        const bowTailGeo = createBowTailGeo();
        const knotGeo = new THREE.SphereGeometry(0.095, 10, 8);
        knotGeo.scale(1.12, 0.72, 1.08);
        const tagCardGeo = new THREE.BoxGeometry(0.24, 0.014, 0.145);
        const tagEyeletGeo = new THREE.TorusGeometry(0.020, 0.006, 6, 10);
        tagEyeletGeo.rotateX(Math.PI / 2);
        const tagCordGeo = new THREE.CylinderGeometry(0.005, 0.005, 1.0, 4);
        const tagCardMat = new THREE.MeshStandardMaterial({
            color: 0xfbf5ea,
            emissive: 0x3b2f24,
            emissiveIntensity: 0.08,
            roughness: 0.78,
            metalness: 0.02
        });
        const tagGoldMat = new THREE.MeshStandardMaterial({
            color: 0xf3d18a,
            emissive: 0x7a5c20,
            emissiveIntensity: 0.22,
            roughness: 0.28,
            metalness: 0.55
        });
        const creviceMat = new THREE.MeshBasicMaterial({
            color: 0x160f1f,
            transparent: true,
            opacity: 0.52,
            depthWrite: false
        });
        const linerMat = new THREE.MeshStandardMaterial({
            color: 0x24172b,
            roughness: 0.92,
            metalness: 0.0
        });
        const tissueGeo = new THREE.ConeGeometry(0.18, 0.28, 5);
        const beaconGeo = new THREE.OctahedronGeometry(0.15, 0);

        layout.forEach((sp, idx) => {
            const pal = palette[idx];
            const wrapTex = createWrappingTexture(pal.boxHex, pal.accHex, pal.pattern);

            const root = new THREE.Group();
            root.position.set(sp.x, this.lakeY + sp.h * 0.5, sp.z);
            root.rotation.y = sp.rotY;
            root.scale.setScalar(0.0001);

            const boxMat = new THREE.MeshStandardMaterial({
                map: wrapTex,
                roughnessMap: grainTex,
                bumpMap: grainTex,
                bumpScale: 0.012,
                emissive: new THREE.Color(pal.boxHex),
                emissiveIntensity: this.isPrincess ? 0.09 : 0.12,
                metalness: 0.08,
                roughness: 0.64
            });

            const ribbonMat = new THREE.MeshStandardMaterial({
                color: pal.ribCol,
                roughnessMap: satinTex,
                bumpMap: satinTex,
                bumpScale: 0.008,
                emissive: pal.ribCol,
                emissiveIntensity: 0.25,
                metalness: 0.34,
                roughness: 0.28
            });

            const bodyMesh = new THREE.Mesh(createRoundedBoxGeo(sp.w, sp.h, sp.d, 0.055), boxMat);
            bodyMesh.userData.giftIndex = idx;
            root.add(bodyMesh);

            // Subtle dark interior liner + ruffled tissue peeks visible when opened
            const linerMesh = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.88, 0.04, sp.d * 0.88), linerMat);
            linerMesh.position.y = sp.h * 0.5 - 0.015;
            root.add(linerMesh);

            const tissueMat = new THREE.MeshStandardMaterial({
                color: pal.tissueCol,
                emissive: pal.tissueCol,
                emissiveIntensity: 0.14,
                roughness: 0.85,
                metalness: 0.0,
                transparent: true,
                opacity: 0.0
            });
            const tissueGroup = new THREE.Group();
            tissueGroup.position.y = sp.h * 0.5 - 0.02;
            for (let t = 0; t < 4; t++) {
                const a = (t * Math.PI) * 0.5 + 0.4;
                const peak = new THREE.Mesh(tissueGeo, tissueMat);
                peak.position.set(Math.cos(a) * sp.w * 0.18, 0.06, Math.sin(a) * sp.d * 0.18);
                peak.rotation.set((t % 2 === 0 ? 1 : -1) * 0.38, a, (t < 2 ? 1 : -1) * 0.32);
                peak.scale.set(1.0 + (t % 2) * 0.25, 0.85 + (t % 3) * 0.18, 0.65);
                tissueGroup.add(peak);
            }
            root.add(tissueGroup);

            // Body satin cross-ribbons
            const ribW = Math.min(sp.w, sp.d) * 0.155;
            const vRib1 = new THREE.Mesh(createRoundedBoxGeo(sp.w * 1.028, sp.h * 1.006, ribW, 0.012), ribbonMat);
            const vRib2 = new THREE.Mesh(createRoundedBoxGeo(ribW, sp.h * 1.006, sp.d * 1.028, 0.012), ribbonMat);
            vRib1.userData.giftIndex = idx;
            vRib2.userData.giftIndex = idx;
            root.add(vRib1, vRib2);

            // Crisp recessed shadow lip where overhanging lid meets body
            const creviceLip = new THREE.Mesh(
                new THREE.BoxGeometry(sp.w * 1.045, 0.032, sp.d * 1.045),
                creviceMat
            );
            creviceLip.position.y = sp.h * 0.5 - 0.016;
            root.add(creviceLip);

            // Hinged overhanging lid
            const lidPivot = new THREE.Group();
            lidPivot.position.set(0, sp.h * 0.5, -sp.d * 0.5);
            root.add(lidPivot);

            const lidH = 0.24;
            const lidMesh = new THREE.Mesh(createRoundedBoxGeo(sp.w * 1.085, lidH, sp.d * 1.085, 0.045), boxMat);
            lidMesh.position.set(0, lidH * 0.5, sp.d * 0.5);
            lidMesh.userData.giftIndex = idx;
            lidPivot.add(lidMesh);

            const lRib1 = new THREE.Mesh(createRoundedBoxGeo(sp.w * 1.11, lidH * 1.08, ribW * 1.06, 0.012), ribbonMat);
            const lRib2 = new THREE.Mesh(createRoundedBoxGeo(ribW * 1.06, lidH * 1.08, sp.d * 1.11, 0.012), ribbonMat);
            lRib1.position.copy(lidMesh.position);
            lRib2.position.copy(lidMesh.position);
            lRib1.userData.giftIndex = idx;
            lRib2.userData.giftIndex = idx;
            lidPivot.add(lRib1, lRib2);

            // Sculpted 4-loop satin bow + wrapped knot + curved draping tails
            const bowGroup = new THREE.Group();
            bowGroup.position.set(0, lidH + 0.032, sp.d * 0.5);
            const bowScale = sp.w * 1.08;
            bowGroup.scale.setScalar(bowScale);

            const loopConfigs = [
                { ry:  0.18, rz:  0.04, sx: 1.06, sy: 1.12 },
                { ry: Math.PI - 0.18, rz: 0.04, sx: 1.06, sy: 1.12 },
                { ry: -0.48, rz:  0.22, sx: 0.80, sy: 0.98 },
                { ry: Math.PI + 0.48, rz: 0.22, sx: 0.80, sy: 0.98 }
            ];
            for (const lc of loopConfigs) {
                const loop = new THREE.Mesh(bowLoopGeo, ribbonMat);
                loop.rotation.set(0.08, lc.ry, lc.rz);
                loop.scale.set(lc.sx, lc.sy, 1.0);
                loop.userData.giftIndex = idx;
                bowGroup.add(loop);
            }

            const knot = new THREE.Mesh(knotGeo, ribbonMat);
            knot.position.set(0, 0.035, 0);
            knot.userData.giftIndex = idx;
            bowGroup.add(knot);

            const tailL = new THREE.Mesh(bowTailGeo, ribbonMat);
            tailL.rotation.y = -0.58;
            tailL.userData.giftIndex = idx;
            const tailR = new THREE.Mesh(bowTailGeo, ribbonMat);
            tailR.scale.x = -1.0;
            tailR.rotation.y = 0.58;
            tailR.userData.giftIndex = idx;
            bowGroup.add(tailL, tailR);
            lidPivot.add(bowGroup);

            // Tiny blank decorative gift tag resting on lid beside the bow, tied with a thin gold cord
            const tagGroup = new THREE.Group();
            tagGroup.position.set(sp.w * 0.25, lidH + 0.020, sp.d * 0.67);
            tagGroup.rotation.set(0.04, -0.52, -0.02);
            const tagCard = new THREE.Mesh(tagCardGeo, tagCardMat);
            const tagEyelet = new THREE.Mesh(tagEyeletGeo, tagGoldMat);
            tagEyelet.position.set(-0.085, 0.008, 0);
            tagGroup.add(tagCard, tagEyelet);
            lidPivot.add(tagGroup);

            const cordStart = new THREE.Vector3(0, lidH + 0.06, sp.d * 0.5);
            const cordEnd = new THREE.Vector3(sp.w * 0.18, lidH + 0.028, sp.d * 0.63);
            const cordDir = new THREE.Vector3().subVectors(cordEnd, cordStart);
            const cordMesh = new THREE.Mesh(tagCordGeo, tagGoldMat);
            cordMesh.position.copy(cordStart).addScaledVector(cordDir, 0.5);
            cordMesh.scale.set(1, cordDir.length(), 1);
            cordMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cordDir.normalize());
            lidPivot.add(cordMesh);

            // Ground-locked soft rounded-rectangle contact shadow (stays planted when gift hops)
            const pad = 1.50;
            const sw = sp.w + pad;
            const sd = sp.d + pad;
            const rLen = Math.hypot(sp.x, sp.z) || 1;
            const shadowMat = new THREE.ShaderMaterial({
                vertexShader: CONTACT_SHADOW_VERT,
                fragmentShader: CONTACT_SHADOW_FRAG,
                uniforms: {
                    uHalfSize: { value: new THREE.Vector2((sp.w * 0.48) / sw, (sp.d * 0.48) / sd) },
                    uOpacity: { value: 0.0 },
                    uLift: { value: 0.0 },
                    uShadowCol: { value: shadowCol }
                },
                transparent: true,
                depthWrite: false
            });
            const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
            shadowMesh.position.set(
                sp.x + (sp.x / rLen) * 0.14,
                this.lakeY + 0.016,
                sp.z + (sp.z / rLen) * 0.14
            );
            shadowMesh.rotation.y = sp.rotY;
            shadowMesh.scale.set(sw, 1, sd);
            shadowMesh.renderOrder = -3;
            this.giftsContainer.add(shadowMesh);

            // Floating unread star-crystal beacon
            const beaconMat = new THREE.MeshBasicMaterial({
                color: new THREE.Color('#ffe08a').multiplyScalar(0.84),
                transparent: true,
                opacity: 0.88
            });
            const unopenedBeacon = new THREE.Mesh(beaconGeo, beaconMat);
            unopenedBeacon.position.set(0, sp.h * 0.5 + 0.82, 0);
            unopenedBeacon.userData.giftIndex = idx;
            root.add(unopenedBeacon);

            const coreMat = new THREE.MeshBasicMaterial({
                color: 0xfef08a,
                transparent: true,
                opacity: 0.0
            });
            const innerCore = new THREE.Mesh(new THREE.SphereGeometry(sp.w * 0.24, 12, 12), coreMat);
            innerCore.position.set(0, sp.h * 0.34, 0);
            root.add(innerCore);

            const mouthGlowMat = new THREE.MeshBasicMaterial({
                color: 0xffe49e,
                transparent: true,
                opacity: 0.0,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });
            const mouthGlow = new THREE.Mesh(shadowGeo, mouthGlowMat);
            mouthGlow.position.set(0, sp.h * 0.5 + 0.005, 0);
            mouthGlow.scale.set(sp.w * 0.82, 1, sp.d * 0.82);
            root.add(mouthGlow);

            this.giftsContainer.add(root);
            this.giftBoxes.push({
                index: idx,
                h: sp.h,
                sw,
                sd,
                root,
                lidPivot,
                creviceLip,
                innerCore,
                mouthGlow,
                mouthGlowMat,
                tissueGroup,
                tissueMat,
                unopenedBeacon,
                beaconMat,
                ribbonMat,
                boxMat,
                shadowMesh,
                shadowMat,
                baseY: this.lakeY + sp.h * 0.5,
                isOpen: false,
                everOpened: false,
                openAngle: 0,
                bouncePhase: idx * 1.15 + 0.4
            });
        });
    }

    markGiftRead(idx) {
        const g = this.giftBoxes[idx];
        if (g) {
            g.everOpened = true;
        }
    }

    _buildLidSparkPool() {
        const COUNT = 180;
        this.sparkPos = new Float32Array(COUNT * 3);
        this.sparkVel = new Float32Array(COUNT * 3);
        this.sparkAge = new Float32Array(COUNT);
        this.sparkLife = new Float32Array(COUNT);
        for (let i = 0; i < COUNT; i++) {
            this.sparkAge[i] = 99;
            this.sparkLife[i] = 1;
            this.sparkPos[i * 3 + 1] = -999;
        }
        this.sparkCursor = 0;

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
        this.sparkMat = new THREE.PointsMaterial({
            color: 0xfde68a,
            map: createSparkTexture(),
            size: 0.58,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.sparkPoints = new THREE.Points(geo, this.sparkMat);
        this.sparkPoints.frustumCulled = false;
        this.sparkPoints.renderOrder = 2;
        this.scene.add(this.sparkPoints);
    }

    _emitGiftSparks(worldPos) {
        const COUNT = this.sparkAge.length;
        for (let k = 0; k < 45; k++) {
            const i = this.sparkCursor;
            this.sparkCursor = (this.sparkCursor + 1) % COUNT;
            this.sparkPos[i * 3] = worldPos.x + (Math.random() - 0.5) * 0.8;
            this.sparkPos[i * 3 + 1] = worldPos.y + 0.5;
            this.sparkPos[i * 3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.8;

            const ang = Math.random() * Math.PI * 2;
            const sp = 2.2 + Math.random() * 4.5;
            this.sparkVel[i * 3] = Math.cos(ang) * sp;
            this.sparkVel[i * 3 + 1] = 5.5 + Math.random() * 6.5;
            this.sparkVel[i * 3 + 2] = Math.sin(ang) * sp;
            this.sparkAge[i] = 0;
            this.sparkLife[i] = 0.85 + Math.random() * 0.5;
        }
    }

    _pickGiftIndex(clientX, clientY, camera) {
        this.pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
        this.pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, camera);

        const hits = this.raycaster.intersectObjects(this.giftsContainer.children, true);
        for (let i = 0; i < hits.length; i++) {
            const idx = hits[i].object.userData.giftIndex;
            if (idx !== undefined) return idx;
        }
        return -1;
    }

    handlePointerMove(clientX, clientY, camera) {
        const idx = this._pickGiftIndex(clientX, clientY, camera);
        if (idx >= 0) {
            this.hoveredGift = this.giftBoxes[idx];
            document.body.style.cursor = 'pointer';
            return true;
        }
        if (this.hoveredGift) {
            this.hoveredGift = null;
            document.body.style.cursor = '';
        }
        return false;
    }

    handleClick(clientX, clientY, camera) {
        const idx = this._pickGiftIndex(clientX, clientY, camera);
        if (idx >= 0) {
            const gift = this.giftBoxes[idx];
            if (gift.root.scale.x < 0.05) return false;
            gift.isOpen = true;
            gift.everOpened = true;

            gift.root.getWorldPosition(_tmpWorldPos);
            this._emitGiftSparks(_tmpWorldPos);

            if (this.onGiftOpened) {
                this.onGiftOpened(gift.index, _tmpWorldPos.clone(), true);
            }
            return true;
        }
        return false;
    }

    closeActiveLids() {
        this.giftBoxes.forEach(g => {
            g.isOpen = false;
        });
    }

    reset() {
        this.lakeMat.uniforms.uFade.value = 0.45;
        this._smoothFlash.setRGB(0, 0, 0);
        for (let i = 0; i < MAX_BURST_LIGHTS; i++) {
            this._burstColArr[i].setRGB(0, 0, 0);
        }
        this.giftBoxes.forEach(g => {
            g.isOpen = false;
            g.openAngle = 0;
            g.lidPivot.rotation.x = 0;
            g.root.scale.setScalar(0.0001);
            g.creviceLip.visible = true;
            g.shadowMat.uniforms.uOpacity.value = 0.0;
            g.tissueMat.opacity = 0.0;
            g.mouthGlowMat.opacity = 0.0;
        });
    }

    update(dt, elapsed, assembleTime, audioEnergy, treeMorphScatter, treeMorphHeart) {
        const safeDt = Math.min(0.1, Math.max(0.0, Number.isFinite(dt) ? dt : 0.016));
        const snowFade = 0.42 + 0.58 * THREE.MathUtils.smoothstep(assembleTime, 1.5, 8.8);

        // Smooth audio energy (bass in [0.15, 0.55], high in [0, 0.72]) for gentle breathing
        const rawBass = (audioEnergy && Number.isFinite(audioEnergy.bass)) ? audioEnergy.bass : 0.2;
        const rawHigh = (audioEnergy && Number.isFinite(audioEnergy.high)) ? audioEnergy.high : 0.1;
        this._smoothBass = THREE.MathUtils.lerp(this._smoothBass, rawBass, Math.min(1, safeDt * 4.5));
        this._smoothHigh = THREE.MathUtils.lerp(this._smoothHigh, rawHigh, Math.min(1, safeDt * 5.0));

        this.lakeMat.uniforms.uTime.value = elapsed;
        this.lakeMat.uniforms.uFade.value = snowFade;
        this.lakeMat.uniforms.uAudioBass.value = this._smoothBass;
        this.lakeMat.uniforms.uAudioHigh.value = this._smoothHigh;

        // Smooth ambient firework flash & per-burst directional reflection lights (zero flicker)
        const flashLerp = Math.min(1, safeDt * 7.5);
        if (this.fireworksSystem && this.fireworksSystem.ambientFlashColor) {
            const fc = this.fireworksSystem.ambientFlashColor;
            this._smoothFlash.r = THREE.MathUtils.lerp(this._smoothFlash.r, Math.min(0.65, Math.max(0, fc.r)), flashLerp);
            this._smoothFlash.g = THREE.MathUtils.lerp(this._smoothFlash.g, Math.min(0.65, Math.max(0, fc.g)), flashLerp);
            this._smoothFlash.b = THREE.MathUtils.lerp(this._smoothFlash.b, Math.min(0.65, Math.max(0, fc.b)), flashLerp);
        } else {
            this._smoothFlash.multiplyScalar(Math.max(0, 1 - flashLerp));
        }

        if (this.isPrincess) {
            const burstLights = (this.fireworksSystem && Array.isArray(this.fireworksSystem.burstLights))
                ? this.fireworksSystem.burstLights
                : null;
            for (let i = 0; i < MAX_BURST_LIGHTS; i++) {
                const dstCol = this._burstColArr[i];
                const dstPos = this._burstPosArr[i];
                const bl = burstLights && burstLights[i];
                if (bl && bl.light && bl.age < bl.life && bl.life > 0 && bl.baseColor) {
                    const p = Math.min(1, Math.max(0, bl.age / bl.life));
                    const fade = Math.pow(1.0 - p, 1.85);
                    dstPos.copy(bl.light.position);
                    dstCol.r = THREE.MathUtils.lerp(dstCol.r, bl.baseColor.r * fade, Math.min(1, safeDt * 12.0));
                    dstCol.g = THREE.MathUtils.lerp(dstCol.g, bl.baseColor.g * fade, Math.min(1, safeDt * 12.0));
                    dstCol.b = THREE.MathUtils.lerp(dstCol.b, bl.baseColor.b * fade, Math.min(1, safeDt * 12.0));
                } else {
                    const decay = Math.max(0, 1 - safeDt * 8.0);
                    dstCol.multiplyScalar(decay);
                }
            }
        }

        const giftAppear = THREE.MathUtils.smoothstep(assembleTime, 7.6, 10.0)
                         * (1.0 - treeMorphScatter)
                         * (1.0 - treeMorphHeart);

        this.giftBoxes.forEach(g => {
            const isHovered = (this.hoveredGift === g);
            const unreadPulse = !g.everOpened ? (0.032 * Math.sin(elapsed * 3.0 + g.index * 1.1)) : 0;
            const targetScale = Math.max(0.0001, giftAppear * ((isHovered ? 1.12 : 1.0) + unreadPulse));
            const s = THREE.MathUtils.lerp(g.root.scale.x, targetScale, Math.min(1, safeDt * 7.0));
            g.root.scale.setScalar(s);

            const hop = isHovered
                ? Math.abs(Math.sin(elapsed * 5.2)) * 0.20
                : (!g.everOpened ? Math.abs(Math.sin(elapsed * 2.1 + g.bouncePhase)) * 0.045 : 0);
            g.root.position.y = g.baseY + hop * giftAppear;

            // Keep contact shadow anchored on the snow; soften slightly as gift hops
            const liftNorm = Math.min(1.0, hop * 4.0);
            g.shadowMat.uniforms.uOpacity.value = Math.min(1.0, s * 1.05);
            g.shadowMat.uniforms.uLift.value = liftNorm;
            const shScale = Math.max(0.0001, s * (1.0 + liftNorm * 0.08));
            g.shadowMesh.scale.set(g.sw * shScale, 1, g.sd * shScale);

            const targetAng = g.isOpen ? -1.95 : (g.everOpened ? -0.52 : 0.0);
            g.openAngle = THREE.MathUtils.lerp(g.openAngle, targetAng, Math.min(1, safeDt * 6.5));
            g.lidPivot.rotation.x = g.openAngle;

            // Reveal ruffled tissue paper peeks & warm mouth glow as lid opens; hide dark rim crevice
            const openFrac = Math.min(1.0, Math.max(0.0, -g.openAngle / 1.4));
            g.creviceLip.visible = openFrac < 0.06;
            g.tissueMat.opacity = openFrac * 0.92;
            g.tissueGroup.visible = g.tissueMat.opacity > 0.02;
            g.tissueGroup.position.y = g.h * 0.5 - 0.04 + openFrac * 0.14;
            g.mouthGlowMat.opacity = openFrac * (g.isOpen ? 0.42 : 0.22);
            g.mouthGlow.visible = g.mouthGlowMat.opacity > 0.01;

            // Floating unread star-crystal beacon spins above unread gifts, fades out once read
            g.unopenedBeacon.rotation.y = elapsed * 2.2 + g.index;
            g.unopenedBeacon.position.y = g.h * 0.5 + 0.80 + Math.sin(elapsed * 3.2 + g.index) * 0.12;
            const targetBeaconOp = g.everOpened ? 0.0 : (0.68 + 0.24 * Math.sin(elapsed * 3.8 + g.index));
            g.beaconMat.opacity = THREE.MathUtils.lerp(g.beaconMat.opacity, targetBeaconOp, Math.min(1, safeDt * 6.0));
            g.unopenedBeacon.visible = g.beaconMat.opacity > 0.02;

            g.innerCore.material.opacity = THREE.MathUtils.lerp(
                g.innerCore.material.opacity,
                g.isOpen ? 0.88 : (g.everOpened ? 0.42 : 0.0),
                Math.min(1, safeDt * 6.0)
            );
            g.ribbonMat.emissiveIntensity = isHovered ? 0.48 : (!g.everOpened ? 0.26 : 0.18);
            g.boxMat.emissiveIntensity = isHovered ? 0.17 : (this.isPrincess ? 0.09 : 0.12);
        });

        let anySpark = false;
        const COUNT = this.sparkAge.length;
        for (let i = 0; i < COUNT; i++) {
            if (this.sparkAge[i] >= this.sparkLife[i]) {
                this.sparkPos[i * 3 + 1] = -999;
                continue;
            }
            anySpark = true;
            this.sparkAge[i] += safeDt;
            this.sparkVel[i * 3 + 1] -= 11.5 * safeDt;
            this.sparkPos[i * 3] += this.sparkVel[i * 3] * safeDt;
            this.sparkPos[i * 3 + 1] += this.sparkVel[i * 3 + 1] * safeDt;
            this.sparkPos[i * 3 + 2] += this.sparkVel[i * 3 + 2] * safeDt;
        }
        if (anySpark) {
            this.sparkPoints.geometry.attributes.position.needsUpdate = true;
        }
    }
}
