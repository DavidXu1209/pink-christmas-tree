// ============================================================================
// Storybook Hand-Illustrated 2D Animated Kittens & Puppies (`js/pets.js`)
//   4 Kawaii Picture-Book Pets frolicking around the Christmas Tree Snow-Island:
//     Row 0: 🤍 奶白布偶小奶猫 (Ragdoll Kitten, tilted Santa hat, ruby scarf, sapphire eyes)
//     Row 1: 🧡 暖橘虎斑小橘猫 (Ginger Tabby Kitten, forehead 'M' & stripes, emerald scarf + gold bell)
//     Row 2: 🐕 豆豆眉白屁股柯基 (Pembroke Corgi, bean brows, plump white loaf butt, sky scarf, tongue blep)
//     Row 3: 🐶 鹿角垂耳奶油小金毛 (Golden Retriever Puppy, floppy ears, mini reindeer antlers, rose bow)
//   Craft & Engineering:
//     - 4096x2048 desktop / 2048x1024 mobile (8 frames x 4 breeds) Two-Pass Cocoa-Ink + Watercolor Gouache Atlas
//     - 8 Hand-Animated Poses per breed:
//         [0..3] Full-stretch bounding run cycle
//         [4]    Butt-wiggle pounce crouch
//         [5]    Joyful star-jump / yarn-ball swat (\ ^o^ /)
//         [6]    Roly-poly tussle tumble
//         [7]    Belly-up happy paw-wiggle (> ω <)
//     - Bounded Linear Shader (< 0.44 linear, safely below 0.48 Bloom threshold -> ZERO white blowout!)
//     - Y-Cylindrical Upright Meshes -> Paws planted on snow + physically exact upside-down lake reflection!
// ============================================================================

import * as THREE from 'three';
import { SITE } from 'site-config';

const ATLAS_COLS = 8;
const ATLAS_ROWS = 4;
const CELL_SIZE = 512;

const INK_COLOR = '#592b40';
const STICKER_RIM = 'rgba(255, 232, 242, 0.48)';

const STORYBOOK_VERT = /* glsl */ `
    uniform float uFlipX;
    varying vec2 vUv;

    void main() {
        vUv = vec2(uFlipX > 0.5 ? (1.0 - uv.x) : uv.x, uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const STORYBOOK_FRAG = /* glsl */ `
    uniform sampler2D uAtlas;
    uniform vec2 uFrameOffset;
    uniform vec2 uFrameScale;
    uniform float uOpacity;
    uniform float uWarmth;
    uniform float uClickGlow;

    varying vec2 vUv;

    void main() {
        vec2 uv = uFrameOffset + clamp(vUv, 0.004, 0.996) * uFrameScale;
        vec4 tex = texture2D(uAtlas, uv);
        float alpha = tex.a * uOpacity;
        if (alpha < 0.08) discard;

        // Unpremultiply canvas alpha so dark cocoa outlines never halo dark/light fringes
        vec3 srgb = tex.rgb / max(tex.a, 0.001);
        srgb = clamp(srgb, 0.0, 1.0);

        // Exact sRGB -> Linear capped strictly below 0.48 UnrealBloomPass threshold
        // so white kittens & golden puppies NEVER blow out into glowing white blobs!
        vec3 lin = pow(srgb, vec3(2.15)) * 0.43;

        // Subtle warm candlelight kiss from the Christmas tree above
        lin *= mix(vec3(1.0), vec3(1.05, 0.99, 1.03), uWarmth);

        // Gentle soft-edge warm candlelight rim lift when hovered or freshly clicked
        if (uClickGlow > 0.001) {
            float edge = 1.0 - smoothstep(0.18, 0.72, tex.a);
            lin += vec3(0.10, 0.085, 0.07) * uClickGlow * (0.35 + edge * 0.65);
        }

        // Tightened below 0.44 linear for safe margin under bloomPass.threshold (0.48 default)
        lin = min(lin, vec3(0.44));
        gl_FragColor = vec4(lin, alpha);
    }
`;

function createSoftShadowMaterial() {
    return new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uOpacity;
            varying vec2 vUv;
            void main() {
                float d = length(vUv - 0.5) * 2.0;
                if (d > 1.0) discard;
                float a = pow(1.0 - d, 2.15) * uOpacity;
                gl_FragColor = vec4(0.06, 0.03, 0.12, a);
            }
        `,
        uniforms: {
            uOpacity: { value: 0.46 }
        },
        transparent: true,
        depthWrite: false
    });
}

// --- Helper Drawing Primitives for Hand-Inked Picture-Book Style ---
function drawEllipse(ctx, cx, cy, rx, ry, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
}

function drawRoundedBean(ctx, cx, cy, rx, ry, rot = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.bezierCurveTo(-rx, -ry * 1.06, rx, -ry * 1.06, rx, 0);
    ctx.bezierCurveTo(rx, ry * 0.96, -rx, ry * 0.96, -rx, 0);
    ctx.closePath();
    ctx.restore();
}

function drawCatEarPath(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, 0);
    ctx.quadraticCurveTo(-w * 0.42, -h * 0.85, 0, -h);
    ctx.quadraticCurveTo(w * 0.42, -h * 0.85, w * 0.52, 0);
    ctx.closePath();
    ctx.restore();
}

function drawCorgiEarPath(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-w * 0.54, 6);
    ctx.bezierCurveTo(-w * 0.62, -h * 0.65, -w * 0.22, -h * 1.08, 0, -h * 1.05);
    ctx.bezierCurveTo(w * 0.22, -h * 1.08, w * 0.62, -h * 0.65, w * 0.54, 6);
    ctx.closePath();
    ctx.restore();
}

function drawFloppyEarPath(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-w * 0.35, -8);
    ctx.bezierCurveTo(w * 0.55, -12, w * 0.85, h * 0.50, w * 0.36, h * 0.92);
    ctx.quadraticCurveTo(w * 0.14, h * 1.12, -w * 0.08, h * 0.98);
    ctx.quadraticCurveTo(-w * 0.38, h * 1.04, -w * 0.50, h * 0.68);
    ctx.bezierCurveTo(-w * 0.68, h * 0.36, -w * 0.72, h * 0.14, -w * 0.35, -8);
    ctx.closePath();
    ctx.restore();
}

// Scalloped soft fur-tuft cluster used across STICKER / INK / FILL passes for fluffy silhouettes
function drawFluffPuffs(ctx, puffs, fillStyle, pass, strokeFn) {
    for (const [px, py, rx, ry, rot = 0] of puffs) {
        drawEllipse(ctx, px, py, rx, ry, rot);
        if (pass === 'FILL') {
            ctx.fillStyle = fillStyle;
            ctx.fill();
        } else {
            strokeFn();
        }
    }
}

// Pointed soft fur tuft (great for cheeks, crown ahoge, and chest ruff tips)
function drawFurTuft(ctx, x, y, w, h, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0);
    ctx.quadraticCurveTo(-w * 0.18, -h * 0.72, 0, -h);
    ctx.quadraticCurveTo(w * 0.22, -h * 0.68, w * 0.5, 0);
    ctx.quadraticCurveTo(0, w * 0.26, -w * 0.5, 0);
    ctx.closePath();
    ctx.restore();
}

// Tiny curved inner-ear fluff wisps overlapping the pink ear triangle
function drawInnerEarFluff(ctx, x, y, scale = 1, rot = 0, color = '#fffaf7') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    for (const [tx, ty, tw, th, tr] of [[-5, 2, 10, 14, -0.35], [1, 4, 11, 16, 0.05], [7, 2, 9, 13, 0.42]]) {
        drawFurTuft(ctx, tx, ty, tw, th, tr);
        ctx.fill();
    }
    ctx.restore();
}

// Subtle hand-painted gouache fur strokes inside the filled silhouette
function drawSoftFurArcs(ctx, arcs, color, lw = 3.2) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    for (const [x, y, r, a0, a1] of arcs) {
        ctx.beginPath();
        ctx.arc(x, y, r, a0, a1);
        ctx.stroke();
    }
    ctx.restore();
}

function drawPawPads(ctx, x, y, scale = 1.0, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ff8fb8';
    drawEllipse(ctx, 0, 3, 7.5, 5.8);
    ctx.fill();
    for (const [tx, ty] of [[-7.5, -5.5], [0, -8], [7.5, -5.5]]) {
        drawEllipse(ctx, tx, ty, 3.6, 4.2);
        ctx.fill();
    }
    ctx.restore();
}

function drawKawaiiEye(ctx, x, y, r, irisLowerHex, squint = false) {
    ctx.save();
    ctx.translate(x, y);
    if (squint) {
        // Happy laughing '> <' or '^ ^' curved storybook arc eye!
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 4, r * 0.92, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
        return;
    }

    // Rich dark berry-cocoa eye base
    drawEllipse(ctx, 0, 0, r * 0.94, r * 1.04);
    ctx.fillStyle = '#261220';
    ctx.fill();

    // Colored watercolor lower iris crescent
    ctx.save();
    ctx.clip();
    drawEllipse(ctx, 0, r * 0.58, r * 0.82, r * 0.62);
    ctx.fillStyle = irisLowerHex;
    ctx.fill();
    ctx.restore();

    // Big primary starlight catchlight + secondary sparkle dot
    drawEllipse(ctx, -r * 0.30, -r * 0.32, r * 0.36, r * 0.38, -0.2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    drawEllipse(ctx, r * 0.32, r * 0.24, r * 0.16, r * 0.16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
}

function drawRosyBlush(ctx, x, y, rx = 20, ry = 11) {
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, 'rgba(255, 112, 156, 0.62)');
    g.addColorStop(1, 'rgba(255, 112, 156, 0.0)');
    ctx.fillStyle = g;
    drawEllipse(ctx, 0, 0, rx, ry);
    ctx.fill();

    // Hand-drawn '//' storybook blush hatch strokes
    ctx.strokeStyle = 'rgba(236, 72, 130, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const dx of [-4.5, 3.5]) {
        ctx.beginPath();
        ctx.moveTo(dx - 2, 3.5);
        ctx.lineTo(dx + 2.5, -3.5);
        ctx.stroke();
    }
    ctx.restore();
}

function drawMiniSantaHat(ctx, x, y, rot = -0.22) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Ink outline
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 10;

    ctx.beginPath();
    ctx.moveTo(-30, 6);
    ctx.bezierCurveTo(-18, -42, 12, -52, 38, -22);
    ctx.quadraticCurveTo(16, -8, 26, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.fill();

    // Soft shading fold on Santa hat
    ctx.strokeStyle = 'rgba(136, 19, 55, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(4, -22, 18, -26);
    ctx.stroke();

    // Fluffy scalloped cloud brim
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 10;
    const brimPuffs = [[-24, 6, 13, 10], [-10, 5, 14, 11], [6, 5, 14, 11], [20, 6, 13, 10]];
    for (const [bx, by, rx, ry] of brimPuffs) { drawEllipse(ctx, bx, by, rx, ry); ctx.stroke(); }
    ctx.fillStyle = '#fff9f5';
    for (const [bx, by, rx, ry] of brimPuffs) { drawEllipse(ctx, bx, by, rx, ry); ctx.fill(); }

    // Fluffy tufted pom-pom
    const pomPuffs = [[40, -20, 12, 12], [33, -24, 8, 8], [46, -24, 8, 8], [41, -12, 8, 8]];
    for (const [px, py, rx, ry] of pomPuffs) { drawEllipse(ctx, px, py, rx, ry); ctx.stroke(); }
    ctx.fillStyle = '#fff9f5';
    for (const [px, py, rx, ry] of pomPuffs) { drawEllipse(ctx, px, py, rx, ry); ctx.fill(); }

    ctx.restore();
}

function drawMiniAntlers(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.strokeStyle = INK_COLOR;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Outer stroke
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(16, 4);
        ctx.quadraticCurveTo(28, -24, 22, -44);
        ctx.moveTo(23, -22);
        ctx.lineTo(37, -30);
        ctx.moveTo(20, -32);
        ctx.lineTo(9, -40);
        ctx.stroke();
        // Warm caramel antler fill
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 6.5;
        ctx.stroke();
        ctx.restore();
    }
    // Tiny festive green holly leaves flanking berries
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        drawEllipse(ctx, 13, 3, 9.5, 5.0, -0.45);
        ctx.stroke();
        ctx.fillStyle = '#15803d';
        ctx.fill();
        ctx.restore();
    }
    // Tiny red holly berries at center
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 4;
    for (const [bx, by] of [[-5, 2], [5, 2], [0, -3]]) {
        drawEllipse(ctx, bx, by, 5.5, 5.5);
        ctx.stroke();
        ctx.fill();
    }
    ctx.restore();
}

// ============================================================================
// Render a Single 512x512 Hand-Illustrated Character Frame!
//   breedIdx: 0 = White Ragdoll Cat, 1 = Ginger Tabby Cat, 2 = Corgi, 3 = Golden Puppy
//   frameIdx: 0..3 = Bounding Run, 4 = Wiggle Crouch, 5 = Star Pounce, 6 = Tumble, 7 = Belly-Up Laugh
// ============================================================================
function paintBreedFrame(ctx, breedIdx, frameIdx) {
    const breeds = [
        {
            isCat: true, breed: 'white_cat',
            coatTop: '#fffaf7', coatBot: '#eed9eb',
            earInner: '#ff9ec4', iris: '#7dd3fc',
            scarf: '#e11d48', scarfStripe: '#ffe4e6',
            hasWhiteBib: false, hasBell: false, hasSantaHat: true, hasAntlers: false
        },
        {
            isCat: true, breed: 'ginger_cat',
            coatTop: '#ffa44c', coatBot: '#ea580c',
            earInner: '#fda4af', iris: '#fcd34d',
            scarf: '#10b981', scarfStripe: '#a7f3d0',
            hasWhiteBib: true, hasBell: true, hasSantaHat: false, hasAntlers: false
        },
        {
            isCat: false, breed: 'corgi',
            coatTop: '#f8ad28', coatBot: '#d97706',
            earInner: '#fda4af', iris: '#fbbf24',
            scarf: '#0ea5e9', scarfStripe: '#e0f2fe',
            hasWhiteBib: true, hasBell: false, hasSantaHat: false, hasAntlers: false
        },
        {
            isCat: false, breed: 'golden',
            coatTop: '#fde68a', coatBot: '#eab308',
            earInner: '#d97706', iris: '#f59e0b',
            scarf: '#ec4899', scarfStripe: '#fbcfe8',
            hasWhiteBib: true, hasBell: true, hasSantaHat: false, hasAntlers: true
        }
    ];
    const b = breeds[breedIdx];
    const isCat = b.isCat;
    const isCorgi = b.breed === 'corgi';
    const isGolden = b.breed === 'golden';

    // Special Pose 7: Belly-Up Happy Wiggle (> ω <) on the snow!
    if (frameIdx === 7) {
        paintBellyUpFrame(ctx, b);
        return;
    }

    // Pose kinematics for Frames 0..6 (facing RIGHT +X inside cell)
    const poses = [
        // 0: Airborne Full Stretch
        { cx: 252, cy: 292, bodyRot: -0.11, sx: 1.06, sy: 0.95, headDx: 76, headDy: -58, headRot: -0.06,
          fl: [74, 34, -0.85], fr: [94, 18, -1.08], bl: [-86, 34, 0.92], br: [-66, 46, 0.72],
          tailRot: 0.25, earFlap: -0.32, scarfFly: 0.35, openMouth: true, squint: false },
        // 1: Front-Paw Landing Gather
        { cx: 256, cy: 306, bodyRot: 0.08, sx: 0.98, sy: 1.02, headDx: 72, headDy: -52, headRot: 0.05,
          fl: [56, 56, -0.22], fr: [74, 52, -0.38], bl: [-56, 48, 0.25], br: [-36, 54, -0.10],
          tailRot: 0.48, earFlap: 0.18, scarfFly: 0.10, openMouth: false, squint: false },
        // 2: Plump Mochi Bunny-Squash
        { cx: 256, cy: 320, bodyRot: 0.0, sx: 1.08, sy: 0.92, headDx: 68, headDy: -50, headRot: 0.02,
          fl: [38, 52, 0.28], fr: [58, 50, 0.10], bl: [-42, 50, -0.32], br: [-62, 52, -0.12],
          tailRot: 0.62, earFlap: 0.28, scarfFly: -0.05, openMouth: false, squint: true },
        // 3: Upward Spring Launch
        { cx: 254, cy: 286, bodyRot: -0.20, sx: 1.02, sy: 1.00, headDx: 74, headDy: -66, headRot: -0.12,
          fl: [78, 16, -0.95], fr: [92, -2, -1.18], bl: [-74, 54, 0.68], br: [-54, 58, 0.48],
          tailRot: 0.12, earFlap: -0.25, scarfFly: 0.28, openMouth: true, squint: false },
        // 4: Butt-Wiggle Crouch (rump high, chest low!)
        { cx: 258, cy: 314, bodyRot: 0.24, sx: 1.05, sy: 0.94, headDx: 76, headDy: -30, headRot: -0.18,
          fl: [72, 46, -0.55], fr: [90, 42, -0.68], bl: [-66, 36, 0.15], br: [-48, 42, 0.05],
          tailRot: 0.85, earFlap: 0.08, scarfFly: -0.12, openMouth: false, squint: false },
        // 5: Joyful Star-Jump / Yarn-Ball Swat (\ ^o^ /)
        { cx: 254, cy: 266, bodyRot: -0.32, sx: 0.98, sy: 1.04, headDx: 68, headDy: -74, headRot: -0.16,
          fl: [86, -24, -1.45], fr: [98, 4, -1.15], bl: [-68, 56, 0.62], br: [-44, 62, 0.42],
          tailRot: -0.05, earFlap: -0.38, scarfFly: 0.42, openMouth: true, squint: true },
        // 6: Playful Tumble Roll
        { cx: 256, cy: 288, bodyRot: 0.78, sx: 1.02, sy: 1.02, headDx: 58, headDy: -52, headRot: 0.25,
          fl: [68, 12, -1.10], fr: [46, 48, -0.45], bl: [-66, 22, 0.85], br: [-48, 52, 0.35],
          tailRot: 0.55, earFlap: -0.45, scarfFly: 0.50, openMouth: true, squint: true }
    ];

    const p = poses[frameIdx];
    const torsoRx = isCorgi ? 92 : (isGolden ? 84 : 76);
    const torsoRy = isCorgi ? 56 : (isGolden ? 58 : 54);
    const legLen = isCorgi ? 26 : 36;
    const legW = isCorgi ? 17 : 16;
    const headRx = isCat ? 68 : 70;
    const headRy = isCat ? 60 : 62;

    ctx.save();
    ctx.translate(p.cx, p.cy);
    ctx.rotate(p.bodyRot);
    ctx.scale(p.sx, p.sy);

    // Helper to stroke or fill unified silhouette shapes cleanly
    const traceSilhouette = (pass) => {
        const strokeShape = () => {
            if (pass === 'STICKER') {
                ctx.strokeStyle = STICKER_RIM;
                ctx.lineWidth = 17;
                ctx.lineJoin = 'round';
                ctx.lineCap = 'round';
                ctx.stroke();
            } else if (pass === 'INK') {
                ctx.strokeStyle = INK_COLOR;
                ctx.lineWidth = 9.5;
                ctx.lineJoin = 'round';
                ctx.lineCap = 'round';
                ctx.stroke();
            }
        };

        // 1. Fluffy Plumed Tail
        ctx.save();
        ctx.translate(-torsoRx * 0.80, -torsoRy * 0.16);
        ctx.rotate(p.tailRot);
        if (isCat) {
            // Layered soft cloud puffs along the graceful S-curve for a genuinely plush tail
            const catTailPuffs = b.breed === 'white_cat'
                ? [[-10, -8, 17, 15, -0.3], [-24, -24, 19, 16, -0.7], [-34, -44, 20, 17, -1.1],
                   [-42, -66, 21, 18, -0.8], [-54, -84, 21, 17, -0.4], [-68, -90, 16, 14, 0.2]]
                : [[-10, -7, 15, 13, -0.3], [-23, -22, 16, 14, -0.7], [-32, -42, 17, 14, -1.1],
                   [-40, -64, 18, 15, -0.8], [-52, -82, 18, 14, -0.4], [-65, -88, 14, 12, 0.2]];
            drawFluffPuffs(ctx, catTailPuffs, b.coatTop, pass, strokeShape);
            if (pass === 'FILL') {
                if (b.breed === 'white_cat') {
                    // Subtle Ragdoll lilac-cream seal point at fluffy tail tip
                    drawEllipse(ctx, -56, -84, 19, 15, -0.3);
                    ctx.fillStyle = '#e7d5e8';
                    ctx.fill();
                    drawEllipse(ctx, -67, -89, 14, 12, 0.2);
                    ctx.fill();
                } else if (b.breed === 'ginger_cat') {
                    ctx.strokeStyle = '#c2410c';
                    ctx.lineWidth = 6.5;
                    ctx.lineCap = 'round';
                    for (const [tx, ty] of [[-24, -24], [-35, -48], [-48, -74]]) {
                        ctx.beginPath();
                        ctx.moveTo(tx - 8, ty - 5);
                        ctx.lineTo(tx + 9, ty + 5);
                        ctx.stroke();
                    }
                    // Cream tail tip
                    drawEllipse(ctx, -64, -88, 12, 10, 0.2);
                    ctx.fillStyle = '#fff5eb';
                    ctx.fill();
                }
            }
        } else if (isCorgi) {
            // Double-puff fluffy heart-nub tail
            const corgiNub = [[-12, -8, 20, 16, -0.35], [-24, -16, 14, 13, -0.2], [-12, -20, 14, 12, 0.25]];
            drawFluffPuffs(ctx, corgiNub, '#fffaf3', pass, strokeShape);
        } else {
            // Feathered wavy Golden Retriever plumed tail
            const goldenTail = [
                [-14, -10, 20, 14, 0.55],
                [-32, -22, 26, 16, 0.52],
                [-52, -32, 24, 15, 0.35],
                [-36, -10, 18, 11, 0.85],
                [-54, -20, 16, 10, 0.72]
            ];
            drawFluffPuffs(ctx, goldenTail, b.coatTop, pass, strokeShape);
            if (pass === 'FILL') {
                drawEllipse(ctx, -50, -30, 16, 10, 0.35);
                ctx.fillStyle = '#fef3c7';
                ctx.fill();
            }
        }
        ctx.restore();

        // 2. Far-side legs (BL, FL)
        for (const [lx, ly, lrot] of [p.bl, p.fl]) {
            drawRoundedBean(ctx, lx, ly, legW, legLen, lrot);
            if (pass === 'FILL') {
                ctx.fillStyle = b.hasWhiteBib ? '#fff8f2' : b.coatBot;
                ctx.fill();
            } else strokeShape();
        }

        // 3. Plump Mochi Torso + Fluffy Rump & Chest Ruff Silhouette
        drawRoundedBean(ctx, 0, 0, torsoRx, torsoRy, 0);
        if (pass === 'FILL') {
            const tg = ctx.createLinearGradient(0, -torsoRy, 0, torsoRy);
            tg.addColorStop(0, b.coatTop);
            tg.addColorStop(1, b.coatBot);
            ctx.fillStyle = tg;
            ctx.fill();

            // Soft moonlight/tree-glow rim highlight along back ridge
            ctx.save();
            ctx.clip();
            drawEllipse(ctx, -4, -torsoRy * 0.78, torsoRx * 0.72, torsoRy * 0.34, -0.05);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.fill();
            ctx.restore();

            // Ginger tabby back stripes
            if (b.breed === 'ginger_cat') {
                ctx.save();
                ctx.clip();
                ctx.fillStyle = '#c2410c';
                for (const sx of [-30, -4, 22]) {
                    drawEllipse(ctx, sx, -torsoRy + 6, 9, 26, 0.12);
                    ctx.fill();
                }
                ctx.restore();
            }

            // Fluffy white belly & Corgi heart-loaf rump!
            if (b.hasWhiteBib) {
                ctx.save();
                ctx.clip();
                drawEllipse(ctx, 26, torsoRy * 0.52, torsoRx * 0.65, torsoRy * 0.58);
                ctx.fillStyle = '#fffaf4';
                ctx.fill();
                if (isCorgi) {
                    drawEllipse(ctx, -torsoRx * 0.72, 4, 42, 48);
                    ctx.fillStyle = '#fffaf4';
                    ctx.fill();
                }
                ctx.restore();
            }

            // Delicate watercolor fur texture arcs for touchable softness
            const furTint = b.breed === 'white_cat'
                ? 'rgba(216, 180, 212, 0.38)'
                : (isGolden ? 'rgba(180, 118, 12, 0.24)' : 'rgba(154, 52, 18, 0.22)');
            drawSoftFurArcs(ctx, [
                [-26, 10, 14, 0.3, 1.35],
                [6, 18, 13, 0.4, 1.4],
                [-46, -12, 12, 2.1, 3.05]
            ], furTint, 3.0);
        } else strokeShape();

        // Fluffy scalloped rump/haunch puffs (breaks smooth egg contour!)
        if (isCorgi) {
            drawFluffPuffs(ctx, [
                [-torsoRx + 4, -8, 16, 18, -0.2],
                [-torsoRx + 2, 16, 18, 16, 0.2],
                [-torsoRx + 16, 28, 15, 12, 0.4]
            ], '#fffaf4', pass, strokeShape);
        } else if (b.breed === 'white_cat' || isGolden) {
            drawFluffPuffs(ctx, [
                [-torsoRx + 6, 4, 15, 16, -0.15],
                [-torsoRx + 14, 24, 14, 13, 0.3]
            ], b.coatTop, pass, strokeShape);
        }

        // Plush chest ruff, scalloped under-belly & shoulder fluff puffs
        const ruffColor = (b.hasWhiteBib || b.breed === 'white_cat') ? '#fffaf6' : b.coatTop;
        const ruffScale = (b.breed === 'white_cat' || isGolden) ? 1.24 : 1.0;
        drawFluffPuffs(ctx, [
            [torsoRx * 0.72, -6, 19 * ruffScale, 17 * ruffScale, 0.25],
            [torsoRx * 0.80, 14, 22 * ruffScale, 18 * ruffScale, 0.15],
            [torsoRx * 0.62, 30, 19 * ruffScale, 16 * ruffScale, -0.1]
        ], ruffColor, pass, strokeShape);

        // Soft scalloped under-belly & shoulder tufts so silhouette reads noticeably fluffy at distance
        const bellyFluffCol = b.hasWhiteBib ? '#fffaf4' : b.coatBot;
        drawFluffPuffs(ctx, [
            [-torsoRx * 0.34, torsoRy - 4, 20, 12, 0.08],
            [torsoRx * 0.02, torsoRy - 2, 22, 13, 0.0],
            [torsoRx * 0.34, torsoRy - 5, 19, 12, -0.1]
        ], bellyFluffCol, pass, strokeShape);
        drawFluffPuffs(ctx, [
            [-torsoRx * 0.26, -torsoRy + 6, 18, 11, -0.18],
            [torsoRx * 0.14, -torsoRy + 5, 17, 11, 0.12]
        ], b.coatTop, pass, strokeShape);

        // 4. Near-side legs (BR, FR) + fluffy mitten-cuff tufts for plush breeds
        for (let li = 0; li < 2; li++) {
            const [lx, ly, lrot] = li === 0 ? p.br : p.fr;
            drawRoundedBean(ctx, lx, ly, legW, legLen, lrot);
            if (pass === 'FILL') {
                ctx.fillStyle = b.hasWhiteBib ? '#fffaf4' : b.coatTop;
                ctx.fill();
                // Show cute pink paw pads when hind paw kicks back or front paw leaps high!
                if ((li === 0 && lrot > 0.55) || (li === 1 && lrot < -1.10)) {
                    drawPawPads(ctx, lx + Math.sin(-lrot) * (legLen * 0.55), ly + Math.cos(lrot) * (legLen * 0.55), 0.72, lrot);
                }
            } else strokeShape();
            if (b.breed === 'white_cat' || isGolden) {
                const cuffCol = b.breed === 'white_cat' ? '#fffaf7' : '#fef3c7';
                drawEllipse(ctx, lx, ly - legLen * 0.22, legW * 0.96, 8.5, lrot);
                if (pass === 'FILL') {
                    ctx.fillStyle = cuffCol;
                    ctx.fill();
                } else strokeShape();
            }
        }

        // 5. Head + Ears
        ctx.save();
        ctx.translate(p.headDx, p.headDy);
        ctx.rotate(p.headRot - p.bodyRot * 0.55);

        // Back ear (left/far side)
        if (isCat) {
            drawCatEarPath(ctx, -36, -headRy * 0.66, 46, 56, -0.34);
            if (pass === 'FILL') {
                ctx.fillStyle = b.coatTop;
                ctx.fill();
                if (b.breed === 'white_cat') {
                    ctx.save();
                    ctx.clip();
                    drawEllipse(ctx, -46, -headRy * 1.48, 22, 18);
                    ctx.fillStyle = '#e7d5e8';
                    ctx.fill();
                    ctx.restore();
                }
                drawCatEarPath(ctx, -34, -headRy * 0.62, 24, 34, -0.34);
                ctx.fillStyle = b.earInner;
                ctx.fill();
                drawInnerEarFluff(ctx, -33, -headRy * 0.60, 0.85, -0.34, '#fffaf7');
            } else strokeShape();
        } else if (isCorgi) {
            drawCorgiEarPath(ctx, -38, -headRy * 0.68, 48, 66, -0.32);
            if (pass === 'FILL') {
                ctx.fillStyle = b.coatTop;
                ctx.fill();
                drawCorgiEarPath(ctx, -36, -headRy * 0.62, 26, 42, -0.32);
                ctx.fillStyle = b.earInner;
                ctx.fill();
                drawInnerEarFluff(ctx, -35, -headRy * 0.60, 0.9, -0.32, '#fffaf5');
            } else strokeShape();
        } else if (isGolden) {
            // Peeking back floppy ear for a clear, adorable 3/4 silhouette
            drawFloppyEarPath(ctx, 48, -16, 30, 56, -0.38 - p.earFlap * 0.65);
            if (pass === 'FILL') {
                ctx.fillStyle = '#d99018';
                ctx.fill();
            } else strokeShape();
        }

        // Chubby Kawaii Head + Cheek Pouches + Fluffy Silhouette Tufts
        drawEllipse(ctx, 0, 0, headRx, headRy);
        if (pass === 'FILL') {
            const hg = ctx.createLinearGradient(0, -headRy, 0, headRy);
            hg.addColorStop(0, b.coatTop);
            hg.addColorStop(1, b.breed === 'white_cat' ? '#f8ebf6' : b.coatTop);
            ctx.fillStyle = hg;
            ctx.fill();

            // Soft crown rim light
            ctx.save();
            ctx.clip();
            drawEllipse(ctx, -4, -headRy * 0.76, headRx * 0.66, headRy * 0.30, -0.06);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
            ctx.fill();
            ctx.restore();
        } else strokeShape();

        // Cute fluffy crown tuft (ahoge) & twin cheek fur tufts on both sides
        const cheekTuftCol = (b.hasWhiteBib && !isGolden) ? '#fffaf5' : b.coatTop;
        for (const [tx, ty, tw, th, tr, col] of [
            [-5, -headRy + 4, 21, 24, -0.20, b.coatTop],
            [7, -headRy + 5, 16, 18, 0.24, b.coatTop],
            [-headRx + 4, 6, 25, 23, -1.62, b.coatTop],
            [-headRx + 8, 22, 21, 20, -1.94, cheekTuftCol],
            [headRx - 4, 13, 21, 20, 1.48, cheekTuftCol],
            [headRx - 8, 27, 18, 17, 1.84, cheekTuftCol]
        ]) {
            drawFurTuft(ctx, tx, ty, tw, th, tr);
            if (pass === 'FILL') {
                ctx.fillStyle = col;
                ctx.fill();
            } else strokeShape();
        }

        // Extra chubby lower right cheek puff
        drawEllipse(ctx, 26, 18, 38, 30, 0.1);
        if (pass === 'FILL') {
            ctx.fillStyle = (b.hasWhiteBib && !isGolden) ? '#fffaf5' : b.coatTop;
            ctx.fill();
        } else strokeShape();

        // Front / Floppy Ear
        if (isCat) {
            drawCatEarPath(ctx, 24, -headRy * 0.70, 46, 56, 0.24);
            if (pass === 'FILL') {
                ctx.fillStyle = b.coatTop;
                ctx.fill();
                if (b.breed === 'white_cat') {
                    ctx.save();
                    ctx.clip();
                    drawEllipse(ctx, 34, -headRy * 1.50, 22, 18);
                    ctx.fillStyle = '#e7d5e8';
                    ctx.fill();
                    ctx.restore();
                }
                drawCatEarPath(ctx, 24, -headRy * 0.65, 24, 34, 0.24);
                ctx.fillStyle = b.earInner;
                ctx.fill();
                drawInnerEarFluff(ctx, 24, -headRy * 0.63, 0.85, 0.24, '#fffaf7');
            } else strokeShape();
        } else if (isCorgi) {
            drawCorgiEarPath(ctx, 24, -headRy * 0.72, 48, 66, 0.24);
            if (pass === 'FILL') {
                ctx.fillStyle = b.coatTop;
                ctx.fill();
                drawCorgiEarPath(ctx, 24, -headRy * 0.65, 26, 42, 0.24);
                ctx.fillStyle = b.earInner;
                ctx.fill();
                drawInnerEarFluff(ctx, 24, -headRy * 0.63, 0.9, 0.24, '#fffaf5');
            } else strokeShape();
        } else if (isGolden) {
            // Bouncy floppy Golden Retriever ear!
            drawFloppyEarPath(ctx, -28, -12, 38, 66, 0.25 + p.earFlap);
            if (pass === 'FILL') {
                ctx.fillStyle = '#eab308';
                ctx.fill();
            } else {
                ctx.strokeStyle = pass === 'STICKER' ? STICKER_RIM : INK_COLOR;
                ctx.lineWidth = pass === 'STICKER' ? 20 : 10.5;
                ctx.stroke();
            }
        }

        ctx.restore();
    };

    // Execute Two-Pass Seamless Silhouette -> Fill!
    traceSilhouette('STICKER');
    traceSilhouette('INK');
    traceSilhouette('FILL');

    // Subtle hand-inked internal limb/ear definition creases
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    for (const [lx, ly, lrot] of [p.br, p.fr]) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(lrot);
        ctx.beginPath();
        ctx.arc(0, 6, legW * 0.92, -0.3, Math.PI + 0.3);
        ctx.stroke();
        ctx.restore();
    }

    // Cozy Knitted Holiday Scarf + Fluttering Tail + Golden Jingle Bell
    ctx.save();
    ctx.translate(p.headDx * 0.74, p.headDy * 0.42);
    ctx.rotate(-0.22);

    // Fluttering scarf tail behind neck + cute fringed tassels
    ctx.save();
    ctx.translate(-26, -6);
    ctx.rotate(p.scarfFly);
    drawRoundedBean(ctx, -26, 2, 28, 11, -0.12);
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = b.scarf;
    ctx.fill();
    // Stripe on tail + fringe tassels
    ctx.strokeStyle = b.scarfStripe;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, -4);
    ctx.lineTo(-42, 10);
    ctx.stroke();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 5;
    for (const fy of [-4, 3, 10]) {
        ctx.beginPath();
        ctx.moveTo(-53, fy);
        ctx.lineTo(-61, fy + 1);
        ctx.stroke();
    }
    ctx.strokeStyle = b.scarfStripe;
    ctx.lineWidth = 2.6;
    for (const fy of [-4, 3, 10]) {
        ctx.beginPath();
        ctx.moveTo(-53, fy);
        ctx.lineTo(-60, fy + 1);
        ctx.stroke();
    }
    ctx.restore();

    // Main neck wrap
    drawRoundedBean(ctx, 4, 6, 42, 14, 0.28);
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 9.5;
    ctx.stroke();
    ctx.fillStyle = b.scarf;
    ctx.fill();

    // Knitted stripe highlights
    ctx.strokeStyle = b.scarfStripe;
    ctx.lineWidth = 4;
    for (const sx of [-14, 4, 22]) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx - 3, 12);
        ctx.stroke();
    }

    if (b.hasBell) {
        drawEllipse(ctx, 26, 18, 10.5, 10.5);
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        // Bell slit + sparkle highlight
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(21, 21);
        ctx.lineTo(31, 21);
        ctx.stroke();
        drawEllipse(ctx, 23, 15, 3.2, 3.2);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
    }
    ctx.restore();

    // --- Detailed Kawaii Face, Markings & Holiday Headwear ---
    ctx.save();
    ctx.translate(p.headDx, p.headDy);
    ctx.rotate(p.headRot - p.bodyRot * 0.55);

    // Breed face markings (Corgi white blaze + bean brows / Ginger Tabby forehead 'M')
    if (isCorgi) {
        ctx.save();
        drawEllipse(ctx, 22, 10, 34, 38, -0.12);
        ctx.fillStyle = '#fffaf5';
        ctx.fill();
        // Cute white bean eyebrows!
        drawEllipse(ctx, -2, -24, 8.5, 5.2, -0.15);
        ctx.fill();
        drawEllipse(ctx, 38, -24, 7.5, 4.8, 0.15);
        ctx.fill();
        ctx.restore();
    } else if (b.breed === 'ginger_cat') {
        // Hand-brushed tabby 'M' stripes on forehead
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 5.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, -32);
        ctx.lineTo(4, -44);
        ctx.lineTo(14, -34);
        ctx.lineTo(24, -44);
        ctx.lineTo(30, -32);
        ctx.stroke();
    } else if (isGolden) {
        // Re-draw floppy ear crisp ink outline on top of cheek so it layers like a real illustration
        drawFloppyEarPath(ctx, -28, -12, 38, 66, 0.25 + p.earFlap);
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 8.5;
        ctx.stroke();
        ctx.fillStyle = '#e59819';
        ctx.fill();
    }

    // Rosy Watercolor Blush Cheeks
    drawRosyBlush(ctx, -6, 14, 19, 11);
    drawRosyBlush(ctx, 48, 12, 16, 10);

    // Big Sparkling Kawaii Eyes (3/4 profile facing right)
    drawKawaiiEye(ctx, 4, -4, 14.5, b.iris, p.squint);
    drawKawaiiEye(ctx, 44, -5, 12.8, b.iris, p.squint);

    // Cute Nose + 'ω' Kitty Mouth or Puppy Tongue Blep!
    const noseX = 28;
    const noseY = 8;
    if (isCat) {
        drawEllipse(ctx, noseX, noseY, 5.8, 4.2);
        ctx.fillStyle = '#fb7185';
        ctx.fill();

        if (p.openMouth) {
            ctx.beginPath();
            ctx.arc(noseX - 1, noseY + 8, 10, 0.08, Math.PI - 0.08);
            ctx.fillStyle = '#fb7185';
            ctx.fill();
            ctx.strokeStyle = INK_COLOR;
            ctx.lineWidth = 4.5;
            ctx.stroke();
        }
        // Classic 'ω' cat mouth
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(noseX - 7, noseY + 6, 7, 0.15, Math.PI * 0.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(noseX + 7, noseY + 6, 7, 0.08, Math.PI * 0.85);
        ctx.stroke();

        // Delicate curved cat whiskers!
        ctx.lineWidth = 3.6;
        for (const [wy, ang] of [[8, -0.12], [16, 0.08]]) {
            ctx.beginPath();
            ctx.moveTo(-22, wy);
            ctx.lineTo(-46, wy + ang * 35);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(56, wy - 2);
            ctx.lineTo(76, wy - 2 + ang * 30);
            ctx.stroke();
        }
    } else {
        // Puppy button nose + happy pink tongue blep!
        drawEllipse(ctx, noseX + 3, noseY - 1, 8.2, 6.0);
        ctx.fillStyle = INK_COLOR;
        ctx.fill();
        drawEllipse(ctx, noseX + 1, noseY - 3, 2.8, 1.8);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Happy tongue blep
        drawRoundedBean(ctx, noseX + 2, noseY + 14, 7.5, p.openMouth ? 11.5 : 8.5, 0.08);
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.fill();

        // Puppy smile arcs
        ctx.beginPath();
        ctx.arc(noseX - 6, noseY + 5, 8, 0.2, Math.PI * 0.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(noseX + 9, noseY + 5, 7.5, 0.08, Math.PI * 0.82);
        ctx.stroke();
    }

    // Festive Headwear (Santa Hat on White Kitten, Mini Reindeer Antlers on Golden Puppy)
    if (b.hasSantaHat) {
        drawMiniSantaHat(ctx, -6, -headRy * 0.82, -0.22);
    }
    if (b.hasAntlers) {
        drawMiniAntlers(ctx, 8, -headRy * 0.86);
    }

    ctx.restore();
    ctx.restore();
}

// Special Frame 7: Rolled onto its fluffy back on the snow kicking 4 pink-bean paws (> ω <)!
function paintBellyUpFrame(ctx, b) {
    const isCorgi = b.breed === 'corgi';
    const isGolden = b.breed === 'golden';
    ctx.save();
    ctx.translate(256, 314);

    const drawPass = (pass) => {
        const stroke = () => {
            ctx.strokeStyle = pass === 'STICKER' ? STICKER_RIM : INK_COLOR;
            ctx.lineWidth = pass === 'STICKER' ? 20 : 11;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.stroke();
        };

        // Fluffy wagging tail curling out to the left
        if (b.isCat) {
            drawFluffPuffs(ctx, [
                [-92, 16, 17, 15, 0.3],
                [-108, 2, 18, 15, 0.7],
                [-114, -18, 17, 14, 1.1]
            ], b.coatTop, pass, stroke);
        } else if (isCorgi) {
            drawFluffPuffs(ctx, [[-94, 10, 17, 15, -0.2], [-104, 2, 12, 11, 0.2]], '#fffaf4', pass, stroke);
        } else {
            drawFluffPuffs(ctx, [[-96, 14, 22, 14, 0.4], [-114, 2, 20, 13, 0.7]], b.coatTop, pass, stroke);
        }

        // Plump upside-down bean body on the snow
        drawRoundedBean(ctx, 0, 14, 92, 56, -0.06);
        if (pass === 'FILL') {
            const bg = ctx.createLinearGradient(0, -40, 0, 68);
            bg.addColorStop(0, b.coatTop);
            bg.addColorStop(1, b.coatBot);
            ctx.fillStyle = bg;
            ctx.fill();
            // Soft creamy scalloped exposed tummy!
            drawEllipse(ctx, 4, 2, 66, 36, -0.06);
            ctx.fillStyle = '#fffaf5';
            ctx.fill();
            drawFluffPuffs(ctx, [[-26, -12, 18, 12, -0.2], [4, -16, 20, 13, 0], [32, -10, 18, 12, 0.2]], '#fffaf5', 'FILL', stroke);
        } else stroke();

        // Upside-down head tilted cheerfully toward camera on right side
        drawEllipse(ctx, 56, -24, 62, 54, 0.18);
        if (pass === 'FILL') {
            ctx.fillStyle = b.coatTop;
            ctx.fill();
        } else stroke();

        // Fluffy cheek & rump tufts
        for (const [tx, ty, tw, th, tr] of [
            [114, -10, 18, 16, 1.55],
            [108, 4, 16, 14, 1.85],
            [-84, 34, 18, 15, -2.2]
        ]) {
            drawFurTuft(ctx, tx, ty, tw, th, tr);
            if (pass === 'FILL') {
                ctx.fillStyle = b.coatTop;
                ctx.fill();
            } else stroke();
        }

        // Breed-accurate ears flopped onto snow
        if (b.isCat) {
            for (const [ex, ey, rot] of [[24, -64, -0.45], [88, -56, 0.52]]) {
                drawCatEarPath(ctx, ex, ey, 38, 46, rot);
                if (pass === 'FILL') {
                    ctx.fillStyle = b.breed === 'white_cat' ? '#f3e7f4' : b.coatTop;
                    ctx.fill();
                    drawCatEarPath(ctx, ex, ey, 20, 26, rot);
                    ctx.fillStyle = b.earInner;
                    ctx.fill();
                } else stroke();
            }
        } else if (isCorgi) {
            for (const [ex, ey, rot] of [[22, -64, -0.48], [90, -54, 0.56]]) {
                drawCorgiEarPath(ctx, ex, ey, 42, 56, rot);
                if (pass === 'FILL') {
                    ctx.fillStyle = b.coatTop;
                    ctx.fill();
                    drawCorgiEarPath(ctx, ex, ey, 22, 34, rot);
                    ctx.fillStyle = b.earInner;
                    ctx.fill();
                } else stroke();
            }
        } else {
            for (const [ex, ey, rot] of [[12, -52, 0.85], [100, -40, -0.75]]) {
                drawFloppyEarPath(ctx, ex, ey, 30, 54, rot);
                if (pass === 'FILL') {
                    ctx.fillStyle = '#e59819';
                    ctx.fill();
                } else stroke();
            }
        }

        // All 4 stubby paws kicking up in the air showing pink toe-beans!
        for (const [px, py, rot] of [[-58, -36, -0.42], [-22, -46, -0.15], [14, -44, 0.22], [-76, 4, -0.85]]) {
            drawRoundedBean(ctx, px, py, 17, 28, rot);
            if (pass === 'FILL') {
                ctx.fillStyle = '#fffaf5';
                ctx.fill();
                drawPawPads(ctx, px, py - 8, 0.82, rot);
            } else stroke();
        }
    };

    drawPass('STICKER');
    drawPass('INK');
    drawPass('FILL');

    // Cozy holiday scarf peek around neck
    ctx.save();
    ctx.translate(36, 12);
    ctx.rotate(0.55);
    drawRoundedBean(ctx, 0, 0, 34, 11, 0);
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.fillStyle = b.scarf;
    ctx.fill();
    ctx.restore();

    // Laughing '> ω <' face on head (56, -24) with breed markings
    ctx.save();
    ctx.translate(56, -24);
    ctx.rotate(0.14);
    if (isCorgi) {
        drawEllipse(ctx, 0, 10, 28, 30);
        ctx.fillStyle = '#fffaf5';
        ctx.fill();
        drawEllipse(ctx, -18, -22, 7.5, 4.5, -0.15);
        ctx.fill();
        drawEllipse(ctx, 18, -20, 7.5, 4.5, 0.15);
        ctx.fill();
    } else if (b.breed === 'ginger_cat') {
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-12, -26);
        ctx.lineTo(-5, -36);
        ctx.lineTo(2, -28);
        ctx.lineTo(10, -36);
        ctx.lineTo(16, -26);
        ctx.stroke();
    }

    drawRosyBlush(ctx, -26, 8, 15, 9);
    drawRosyBlush(ctx, 28, 10, 15, 9);
    drawKawaiiEye(ctx, -16, -6, 12, b.iris, true);
    drawKawaiiEye(ctx, 20, -4, 12, b.iris, true);

    // Laughing open mouth
    ctx.beginPath();
    ctx.arc(2, 8, 11, 0, Math.PI);
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
}

function shouldUseCompactAtlas() {
    if (typeof window !== 'undefined') {
        if (window.innerWidth < 800) return true;
        if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    }
    if (typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent)) {
        return true;
    }
    if (typeof document !== 'undefined') {
        try {
            const probe = document.createElement('canvas');
            const gl = probe.getContext('webgl2') || probe.getContext('webgl');
            if (gl) {
                const maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
                const loseCtx = gl.getExtension('WEBGL_lose_context');
                if (loseCtx) loseCtx.loseContext();
                if (maxTexSize && maxTexSize < 8192) return true;
            }
        } catch (_) {
            // Fall through to full-resolution atlas on probe failure
        }
    }
    return false;
}

function buildStorybookAtlasTexture() {
    // Downscale to 2048x1024 on mobile/coarse-pointer or <8192 max-texture GPUs (8 MB vs 32 MB RGBA)
    const scale = shouldUseCompactAtlas() ? 0.5 : 1.0;
    const c = document.createElement('canvas');
    c.width = ATLAS_COLS * CELL_SIZE * scale;  // 4096 (desktop) / 2048 (mobile)
    c.height = ATLAS_ROWS * CELL_SIZE * scale; // 2048 (desktop) / 1024 (mobile)
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    if (scale !== 1.0) ctx.scale(scale, scale);

    for (let row = 0; row < ATLAS_ROWS; row++) {
        for (let col = 0; col < ATLAS_COLS; col++) {
            ctx.save();
            // Canvas Y=0 is top; UV v=0 is bottom -> row 0 occupies bottom strip or map row cleanly!
            const px = col * CELL_SIZE;
            const py = (ATLAS_ROWS - 1 - row) * CELL_SIZE;
            ctx.beginPath();
            ctx.rect(px, py, CELL_SIZE, CELL_SIZE);
            ctx.clip();
            ctx.translate(px, py);
            paintBreedFrame(ctx, row, col);
            ctx.restore();
        }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

// Hand-illustrated Red-and-Gold Christmas Yarn Ball Texture!
function createStorybookYarnBallTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Sticker rim + Ink outline
    drawEllipse(ctx, 128, 128, 86, 86);
    ctx.strokeStyle = STICKER_RIM;
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 13;
    ctx.stroke();

    const g = ctx.createRadialGradient(104, 100, 12, 128, 128, 86);
    g.addColorStop(0, '#fda4af');
    g.addColorStop(0.55, '#f43f5e');
    g.addColorStop(1, '#be123c');
    ctx.fillStyle = g;
    ctx.fill();

    // Hand-inked crisscross yarn strands + gold holiday thread!
    ctx.save();
    ctx.clip();
    const arcs = [
        [90, 128, 75, -0.8, 0.9, '#881337', 6],
        [165, 120, 78, 2.1, 4.0, '#881337', 6],
        [128, 168, 72, 3.5, 5.8, '#fbbf24', 7],
        [128, 86, 70, 0.4, 2.7, '#fde68a', 5.5]
    ];
    for (const [ax, ay, ar, a0, a1, col, lw] of arcs) {
        ctx.beginPath();
        ctx.arc(ax, ay, ar, a0, a1);
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    return tex;
}

// Hand-drawn 2x2 Comic FX Sprite Sheet: [0: Fluffy Poof Cloud, 1: Heart ♥, 2: Star ★, 3: Music Note ♪]
function createComicFxAtlas() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    const drawCell = (col, row, fn) => {
        ctx.save();
        ctx.translate(col * 128 + 64, row * 128 + 64);
        fn();
        ctx.restore();
    };

    // (0, 0) Top-left -> Fluffy Comic Snow/Tussle Poof Cloud
    drawCell(0, 0, () => {
        const puffs = [[0, 4, 24], [-20, 8, 18], [20, 8, 18], [-10, -12, 19], [12, -10, 18]];
        ctx.fillStyle = INK_COLOR;
        for (const [x, y, r] of puffs) { drawEllipse(ctx, x, y, r + 5, r + 5); ctx.fill(); }
        ctx.fillStyle = '#fff5f8';
        for (const [x, y, r] of puffs) { drawEllipse(ctx, x, y, r, r); ctx.fill(); }
    });

    // (1, 0) Top-right -> Hand-Inked Pink Heart ♥
    drawCell(1, 0, () => {
        ctx.font = 'bold 74px "Segoe UI Symbol", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 11;
        ctx.strokeText('♥', 0, 4);
        ctx.fillStyle = '#ff6fa8';
        ctx.fillText('♥', 0, 4);
    });

    // (0, 1) Bottom-left -> Storybook Golden Star ★
    drawCell(0, 1, () => {
        ctx.font = 'bold 72px "Segoe UI Symbol", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 11;
        ctx.strokeText('★', 0, 4);
        ctx.fillStyle = '#fcd34d';
        ctx.fillText('★', 0, 4);
    });

    // (1, 1) Bottom-right -> Musical Note ♪
    drawCell(1, 1, () => {
        ctx.font = 'bold 72px "Segoe UI Symbol", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 10;
        ctx.strokeText('♪', 0, 4);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText('♪', 0, 4);
    });

    return new THREE.CanvasTexture(c);
}

function createPawPrintTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = 'rgba(255, 198, 224, 0.72)';
    drawEllipse(ctx, 64, 78, 18, 13);
    ctx.fill();

    const toes = [
        { x: 40, y: 55, rx: 7.2, ry: 9.2, rot: -0.35 },
        { x: 55, y: 45, rx: 7.5, ry: 9.8, rot: -0.12 },
        { x: 73, y: 45, rx: 7.5, ry: 9.8, rot:  0.12 },
        { x: 88, y: 55, rx: 7.2, ry: 9.2, rot:  0.35 }
    ];
    for (const t of toes) {
        drawEllipse(ctx, t.x, t.y, t.rx, t.ry, t.rot);
        ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export class FrolickingPetsPack {
    constructor(scene, lakeY = -12.25, onPetClicked = null, camera = null) {
        this.scene = scene;
        this.lakeY = lakeY;
        this.onPetClicked = onPetClicked;
        this.camera = camera;

        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.pets = [];
        this.petBillboards = [];
        this.hoveredPetIndex = -1;
        this.raycaster = new THREE.Raycaster();
        this.pointerNDC = new THREE.Vector2();

        this.atlasTex = buildStorybookAtlasTexture();
        this.shadowMat = createSoftShadowMaterial();
        this._buildYarnBall();
        this._buildFourStorybookPets();
        this._buildPawPrintPool();
        this._buildComicFxPool();
        this._buildSpeechBubble();

        this.tussleTimer = 2.8;
        this.tussleActive = false;
        this.tusslePhase = 0;
        this.tussleCenterAngle = 1.55;
    }

    _buildSpeechBubble() {
        this.bubbleCanvas = document.createElement('canvas');
        this.bubbleCanvas.width = 512;
        this.bubbleCanvas.height = 168;
        this.bubbleTex = new THREE.CanvasTexture(this.bubbleCanvas);

        this.bubbleMat = new THREE.ShaderMaterial({
            vertexShader: STORYBOOK_VERT,
            fragmentShader: STORYBOOK_FRAG,
            uniforms: {
                uAtlas: { value: this.bubbleTex },
                uFrameOffset: { value: new THREE.Vector2(0, 0) },
                uFrameScale: { value: new THREE.Vector2(1, 1) },
                uFlipX: { value: 0 },
                uOpacity: { value: 0 },
                uWarmth: { value: 0.25 },
                uClickGlow: { value: 0 }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });

        const geo = new THREE.PlaneGeometry(3.65, 1.20);
        this.bubbleMesh = new THREE.Mesh(geo, this.bubbleMat);
        this.bubbleMesh.position.y = -999;
        this.bubbleMesh.renderOrder = 9;
        this.group.add(this.bubbleMesh);

        this.bubbleTargetPet = null;
        this.bubbleTimer = 0;
        this.bubbleDuration = 2.75;
    }

    _showSpeechBubble(pet, customText = null) {
        const rawLines = customText ? [customText] : pet.spec.lines;
        const lines = (Array.isArray(rawLines) && rawLines.length > 0) ? rawLines : ['圣诞快乐~ ♡'];
        const text = String(lines[pet.lineCursor % lines.length]);
        pet.lineCursor++;

        const c = this.bubbleCanvas;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);

        // Hand-drawn rounded cream paper pill + cute pointer tail
        const x = 26, y = 18, w = 460, h = 106, r = 46;
        const traceBubble = () => {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(276, y + h);
            ctx.lineTo(256, y + h + 28);
            ctx.lineTo(236, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        traceBubble();
        ctx.strokeStyle = STICKER_RIM;
        ctx.lineWidth = 16;
        ctx.lineJoin = 'round';
        ctx.stroke();

        traceBubble();
        ctx.strokeStyle = INK_COLOR;
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.fillStyle = '#fff8fb';
        ctx.fill();

        // Warm rosy inner accent dots
        drawEllipse(ctx, 56, y + h * 0.52, 8.5, 5.5);
        ctx.fillStyle = 'rgba(255, 130, 172, 0.55)';
        ctx.fill();
        drawEllipse(ctx, 456, y + h * 0.52, 8.5, 5.5);
        ctx.fill();

        // Auto-fit font size so longer SITE.petLines / finaleLine strings never clip or overlap dots
        const maxTextW = 356;
        let fontSize = 31;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `bold ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        const measured = ctx.measureText(text).width;
        if (measured > maxTextW) {
            fontSize = Math.max(21, Math.floor((fontSize * maxTextW) / measured));
            ctx.font = `bold ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        }
        ctx.fillStyle = '#4a2033';
        ctx.fillText(text, 256, y + h * 0.52 + 1, maxTextW);

        this.bubbleTex.needsUpdate = true;
        this.bubbleTargetPet = pet;
        this.bubbleTimer = this.bubbleDuration;
    }

    _buildYarnBall() {
        this.ballGroup = new THREE.Group();
        const yarnTex = createStorybookYarnBallTexture();
        this.ballMat = new THREE.ShaderMaterial({
            vertexShader: STORYBOOK_VERT,
            fragmentShader: STORYBOOK_FRAG,
            uniforms: {
                uAtlas: { value: yarnTex },
                uFrameOffset: { value: new THREE.Vector2(0, 0) },
                uFrameScale: { value: new THREE.Vector2(1, 1) },
                uFlipX: { value: 0 },
                uOpacity: { value: 1 },
                uWarmth: { value: 0.4 },
                uClickGlow: { value: 0 }
            },
            transparent: true,
            side: THREE.DoubleSide
        });
        const quadGeo = new THREE.PlaneGeometry(0.88, 0.88);
        this.ballMesh = new THREE.Mesh(quadGeo, this.ballMat);
        this.ballMesh.position.y = 0.42;

        // Soft radial-gradient contact shadow under yarn ball
        const shGeo = new THREE.CircleGeometry(0.46, 16);
        shGeo.rotateX(-Math.PI / 2);
        this.ballShadow = new THREE.Mesh(shGeo, this.shadowMat);
        this.ballShadow.position.y = 0.03;
        this.ballShadow.renderOrder = -3;
        this.ballMesh.renderOrder = 5;

        this.ballGroup.add(this.ballShadow, this.ballMesh);
        this.ballAngle = 1.05;
        this.ballSpeed = 0.56;
        this.ballBoost = 0;
        this.group.add(this.ballGroup);
    }

    _buildFourStorybookPets() {
        const petDialogue = (SITE && Array.isArray(SITE.petLines)) ? SITE.petLines : [];
        const pickLines = (idx, fallback) => (Array.isArray(petDialogue[idx]) && petDialogue[idx].length > 0) ? petDialogue[idx] : fallback;
        const specs = [
            {
                index: 0, row: 0, isCat: true, name: '奶白布偶小奶猫',
                size: 2.58, startAngle: 0.65, baseSpeed: 0.62, laneR: 8.20, wobble: 0.54,
                lines: pickLines(0, ['圣诞快乐喵~ ♡', '今天也要开心呀喵！', '接住好运毛线球喵~'])
            },
            {
                index: 1, row: 3, isCat: false, name: '鹿角垂耳小金毛',
                size: 2.74, startAngle: 0.18, baseSpeed: 0.60, laneR: 8.62, wobble: 0.52,
                lines: pickLines(1, ['冬日安暖汪！', '愿你一路顺遂汪~', '星途生花汪~'])
            },
            {
                index: 2, row: 1, isCat: true, name: '金铃铛小橘猫',
                size: 2.60, startAngle: 2.05, baseSpeed: 0.64, laneR: 8.12, wobble: 0.56,
                lines: pickLines(2, ['平平安安喵！', '小烦恼都溜走喵~', '好运连连喵！'])
            },
            {
                index: 3, row: 2, isCat: false, name: '豆豆眉短腿柯基',
                size: 2.68, startAngle: 2.52, baseSpeed: 0.64, laneR: 8.52, wobble: 0.55,
                lines: pickLines(3, ['圣诞喜悦汪！', '软绵绵的好运汪~', '摇摇白屁股送祝福汪~'])
            }
        ];

        for (const sp of specs) {
            const root = new THREE.Group();

            // Soft radial-gradient grounded shadow disc on the snow island
            const shGeo = new THREE.CircleGeometry(0.92, 20);
            shGeo.rotateX(-Math.PI / 2);
            const shadow = new THREE.Mesh(shGeo, this.shadowMat);
            shadow.scale.set(1.18, 1.0, 0.72);
            shadow.position.y = 0.035;
            shadow.renderOrder = -3;
            root.add(shadow);

            // Y-Cylindrical Upright Storybook Quad (bottom anchored near y = 0 so paws touch snow & mirror cleanly!)
            const geo = new THREE.PlaneGeometry(sp.size, sp.size);
            geo.translate(0, sp.size * 0.44, 0);

            const mat = new THREE.ShaderMaterial({
                vertexShader: STORYBOOK_VERT,
                fragmentShader: STORYBOOK_FRAG,
                uniforms: {
                    uAtlas: { value: this.atlasTex },
                    uFrameOffset: { value: new THREE.Vector2(0, sp.row / ATLAS_ROWS) },
                    uFrameScale: { value: new THREE.Vector2(1 / ATLAS_COLS, 1 / ATLAS_ROWS) },
                    uFlipX: { value: 0 },
                    uOpacity: { value: 1 },
                    uWarmth: { value: 0.35 },
                    uClickGlow: { value: 0 }
                },
                transparent: true,
                side: THREE.DoubleSide
            });

            const billboard = new THREE.Mesh(geo, mat);
            billboard.userData.petIndex = sp.index;
            billboard.renderOrder = 5;
            root.add(billboard);
            this.petBillboards.push(billboard);

            this.group.add(root);

            this.pets.push({
                spec: sp,
                root,
                billboard,
                shadow,
                mat,
                angle: sp.startAngle,
                hopPhase: sp.index * 0.9,
                animClock: Math.random() * 10,
                frameCol: 0,
                flipX: 0,
                lastPawStep: 0,
                swatTimer: 0,
                happyBellyTimer: 0,
                clickDuration: 2.25,
                clickHeartSent: false,
                sympathyTimer: 0,
                idleTimer: 0,
                idleCooldown: 5.5 + sp.index * 2.4 + Math.random() * 2.5,
                idleKind: 0,
                hoverBlend: 0,
                glowBlend: 0,
                scaleX: 1,
                scaleY: 1,
                lineCursor: 0
            });
        }
    }

    _buildPawPrintPool() {
        const MAX_PAWS = 48;
        this.pawPrints = [];
        const pawTex = createPawPrintTexture();
        const pawGeo = new THREE.PlaneGeometry(0.72, 0.72);
        pawGeo.rotateX(-Math.PI / 2);

        for (let i = 0; i < MAX_PAWS; i++) {
            const mat = new THREE.MeshBasicMaterial({
                map: pawTex,
                transparent: true,
                opacity: 0,
                depthWrite: false
            });
            const mesh = new THREE.Mesh(pawGeo, mat);
            mesh.position.y = -999;
            mesh.renderOrder = -4;
            this.group.add(mesh);
            this.pawPrints.push({ mesh, mat, age: 99, life: 2.0 });
        }
        this.pawCursor = 0;
    }

    _stampPawPrint(x, z, heading, sideSign) {
        const p = this.pawPrints[this.pawCursor];
        this.pawCursor = (this.pawCursor + 1) % this.pawPrints.length;
        const perpX = Math.cos(heading) * 0.20 * sideSign;
        const perpZ = -Math.sin(heading) * 0.20 * sideSign;
        p.mesh.position.set(x + perpX, this.lakeY + 0.06, z + perpZ);
        p.mesh.rotation.y = heading + Math.PI;
        p.age = 0;
    }

    _buildComicFxPool() {
        const MAX_FX = 36;
        this.fxPool = [];
        const fxTex = createComicFxAtlas();
        const geo = new THREE.PlaneGeometry(0.68, 0.68);

        for (let i = 0; i < MAX_FX; i++) {
            const mat = new THREE.ShaderMaterial({
                vertexShader: STORYBOOK_VERT,
                fragmentShader: STORYBOOK_FRAG,
                uniforms: {
                    uAtlas: { value: fxTex },
                    uFrameOffset: { value: new THREE.Vector2(0, 0.5) },
                    uFrameScale: { value: new THREE.Vector2(0.5, 0.5) },
                    uFlipX: { value: 0 },
                    uOpacity: { value: 0 },
                    uWarmth: { value: 0.2 },
                    uClickGlow: { value: 0 }
                },
                transparent: true,
                depthWrite: false,
                side: THREE.DoubleSide
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.y = -999;
            mesh.renderOrder = 6;
            this.group.add(mesh);
            this.fxPool.push({ mesh, mat, vx: 0, vy: 0, vz: 0, age: 99, life: 1.0 });
        }
        this.fxCursor = 0;
    }

    // kind: 0 = Poof Cloud, 1 = Pink Heart ♥, 2 = Gold Star ★, 3 = Music Note ♪
    _spawnComicFx(x, y, z, kind = 0, count = 1) {
        const offsets = [
            [0.0, 0.5], // Poof Cloud (top-left)
            [0.5, 0.5], // Heart ♥ (top-right)
            [0.0, 0.0], // Star ★ (bottom-left)
            [0.5, 0.0]  // Note ♪ (bottom-right)
        ];
        const [ox, oy] = offsets[kind % 4];
        for (let k = 0; k < count; k++) {
            const fx = this.fxPool[this.fxCursor];
            this.fxCursor = (this.fxCursor + 1) % this.fxPool.length;
            fx.mat.uniforms.uFrameOffset.value.set(ox, oy);
            fx.mesh.position.set(
                x + (Math.random() - 0.5) * 0.75,
                y + (kind === 0 ? 0.45 : 1.35) + Math.random() * 0.35,
                z + (Math.random() - 0.5) * 0.75
            );
            fx.vx = (Math.random() - 0.5) * 1.1;
            fx.vy = kind === 0 ? (0.55 + Math.random() * 0.5) : (1.25 + Math.random() * 0.85);
            fx.vz = (Math.random() - 0.5) * 1.1;
            fx.age = 0;
            fx.life = kind === 0 ? 0.68 : 1.15;
        }
    }

    handlePointerMove(clientX, clientY, camera) {
        const wasHovered = this.hoveredPetIndex !== -1;
        if (!this.group.visible) {
            if (wasHovered) {
                this.hoveredPetIndex = -1;
                document.body.style.cursor = '';
            }
            return false;
        }
        this.pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
        this.pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, camera);
        const hits = this.raycaster.intersectObjects(this.petBillboards, false);
        if (hits.length > 0 && hits[0].object.userData.petIndex !== undefined) {
            this.hoveredPetIndex = hits[0].object.userData.petIndex;
            document.body.style.cursor = 'pointer';
            return true;
        }
        if (wasHovered) {
            this.hoveredPetIndex = -1;
            document.body.style.cursor = '';
        }
        return false;
    }

    _triggerPetClickReaction(pet, duration = 2.25) {
        pet.clickDuration = duration;
        pet.happyBellyTimer = duration;
        pet.clickHeartSent = false;
        pet.idleTimer = 0;
        pet.swatTimer = 0;
        pet.glowBlend = 1.0;
    }

    handleClick(clientX, clientY, camera) {
        if (!this.group.visible) return false;
        this.pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
        this.pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, camera);

        const hits = this.raycaster.intersectObjects(this.petBillboards, false);
        if (hits.length > 0 && hits[0].object.userData.petIndex !== undefined) {
            const pet = this.pets[hits[0].object.userData.petIndex];
            this._triggerPetClickReaction(pet, 2.25);
            this._showSpeechBubble(pet);
            const px = pet.root.position.x;
            const pz = pet.root.position.z;
            this._spawnComicFx(px, this.lakeY, pz, 0, 2); // Snow poof
            this._spawnComicFx(px, this.lakeY, pz, 1, 4); // Pink hearts
            this._spawnComicFx(px, this.lakeY, pz, 2, 3); // Gold stars
            this._spawnComicFx(px, this.lakeY, pz, 3, 1); // Music note

            // Subtle sympathy hop & note on nearby companions
            for (const other of this.pets) {
                if (other === pet || other.happyBellyTimer > 0) continue;
                const diff = Math.abs(Math.atan2(Math.sin(other.angle - pet.angle), Math.cos(other.angle - pet.angle)));
                if (diff < 0.75) {
                    other.sympathyTimer = 0.50;
                    other.glowBlend = Math.max(other.glowBlend, 0.55);
                    this._spawnComicFx(other.root.position.x, this.lakeY, other.root.position.z, 3, 1);
                }
            }

            if (this.onPetClicked) this.onPetClicked(pet.spec.name, pet.spec.isCat);
            return true;
        }
        return false;
    }

    triggerGrandCelebration() {
        this.pets.forEach((pet, idx) => {
            this._triggerPetClickReaction(pet, 2.35 - idx * 0.08);
            this._spawnComicFx(pet.root.position.x, this.lakeY, pet.root.position.z, 1, 2);
            this._spawnComicFx(pet.root.position.x, this.lakeY, pet.root.position.z, 2, 2);
        });
        this._showSpeechBubble(this.pets[3], SITE.finaleLine || '圣诞快乐喵汪~ ♡');
    }

    reset() {
        if (this.hoveredPetIndex !== -1) {
            this.hoveredPetIndex = -1;
            document.body.style.cursor = '';
        }
        this.pets.forEach((p, idx) => {
            p.angle = p.spec.startAngle;
            p.happyBellyTimer = 0;
            p.clickDuration = 2.25;
            p.clickHeartSent = false;
            p.sympathyTimer = 0;
            p.swatTimer = 0;
            p.idleTimer = 0;
            p.idleCooldown = 5.5 + idx * 2.4;
            p.hoverBlend = 0;
            p.glowBlend = 0;
            p.scaleX = 1;
            p.scaleY = 1;
            p.billboard.scale.set(1, 1, 1);
            p.billboard.rotation.z = 0;
            p.mat.uniforms.uClickGlow.value = 0;
            p.mat.uniforms.uWarmth.value = 0.35;
        });
        this.bubbleTimer = 0;
        this.bubbleTargetPet = null;
        this.bubbleMesh.position.y = -999;
        this.bubbleMat.uniforms.uOpacity.value = 0;
        this.tussleActive = false;
        this.tussleTimer = 2.8;
    }

    update(dt, elapsed, assembleTime, morphScatter = 0, morphHeart = 0) {
        const appear = THREE.MathUtils.smoothstep(assembleTime, 8.0, 10.2) * (1.0 - morphScatter * 0.92);
        this.group.visible = appear > 0.01;
        if (!this.group.visible) return;
        this.shadowMat.uniforms.uOpacity.value = 0.46 * appear;

        const camX = this.camera ? this.camera.position.x : 0;
        const camZ = this.camera ? this.camera.position.z : 51.5;

        // 1. Update Rolling Red-and-Gold Yarn Ball (with bat-away speed bursts when swatted!)
        this.ballBoost = Math.max(0, this.ballBoost - dt * 1.65);
        const curBallAngVel = this.ballSpeed + this.ballBoost;
        this.ballAngle += curBallAngVel * dt;

        const ballR = 8.15 + Math.sin(this.ballAngle * 3.0) * 0.55;
        const bx = Math.cos(this.ballAngle) * ballR;
        const bz = Math.sin(this.ballAngle) * ballR;
        const ballHop = Math.abs(Math.sin(elapsed * (6.2 + this.ballBoost * 3.0))) * (0.32 + this.ballBoost * 0.25);

        this.ballGroup.position.set(bx, this.lakeY, bz);
        this.ballGroup.rotation.y = Math.atan2(camX - bx, camZ - bz);
        this.ballMesh.position.y = 0.42 + ballHop;
        this.ballMesh.rotation.z -= dt * (4.5 + this.ballBoost * 6.0);
        this.ballMat.uniforms.uOpacity.value = appear;
        this.ballShadow.scale.setScalar(Math.max(0.55, 1.0 - ballHop * 0.55));

        // 2. Spontaneous Play-Tussle State Machine for Ginger Tabby (#2) & Corgi (#3)!
        if (!this.tussleActive) {
            this.tussleTimer -= dt;
            if (this.tussleTimer <= 0) {
                const a2 = this.pets[2].angle;
                const a3 = this.pets[3].angle;
                const delta = Math.atan2(Math.sin(a3 - a2), Math.cos(a3 - a2));
                if (Math.abs(delta) < 1.35 && this.pets[2].happyBellyTimer <= 0 && this.pets[3].happyBellyTimer <= 0) {
                    this.tussleActive = true;
                    this.tusslePhase = 0;
                    // Shortest-arc midpoint so repeated clicks on one pet never teleport across the ring
                    this.tussleCenterAngle = a2 + delta * 0.5;
                    this.pets[2].idleTimer = 0;
                    this.pets[3].idleTimer = 0;
                } else {
                    this.tussleTimer = 1.6;
                }
            }
        } else {
            this.tusslePhase += dt;
            if (this.tusslePhase > 2.55) {
                this.tussleActive = false;
                this.tussleTimer = 5.2 + Math.random() * 2.5;
            }
        }

        const safeDt = Math.min(dt, 0.08);
        const lerpFast = Math.min(1, safeDt * 14.0);
        const lerpMed = Math.min(1, safeDt * 9.0);
        let idleCount = 0;
        for (let k = 0; k < this.pets.length; k++) {
            if (this.pets[k].idleTimer > 0) idleCount++;
        }
        const heartBoost = THREE.MathUtils.clamp(morphHeart, 0, 1);

        // 3. Update All 4 Hand-Illustrated Kittens & Puppies!
        for (let i = 0; i < this.pets.length; i++) {
            const p = this.pets[i];
            const sp = p.spec;

            const prevX = p.root.position.x;
            const prevZ = p.root.position.z;

            let frameCol = 0;
            let extraHop = 0;
            let targetRotZ = 0;
            let targetSx = 1.0;
            let targetSy = 1.0;
            let forceFaceTargetX = null;
            let forceFaceTargetZ = null;

            // Smooth hover & click-glow pulses
            const isHovered = this.hoveredPetIndex === i && p.happyBellyTimer <= 0;
            p.hoverBlend = THREE.MathUtils.lerp(p.hoverBlend, isHovered ? 1.0 : 0.0, lerpMed);
            p.glowBlend = Math.max(0, p.glowBlend - safeDt * 1.45);

            // Check if Pair A (#0 White Kitten or #1 Golden Puppy) catches up to swat the Yarn Ball!
            if (i <= 1 && p.swatTimer <= 0 && p.happyBellyTimer <= 0) {
                const angDiff = Math.atan2(Math.sin(this.ballAngle - p.angle), Math.cos(this.ballAngle - p.angle));
                if (angDiff > -0.06 && angDiff < 0.20 && this.ballBoost < 0.2) {
                    p.swatTimer = 0.52;
                    p.idleTimer = 0;
                    this.ballBoost = 1.45; // Whack the yarn ball forward!
                    this._spawnComicFx(bx, this.lakeY, bz, 2, 2);
                    this._spawnComicFx(bx, this.lakeY, bz, 0, 2);
                }
            }

            if (p.happyBellyTimer > 0) {
                // Normalized 4-beat click reaction (never dips below lakeY!):
                //   0.00..0.12s anticipation squash -> 0.12..0.62s star-jump -> 0.62..dur-0.20s belly wiggle -> pop-up
                const dur = Math.max(0.9, p.clickDuration);
                const cElapsed = dur - p.happyBellyTimer;
                p.happyBellyTimer = Math.max(0, p.happyBellyTimer - safeDt);
                const recoverStart = dur - 0.20;

                if (cElapsed < 0.12) {
                    const u = cElapsed / 0.12;
                    frameCol = 2; // Mochi squash crouch
                    targetSx = 1.0 + 0.18 * Math.sin(u * Math.PI);
                    targetSy = 1.0 - 0.18 * Math.sin(u * Math.PI);
                } else if (cElapsed < 0.62) {
                    const u = (cElapsed - 0.12) / 0.50;
                    const arc = Math.sin(u * Math.PI);
                    frameCol = 5; // Star jump (\ ^o^ /)
                    extraHop = arc * 1.05;
                    targetSx = 1.0 - 0.11 * arc;
                    targetSy = 1.0 + 0.14 * arc;
                    targetRotZ = Math.sin(u * Math.PI * 2.0) * 0.07;
                } else if (cElapsed < recoverStart) {
                    const u = cElapsed - 0.62;
                    frameCol = 7; // Belly-up laughing wiggle (> ω <)
                    const wiggle = Math.sin(elapsed * 16.5);
                    targetRotZ = wiggle * 0.10;
                    targetSx = 1.04 + Math.cos(elapsed * 16.5) * 0.04;
                    targetSy = 0.96 - Math.cos(elapsed * 16.5) * 0.04;
                    if (!p.clickHeartSent && u > 0.45) {
                        p.clickHeartSent = true;
                        this._spawnComicFx(p.root.position.x, this.lakeY, p.root.position.z, 1, 2);
                    }
                } else {
                    const u = (cElapsed - recoverStart) / 0.20;
                    frameCol = 1; // Springy pop-up onto paws
                    extraHop = Math.sin(u * Math.PI) * 0.26;
                    targetSx = 0.95 + 0.08 * u;
                    targetSy = 1.06 - 0.06 * u;
                }
            } else if (p.swatTimer > 0) {
                // Swatting the yarn ball!
                p.swatTimer = Math.max(0, p.swatTimer - safeDt);
                const spNorm = 1.0 - p.swatTimer / 0.52;
                const arc = Math.sin(spNorm * Math.PI);
                frameCol = 5;
                extraHop = arc * 0.68;
                targetSx = 1.0 - 0.08 * arc;
                targetSy = 1.0 + 0.11 * arc;
                p.angle += sp.baseSpeed * 1.15 * safeDt;
            } else if (this.tussleActive && (i === 2 || i === 3)) {
                // Ginger Cat (#2) & Corgi (#3) Play-Tussle Skit: Crouch -> Pounce -> Tumble & Belly-Up Roll!
                const sideSign = i === 2 ? -1 : 1;
                const targetAng = this.tussleCenterAngle + sideSign * (this.tusslePhase < 0.65 ? 0.14 : 0.06);
                const angStep = Math.atan2(Math.sin(targetAng - p.angle), Math.cos(targetAng - p.angle));
                p.angle += angStep * Math.min(1, safeDt * 8.0);

                const partner = this.pets[i === 2 ? 3 : 2];
                forceFaceTargetX = partner.root.position.x;
                forceFaceTargetZ = partner.root.position.z;

                if (this.tusslePhase < 0.58) {
                    // Stage 1: Butt-wiggle crouch facing each other!
                    frameCol = 4;
                    targetRotZ = Math.sin(elapsed * 24.0) * 0.06;
                    targetSx = 1.06;
                    targetSy = 0.94;
                } else if (this.tusslePhase < 1.12) {
                    // Stage 2: Mid-air pounce collision!
                    frameCol = 5;
                    const lp = (this.tusslePhase - 0.58) / 0.54;
                    const arc = Math.sin(lp * Math.PI);
                    extraHop = arc * 0.72;
                    targetSx = 0.94;
                    targetSy = 1.08;
                    if (Math.random() < safeDt * 7.5) {
                        this._spawnComicFx(p.root.position.x, this.lakeY, p.root.position.z, 0, 1);
                    }
                } else if (this.tusslePhase < 1.72) {
                    // Stage 3: Roly-poly tumble with poof clouds & stars!
                    frameCol = 6;
                    targetRotZ = Math.sin(elapsed * 18.0 + i) * 0.18;
                    if (Math.random() < safeDt * 5.0) {
                        this._spawnComicFx(p.root.position.x, this.lakeY, p.root.position.z, Math.random() > 0.5 ? 2 : 0, 1);
                    }
                } else {
                    // Stage 4: Both roll belly-up giggling with floating hearts!
                    frameCol = 7;
                    targetRotZ = Math.sin(elapsed * 14.0 + i) * 0.08;
                    if (Math.random() < safeDt * 3.2) {
                        this._spawnComicFx(p.root.position.x, this.lakeY, p.root.position.z, 1, 1);
                    }
                }
            } else if (p.idleTimer > 0) {
                // Cozy idle/curious micro-pause: soft breathing bob, gentle head tilt & occasional blink-squint
                p.idleTimer = Math.max(0, p.idleTimer - safeDt);
                const breath = Math.sin(elapsed * 4.2 + i * 1.4);
                targetSx = 1.03 - breath * 0.03;
                targetSy = 0.97 + breath * 0.035;
                if (p.idleKind === 0) {
                    // Plump attentive sit with brief happy blink
                    frameCol = (Math.sin(elapsed * 2.1 + i) > 0.88) ? 2 : 1;
                    targetRotZ = Math.sin(elapsed * 2.4 + i) * 0.055;
                } else {
                    // Playful curious wiggle-crouch glancing toward yarn ball or tree center
                    frameCol = 4;
                    targetRotZ = Math.sin(elapsed * 12.0 + i) * 0.04;
                    forceFaceTargetX = i <= 1 ? bx : 0;
                    forceFaceTargetZ = i <= 1 ? bz : 0;
                }
            } else {
                // Occasional staggered idle pause (at most 1-2 pets resting at once)
                p.idleCooldown -= safeDt;
                if (p.idleCooldown <= 0 && idleCount < 2 && !isHovered) {
                    p.idleTimer = 1.65 + Math.random() * 0.95;
                    p.idleCooldown = 7.5 + Math.random() * 6.0;
                    p.idleKind = Math.random() > 0.45 ? 0 : 1;
                    idleCount++;
                }

                // Joyful Eager Bounding Run around the Frosted Snow-Island!
                const surge = 1.0 + 0.30 * Math.sin(elapsed * 1.85 + i * 1.7) + heartBoost * 0.14;
                p.angle += sp.baseSpeed * surge * safeDt;

                // Advance 4-frame hand-drawn bounding cycle (~9.6 fps storybook cadence)
                p.animClock += safeDt * 9.6 * surge;
                const cyclePhase = (p.animClock % 4) / 4; // 0..1 across 4 frames
                frameCol = Math.floor(p.animClock) % 4;

                // Smooth sinusoidal hop arc synced with airborne frames (peaks between frame 3 and 0)
                const hopWave = Math.max(0, Math.cos(cyclePhase * Math.PI * 2.0 + 0.35));
                extraHop = hopWave * (0.20 + heartBoost * 0.08);
                targetSx = 1.0 + (0.5 - hopWave) * 0.09;
                targetSy = 1.0 + (hopWave - 0.5) * 0.11;

                // Occasional floating musical note ♪ (or extra pink hearts ♥ in heart morph mode)
                if (heartBoost > 0.35 && Math.random() < safeDt * 0.55) {
                    this._spawnComicFx(p.root.position.x, this.lakeY, p.root.position.z, 1, 1);
                } else if (Math.random() < safeDt * 0.32) {
                    this._spawnComicFx(p.root.position.x, this.lakeY, p.root.position.z, 3, 1);
                }

                // Stamp glowing 4-toe plum-blossom paw prints on landing frame!
                const stepCount = Math.floor(p.animClock / 4);
                if (stepCount > p.lastPawStep) {
                    p.lastPawStep = stepCount;
                    const heading = p.angle + Math.PI * 0.5;
                    this._stampPawPrint(p.root.position.x, p.root.position.z, heading, stepCount % 2 === 0 ? 1 : -1);
                }
            }

            // Nearby-companion sympathy hop impulse
            if (p.sympathyTimer > 0) {
                p.sympathyTimer = Math.max(0, p.sympathyTimer - safeDt);
                const su = 1.0 - p.sympathyTimer / 0.50;
                extraHop = Math.max(extraHop, Math.sin(su * Math.PI) * 0.45);
                targetRotZ += Math.sin(su * Math.PI * 2.0) * 0.06;
            }

            // Subtle perky hover cue (scale pop + excited wiggle)
            if (p.hoverBlend > 0.01) {
                const hoverPop = 1.0 + p.hoverBlend * 0.075;
                targetSx *= hoverPop;
                targetSy *= hoverPop;
                targetRotZ += Math.sin(elapsed * 11.0 + i) * 0.035 * p.hoverBlend;
            }

            p.scaleX = THREE.MathUtils.lerp(p.scaleX, targetSx, lerpFast);
            p.scaleY = THREE.MathUtils.lerp(p.scaleY, targetSy, lerpFast);
            p.billboard.scale.set(p.scaleX, p.scaleY, 1.0);
            p.billboard.rotation.z = THREE.MathUtils.lerp(p.billboard.rotation.z, targetRotZ, lerpFast);

            const r = sp.laneR + Math.sin(p.angle * 3.0 + i * 1.3) * sp.wobble;
            const nx = Math.cos(p.angle) * r;
            const nz = Math.sin(p.angle) * r;

            p.root.position.set(nx, this.lakeY, nz);
            p.billboard.position.y = extraHop;
            const shFactor = Math.max(0.52, 1.0 - extraHop * 0.34);
            p.shadow.scale.set(1.18 * shFactor, 1.0, 0.72 * shFactor);

            // Face camera around Y axis (keeps paws strictly planted on snow & lake reflection physically upside-down!)
            const yawToCam = Math.atan2(camX - nx, camZ - nz);
            p.root.rotation.y = yawToCam;

            // Compute screen-space horizontal direction so sprite ALWAYS faces the direction it runs or looks!
            // Local +X of the upright quad in world space is (cos(yawToCam), 0, -sin(yawToCam))
            const quadRightX = Math.cos(yawToCam);
            const quadRightZ = -Math.sin(yawToCam);

            let dirX = nx - prevX;
            let dirZ = nz - prevZ;
            if (forceFaceTargetX !== null) {
                dirX = forceFaceTargetX - nx;
                dirZ = forceFaceTargetZ - nz;
            }

            const screenDot = dirX * quadRightX + dirZ * quadRightZ;
            if (Math.abs(screenDot) > 0.0006) {
                p.flipX = screenDot < 0 ? 1.0 : 0.0;
            }

            p.frameCol = frameCol;
            p.mat.uniforms.uFrameOffset.value.set(frameCol / ATLAS_COLS, sp.row / ATLAS_ROWS);
            p.mat.uniforms.uFlipX.value = p.flipX;
            p.mat.uniforms.uOpacity.value = appear;
            p.mat.uniforms.uWarmth.value = 0.35 + p.hoverBlend * 0.30 + heartBoost * 0.10;
            p.mat.uniforms.uClickGlow.value = Math.max(p.glowBlend, p.hoverBlend * 0.45);
            p.root.scale.setScalar(appear);
        }

        // 4. Update Fading Plum-Blossom Paw Prints on the Snow
        for (const pw of this.pawPrints) {
            if (pw.age >= pw.life) continue;
            pw.age += dt;
            const norm = pw.age / pw.life;
            pw.mat.opacity = (1.0 - norm) * (1.0 - norm) * 0.68 * appear;
            pw.mesh.scale.setScalar(0.78 + norm * 0.32);
        }

        // 5. Update Illustrated Comic FX Puffs, Hearts, Stars & Music Notes!
        for (const fx of this.fxPool) {
            if (fx.age >= fx.life) {
                fx.mat.uniforms.uOpacity.value = 0;
                continue;
            }
            fx.age += dt;
            const norm = fx.age / fx.life;
            fx.mesh.position.x += fx.vx * dt;
            fx.mesh.position.y += fx.vy * dt;
            fx.mesh.position.z += fx.vz * dt;
            fx.mesh.rotation.y = Math.atan2(camX - fx.mesh.position.x, camZ - fx.mesh.position.z);
            fx.mat.uniforms.uOpacity.value = Math.sin(norm * Math.PI) * 0.95 * appear;
            fx.mesh.scale.setScalar(0.65 + norm * 0.52);
        }

        // 6. Update Floating Storybook Speech Bubble tracking the clicked pet!
        if (this.bubbleTimer > 0 && this.bubbleTargetPet) {
            this.bubbleTimer = Math.max(0, this.bubbleTimer - dt);
            const age = this.bubbleDuration - this.bubbleTimer;
            const fadeIn = THREE.MathUtils.smoothstep(age, 0.0, 0.16);
            const fadeOut = THREE.MathUtils.smoothstep(this.bubbleTimer, 0.0, 0.35);
            const tPop = Math.min(1, age / 0.24);
            const c1 = 1.70158;
            const c3 = c1 + 1;
            const backOut = 1 + c3 * Math.pow(tPop - 1, 3) + c1 * Math.pow(tPop - 1, 2);
            const popScale = (0.72 + 0.28 * backOut) * (0.90 + 0.10 * fadeOut);

            const tp = this.bubbleTargetPet.root.position;
            this.bubbleMesh.position.set(tp.x, this.lakeY + 2.85 + Math.sin(elapsed * 5.0) * 0.08, tp.z);
            this.bubbleMesh.rotation.y = Math.atan2(camX - tp.x, camZ - tp.z);
            this.bubbleMesh.scale.setScalar(popScale * appear);
            this.bubbleMat.uniforms.uOpacity.value = fadeIn * fadeOut * appear;
        } else {
            this.bubbleMat.uniforms.uOpacity.value = 0;
            this.bubbleMesh.position.y = -999;
        }
    }
}
