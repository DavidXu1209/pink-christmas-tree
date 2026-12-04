// ============================================================================
// Master Director & One-Take Cinematic Camera Orchestrator
// Choreographs:
//   - Enchanted Twilight Aurora Sky Dome + Crescent Moon + Wishing Meteors
//   - Snow-Frosted Mirror Ice Lake + 7 Interactive Colorful 3D Gift Boxes
//   - One-Take Cinematic Camera Sweep (Close Pioneer Chase -> Helical Ascent ->
//     Hero Tilt-Up framing Lake + Royal Multi-Tone 3D Tree + 3D Calligraphy)
//   - Multi-Color Disneyland Fireworks + Real-Time Lake Mirror Reflection
//   - Local MP3 Beat-Sync Upload + Persistent Warm Wax-Sealed Holiday Letter
// ============================================================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { RomanticAudioEngine } from './audio.js';
import { RomanticNightSky } from './sky.js';
import { PinkFireworksSystem } from './fireworks.js';
import { CalligraphyAndWandOverlay } from './calligraphy.js';
import { PinkParticleChristmasTree } from './tree.js';
import { IceLakeAndGifts } from './gifts.js';
import { FrolickingPetsPack } from './pets.js';
import { HandGestureController } from './gestures.js';
import { SITE } from 'site-config';

// --- Scene & Renderer ---
const container = document.getElementById('webgl-container');
const wandCanvas = document.getElementById('calligraphy-canvas');

const naturalNightSky = SITE.skyPalette === 'natural';

const scene = new THREE.Scene();
scene.background = new THREE.Color(naturalNightSky ? 0x060b18 : 0x110c28);
scene.fog = new THREE.FogExp2(naturalNightSky ? 0x0a1428 : 0x1f1235, naturalNightSky ? 0.0030 : 0.0032);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 360);

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: false
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.25 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

// Multi-Tone Enchanted Lighting (Warm Champagne + Sakura + Twilight Ice-Blue Rim)
const ambientLight = new THREE.AmbientLight(naturalNightSky ? 0xc8d8f0 : 0xffe8f2, naturalNightSky ? 0.48 : 0.62);
scene.add(ambientLight);

const spotGold = new THREE.SpotLight(naturalNightSky ? 0xffe4a8 : 0xffd166, naturalNightSky ? 400 : 460);
spotGold.position.set(24, 34, 28);
spotGold.angle = 0.58;
spotGold.penumbra = 0.65;
scene.add(spotGold);

const spotCyan = new THREE.SpotLight(0x67e8f9, 340);
spotCyan.position.set(-28, 24, -20);
spotCyan.angle = 0.62;
spotCyan.penumbra = 0.7;
scene.add(spotCyan);

const spotSakura = new THREE.SpotLight(naturalNightSky ? 0xa8d4ff : 0xff4da6, naturalNightSky ? 260 : 320);
spotSakura.position.set(0, 16, 32);
spotSakura.angle = 0.65;
spotSakura.penumbra = 0.75;
scene.add(spotSakura);

// Post-Processing Cinematic Unreal Bloom (calibrated so fireworks & calligraphy stay saturated & razor-sharp!)
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.48, // strength
    0.42, // radius
    0.48  // threshold
);
const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.25 : 2));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(renderPass);
composer.addPass(bloomPass);

// Subtle Filmic Velvet Vignette Pass (draws eye naturally toward the luminous Pink Tree, Trunk & Mirror Lake!)
const vignettePass = new ShaderPass({
    uniforms: {
        tDiffuse: { value: null },
        uStrength: { value: 0.26 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
            vec4 tex = texture2D(tDiffuse, vUv);
            vec2 d = (vUv - 0.5) * vec2(1.18, 1.06);
            float vig = 1.0 - dot(d, d) * uStrength;
            vec3 col = tex.rgb * clamp(vig, 0.76, 1.0);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
        }
    `
});
composer.addPass(vignettePass);

// Smooth Damped 3D Orbit Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.048;
controls.enablePan = false;
controls.minDistance = 18;
controls.maxDistance = 88;
controls.maxPolarAngle = Math.PI * 0.60;
controls.minPolarAngle = Math.PI * 0.24;

// --- Instantiate All Subsystems ---
const audio = new RomanticAudioEngine();
const nightSky = new RomanticNightSky(scene, { skyPalette: SITE.skyPalette });
const tree = new PinkParticleChristmasTree(scene, camera, audio, {
    colorful: !!SITE.colorful,
    evergreen: !!SITE.evergreen
});
if (SITE.evergreen || SITE.colorful) {
    bloomPass.strength = 0.20;
    bloomPass.threshold = 0.70;
    tree.setGlowBoost(0.64);
} else {
    bloomPass.strength = 0.24;
    bloomPass.threshold = 0.66;
    tree.setGlowBoost(0.52);
}
const fireworks = new PinkFireworksSystem(scene, audio, {
    style: SITE.id === 'princess' ? 'disney' : 'classic'
});
const calligraphy = new CalligraphyAndWandOverlay(wandCanvas, scene, camera, audio);

const lakeAndGifts = new IceLakeAndGifts(
    scene,
    tree.rootGroup,
    fireworks,
    (giftIndex, worldPos, isOpen) => {
        audio.playGiftOpenChime();
        fireworks.launchInteractiveAt(worldPos.x * 1.6, 13 + (giftIndex % 3) * 2.5, -18, giftIndex % 2 === 0);
        if (isOpen) {
            openLetterModal(giftIndex);
        }
    }
);

const petsPack = new FrolickingPetsPack(scene, lakeAndGifts.lakeY, (_petName, isCat) => {
    audio.playPetVoice(isCat);
}, camera);

// --- Cinematic Timeline & Camera State ---
const TIMELINE = {
    curtainOpened: false,
    assembleTime: 0,
    grandVolleyFired: false,
    writingStarted: false,
    dockRevealed: false,
    envelopeRevealed: false,
    cameraChoreoActive: true,
    autoRotate: true,
    userInteractingCamera: false,
    handActive: false,
    handTargetRotY: 0,
    handTargetRotX: 0,
    handVelY: 0
};

function setInitialIntroCamera() {
    const isPortrait = window.innerWidth < window.innerHeight;
    const startR = isPortrait ? 38 : 30;
    camera.position.set(Math.sin(0.42) * startR, -3.0, Math.cos(0.42) * startR);
    controls.target.set(0, -1.2, 0);
}
setInitialIntroCamera();

// --- DOM Elements ---
const stageBadge = document.getElementById('stage-badge');
const stageText = document.getElementById('stage-text');
const soundHint = document.getElementById('sound-hint');
const envelopePill = document.getElementById('envelope-pill');
const letterModal = document.getElementById('letter-modal');
const bottomDock = document.getElementById('bottom-dock');
const controlDrawer = document.getElementById('control-drawer');

const btnReplay = document.getElementById('btn-replay');
const btnMusic = document.getElementById('btn-music');
const btnFirework = document.getElementById('btn-firework');
const btnLetter = document.getElementById('btn-letter');
const btnMode = document.getElementById('btn-mode');
const btnGesture = document.getElementById('btn-gesture');
const btnSettings = document.getElementById('btn-settings');
const btnDrawerClose = document.getElementById('btn-drawer-close');

const btnLetterClose = document.getElementById('btn-letter-close');
const btnLetterWish = document.getElementById('btn-letter-wish');
const btnLetterPrev = document.getElementById('btn-letter-prev');
const btnLetterNext = document.getElementById('btn-letter-next');
const btnPreviewLetter = document.getElementById('btn-preview-letter');
const letterWaxSeal = document.getElementById('letter-wax-seal');
const letterCardBadge = document.getElementById('letter-card-badge');
const letterTabsContainer = document.getElementById('letter-tabs');
const selectLetterCard = document.getElementById('select-letter-card');

const sliderBloom = document.getElementById('slider-bloom');
const sliderSnow = document.getElementById('slider-snow');
const sliderFireworks = document.getElementById('slider-fireworks');
const sliderVolume = document.getElementById('slider-volume');
const musicSourceLabel = document.getElementById('music-source-label');
const btnDefaultSong = document.getElementById('btn-default-song');
const inputAudioFile = document.getElementById('input-audio-file');
const btnResetSynth = document.getElementById('btn-reset-synth');

const inputGreeting = document.getElementById('input-greeting');
const btnRewrite = document.getElementById('btn-rewrite');
const inputLetterTo = document.getElementById('input-letter-to');
const inputLetterBody = document.getElementById('input-letter-body');
const inputLetterFrom = document.getElementById('input-letter-from');
const displayLetterTo = document.getElementById('letter-display-to');
const displayLetterBody = document.getElementById('letter-display-body');
const displayLetterFrom = document.getElementById('letter-display-from');

const inputPhotos = document.getElementById('input-photos');
const btnScreenshot = document.getElementById('btn-screenshot');

const gestureCard = document.getElementById('gesture-card');
const gestureCanvas = document.getElementById('gesture-canvas');
const gestureStatus = document.getElementById('gesture-status');
const webcamVideo = document.getElementById('webcam-hidden');

// --- 7 blessing blind-box cards (princess vs blank profile via site-config) ---
const blessingCards = SITE.cards.map(c => ({ ...c }));
let activeCardIndex = 0;
let editingCardIndex = 0;
const openedCardSet = new Set();
let grandFinaleTriggered = false;
let pendingGrandFinaleOnClose = false;

const STORAGE_KEY = SITE.storageKey;
try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
        if (saved.greeting) {
            inputGreeting.value = saved.greeting;
            calligraphy.prepareText(saved.greeting);
        }
        if (Array.isArray(saved.cards) && saved.cards.length === blessingCards.length) {
            saved.cards.forEach((sc, idx) => {
                if (sc && typeof sc === 'object') {
                    if (sc.to) blessingCards[idx].to = sc.to;
                    if (sc.body) blessingCards[idx].body = sc.body;
                    if (sc.from) blessingCards[idx].from = sc.from;
                }
            });
        }
    }
} catch (_) {}

// Build modal tabs & drawer <select> options
const tabButtons = blessingCards.map((card, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'letter-tab-pill' + (idx === 0 ? ' active' : '');
    btn.textContent = card.tab;
    btn.addEventListener('click', () => {
        audio.playStarArrival(idx * 2);
        renderModalCard(idx, true);
    });
    letterTabsContainer.appendChild(btn);

    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = `礼盒 ${idx + 1} · ${card.tab}`;
    selectLetterCard.appendChild(opt);

    return btn;
});

function loadDrawerCardInputs(idx) {
    editingCardIndex = ((idx % blessingCards.length) + blessingCards.length) % blessingCards.length;
    selectLetterCard.value = String(editingCardIndex);
    const c = blessingCards[editingCardIndex];
    inputLetterTo.value = c.to;
    inputLetterBody.value = c.body;
    inputLetterFrom.value = c.from;
}

function updateBlindBoxProgressUI() {
    const count = openedCardSet.size;
    const total = blessingCards.length;
    if (btnLetter) {
        btnLetter.textContent = count >= total ? SITE.letterDockComplete : `💌 圣诞信笺 (${count}/${total})`;
    }
    if (envelopePill) {
        if (count >= total) {
            envelopePill.classList.add('all-collected');
            envelopePill.textContent = SITE.envelopeAll;
        } else {
            envelopePill.classList.remove('all-collected');
            envelopePill.textContent = SITE.envelopeSome.replace('{count}', count).replace('{total}', total);
        }
    }
    tabButtons.forEach((b, i) => {
        const readMark = openedCardSet.has(i) ? ' ✓' : '';
        b.textContent = blessingCards[i].tab + readMark;
        b.classList.toggle('read-done', openedCardSet.has(i));
    });
}

function triggerPrincessGrandFinale() {
    if (grandFinaleTriggered) return;
    grandFinaleTriggered = true;
    envelopePill.classList.add('visible');
    updateBlindBoxProgressUI();

    // 1. Summon Crescent Moon Stardust Reindeer Sleigh across the aurora sky!
    if (nightSky.triggerMoonSleigh) {
        nightSky.triggerMoonSleigh();
    }
    // 2. All 4 storybook kittens & puppies leap & celebrate together!
    petsPack.triggerGrandCelebration();

    // 3. 5-Wave Sky-Wide Heart & Multi-Color Disneyland Fireworks Grand Finale!
    const waves = [
        { delay: 80,   x:  0,   y: 18.5, heart: true },
        { delay: 420,  x: -14,  y: 16.0, heart: false },
        { delay: 760,  x:  14,  y: 16.5, heart: false },
        { delay: 1150, x: -7.5, y: 19.2, heart: true },
        { delay: 1520, x:  7.5, y: 19.2, heart: true }
    ];
    waves.forEach(w => {
        setTimeout(() => {
            fireworks.launchInteractiveAt(w.x, w.y, -18, w.heart);
        }, w.delay);
    });
}

function renderModalCard(idx, markRead = false) {
    activeCardIndex = ((idx % blessingCards.length) + blessingCards.length) % blessingCards.length;
    const c = blessingCards[activeCardIndex];
    if (letterWaxSeal) letterWaxSeal.textContent = c.seal;
    if (letterCardBadge) letterCardBadge.textContent = c.badge;
    displayLetterTo.textContent = c.to || SITE.letterFallbackTo;
    displayLetterBody.textContent = c.body || '';
    displayLetterFrom.textContent = c.from || '';
    displayLetterBody.scrollTop = 0;

    if (markRead) {
        openedCardSet.add(activeCardIndex);
        lakeAndGifts.markGiftRead(activeCardIndex);
        if (openedCardSet.size >= blessingCards.length && !grandFinaleTriggered) {
            pendingGrandFinaleOnClose = true;
        }
    }

    tabButtons.forEach((b, i) => b.classList.toggle('active', i === activeCardIndex));
    updateBlindBoxProgressUI();
}

function saveCustomizations() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            greeting: inputGreeting.value,
            cards: blessingCards.map(c => ({ to: c.to, body: c.body, from: c.from }))
        }));
    } catch (_) {}
}

function syncLetterContent() {
    const c = blessingCards[editingCardIndex];
    c.to = inputLetterTo.value;
    c.body = inputLetterBody.value;
    c.from = inputLetterFrom.value;
    if (activeCardIndex === editingCardIndex) {
        renderModalCard(activeCardIndex);
    }
    saveCustomizations();
}

loadDrawerCardInputs(0);
renderModalCard(0);

selectLetterCard.addEventListener('change', () => {
    const idx = parseInt(selectLetterCard.value, 10) || 0;
    loadDrawerCardInputs(idx);
    renderModalCard(idx);
});

function openLetterModal(cardIndex) {
    const idx = (typeof cardIndex === 'number' && Number.isFinite(cardIndex))
        ? cardIndex
        : activeCardIndex;
    renderModalCard(idx, true);
    loadDrawerCardInputs(idx);
    letterModal.classList.add('open');
}

function closeLetterModal() {
    letterModal.classList.remove('open');
    lakeAndGifts.closeActiveLids();
    if (pendingGrandFinaleOnClose && !grandFinaleTriggered) {
        pendingGrandFinaleOnClose = false;
        triggerPrincessGrandFinale();
    }
}

// --- AI Hand Gesture Controller ---
const gestureCtrl = new HandGestureController({
    videoEl: webcamVideo,
    canvasEl: gestureCanvas,
    statusEl: gestureStatus,
    onHandMove: (active, nx, ny, deltaX = 0) => {
        TIMELINE.handActive = active;
        if (active) {
            if (Math.abs(deltaX) > 0.002) {
                tree.rootGroup.rotation.y += deltaX * 3.2;
                TIMELINE.handVelY = THREE.MathUtils.clamp(TIMELINE.handVelY * 0.45 + deltaX * 26.0, -4.5, 4.5);
            }
            TIMELINE.handTargetRotX = THREE.MathUtils.clamp(ny * 0.22, -0.22, 0.22);
        }
    },
    onGestureCommand: (cmd, coords) => {
        if (TIMELINE.assembleTime < 10.2) TIMELINE.assembleTime = 10.2;

        if (cmd === 'OPEN_PALM') {
            setSceneMode('SCATTER');
        } else if (cmd === 'FIST') {
            setSceneMode('TREE');
        } else if (cmd === 'ILY') {
            setSceneMode('HEART');
            fireworks.launchInteractiveAt(0, 17.5, -18, true);
        } else if (cmd === 'PINCH') {
            if (coords.x < -0.35 && coords.y > 0.22) {
                nightSky.triggerMoonSleigh();
            }
            fireworks.launchInteractiveAt(coords.x * 22, 8 + coords.y * 10, -17, false);
        } else if (cmd === 'VICTORY') {
            calligraphy.startWriting(inputGreeting.value);
        } else if (cmd === 'POINT') {
            if (!tree.focusNextPhoto()) {
                fireworks.launchInteractiveAt(coords.x * 16, 14, -17, false);
            }
        }
    }
});

const MODE_CYCLE = ['TREE', 'SCATTER', 'HEART'];
const MODE_LABELS = {
    TREE: '🎄 形态：圣诞树',
    SCATTER: '🌌 形态：星河漫天',
    HEART: '💗 形态：跳动爱心',
    FOCUS: '🖼️ 形态：回忆聚焦'
};

function setSceneMode(mode) {
    tree.setMode(mode);
    btnMode.textContent = MODE_LABELS[mode] || MODE_LABELS.TREE;
}

function replayFullIntro() {
    TIMELINE.assembleTime = 0;
    TIMELINE.grandVolleyFired = false;
    TIMELINE.writingStarted = false;
    TIMELINE.envelopeRevealed = false;
    TIMELINE.cameraChoreoActive = true;

    envelopePill.classList.remove('visible');
    closeLetterModal();

    nightSky.reset();
    tree.resetAssembly();
    lakeAndGifts.reset();
    petsPack.reset();
    fireworks.clearAll();
    calligraphy.reset();
    audio.resetForReplay();
    setSceneMode('TREE');

    setInitialIntroCamera();
    stageBadge.style.opacity = '1';
}

const openingCurtain = document.getElementById('opening-curtain');
const btnOpenCurtain = document.getElementById('btn-open-curtain');

// Auto-hide webcam AI gesture button on offline file:// protocol (MediaPipe WASM requires HTTP/HTTPS)
if (window.location.protocol === 'file:' && btnGesture) {
    btnGesture.style.display = 'none';
}

// Unlock creator customization button if ?edit=1 is in URL
if (new URLSearchParams(window.location.search).get('edit') === '1' && btnSettings) {
    btnSettings.classList.add('dev-unlocked');
}

// --- Audio Auto-Unlock & Royal Curtain Opening (Default Track: 呆呆破 - 番茄花) ---
function getActiveMusicBtnLabel(playing) {
    if (!playing) return '🔇 音乐：静音';
    if (audio.mode === 'CUSTOM_FILE' && audio.isDefaultSongActive) {
        const title = audio.defaultSongTitle || '配乐';
        const short = title.includes('番茄花') ? '番茄花' : title;
        return `🎵 ${short}：播放中`;
    }
    return '🎵 音乐：开启';
}

if (SITE.bgmUrl) audio.defaultFetchUrl = SITE.bgmUrl;
if (SITE.bgmTitle) audio.defaultSongTitle = SITE.bgmTitle;

const bgmReadyPromise = audio.initDefaultTrack().then((loaded) => {
    if (loaded && musicSourceLabel) {
        musicSourceLabel.textContent = `🎶 当前配乐：${audio.customTrackName}`;
    }
    return loaded;
});

async function tryAutoUnlockAudio() {
    await bgmReadyPromise;
    const ok = await audio.unlockAndPlay();
    if (ok) {
        soundHint.classList.add('hidden');
        btnMusic.classList.add('active');
        btnMusic.textContent = getActiveMusicBtnLabel(true);
    }
    return ok;
}

function openRoyalCurtainAndStart() {
    if (!TIMELINE.curtainOpened) {
        TIMELINE.curtainOpened = true;
        if (openingCurtain) {
            openingCurtain.classList.add('curtain-opened');
        }
        soundHint.classList.add('hidden');
    }
    tryAutoUnlockAudio();
}

if (openingCurtain) {
    openingCurtain.addEventListener('click', (e) => {
        e.stopPropagation();
        openRoyalCurtainAndStart();
    });
}
if (btnOpenCurtain) {
    btnOpenCurtain.addEventListener('click', (e) => {
        e.stopPropagation();
        openRoyalCurtainAndStart();
    });
}

soundHint.addEventListener('click', (e) => {
    e.stopPropagation();
    openRoyalCurtainAndStart();
});

// --- Camera & Pointer Interactions ---
let pointerDownPos = { x: 0, y: 0 };

controls.addEventListener('start', () => {
    TIMELINE.userInteractingCamera = true;
    TIMELINE.cameraChoreoActive = false; // Immediately yield camera to user!
});
controls.addEventListener('end', () => {
    TIMELINE.userInteractingCamera = false;
});

window.addEventListener('pointermove', (e) => {
    calligraphy.onPointerMove(e.clientX, e.clientY);
    if (!TIMELINE.userInteractingCamera && TIMELINE.assembleTime > 8.5) {
        if (!petsPack.handlePointerMove(e.clientX, e.clientY, camera)) {
            lakeAndGifts.handlePointerMove(e.clientX, e.clientY, camera);
        }
    }
}, { passive: true });

renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos.x = e.clientX;
    pointerDownPos.y = e.clientY;
});

renderer.domElement.addEventListener('pointerup', (e) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved < 6) {
        if (nightSky.handleMoonClick(e.clientX, e.clientY, camera)) {
            audio.playGiftOpenChime();
            return;
        }
        if (TIMELINE.assembleTime > 8.0) {
            if (petsPack.handleClick(e.clientX, e.clientY, camera)) {
                return;
            }
            lakeAndGifts.handleClick(e.clientX, e.clientY, camera);
        }
    }
});

renderer.domElement.addEventListener('dblclick', (e) => {
    const ndcX = (e.clientX / window.innerWidth) * 2 - 1;
    const ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
    fireworks.launchInteractiveAt(ndcX * 26, Math.max(4, 6 + ndcY * 14), -17, false);
});

// --- Buttons & Controls ---
btnReplay.addEventListener('click', replayFullIntro);

btnMusic.addEventListener('click', async () => {
    await bgmReadyPromise;
    const playing = audio.toggle();
    btnMusic.classList.toggle('active', playing);
    btnMusic.textContent = getActiveMusicBtnLabel(playing);
    if (playing) soundHint.classList.add('hidden');
});

btnFirework.addEventListener('click', () => {
    const rx = (Math.random() - 0.5) * 26;
    const ry = 11 + Math.random() * 8;
    fireworks.launchInteractiveAt(rx, ry, -17, false);
});

btnLetter.addEventListener('click', () => openLetterModal());
envelopePill.addEventListener('click', () => openLetterModal(0));
btnPreviewLetter.addEventListener('click', () => openLetterModal(editingCardIndex));
btnLetterClose.addEventListener('click', closeLetterModal);

btnLetterPrev.addEventListener('click', () => {
    audio.playStarArrival(activeCardIndex);
    renderModalCard(activeCardIndex - 1, true);
    loadDrawerCardInputs(activeCardIndex);
});

btnLetterNext.addEventListener('click', () => {
    audio.playStarArrival(activeCardIndex + 2);
    renderModalCard(activeCardIndex + 1, true);
    loadDrawerCardInputs(activeCardIndex);
});

letterModal.addEventListener('click', (e) => {
    if (e.target === letterModal) closeLetterModal();
});

btnLetterWish.addEventListener('click', () => {
    closeLetterModal();
    fireworks.triggerGrandVolley();
});

btnMode.addEventListener('click', () => {
    if (TIMELINE.assembleTime < 10.2) TIMELINE.assembleTime = 10.2;
    const curIdx = MODE_CYCLE.indexOf(tree.mode);
    setSceneMode(MODE_CYCLE[(curIdx + 1) % MODE_CYCLE.length]);
});

btnGesture.addEventListener('click', async () => {
    if (!gestureCtrl.isEnabled) {
        gestureCard.classList.add('visible');
        const ok = await gestureCtrl.enable();
        btnGesture.classList.toggle('active', ok);
        btnGesture.textContent = ok ? '🖐️ 手势：运行中' : '🖐️ 隔空手势';
    } else {
        gestureCtrl.disable();
        gestureCard.classList.remove('visible');
        btnGesture.classList.remove('active');
        btnGesture.textContent = '🖐️ 隔空手势';
    }
});

btnSettings.addEventListener('click', () => {
    const isOpen = controlDrawer.classList.toggle('open');
    btnSettings.classList.toggle('active', isOpen);
});

btnDrawerClose.addEventListener('click', () => {
    controlDrawer.classList.remove('open');
    btnSettings.classList.remove('active');
});

document.querySelectorAll('.theme-pill').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.theme-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const theme = tree.applyTheme(btn.dataset.theme);
        bloomPass.strength = theme.bloom;
        sliderBloom.value = theme.bloom;
    });
});

sliderBloom.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    bloomPass.strength = v;
    tree.setGlowBoost(0.88 + v * 0.32);
});

sliderSnow.addEventListener('input', (e) => {
    tree.setSnowDensity(parseFloat(e.target.value));
});

sliderFireworks.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    fireworks.ambientIntensity = v;
    if (v > 0 && TIMELINE.grandVolleyFired) {
        fireworks.ambientEnabled = true;
    }
});

sliderVolume.addEventListener('input', (e) => {
    audio.setVolume(parseFloat(e.target.value));
});

if (btnDefaultSong) {
    btnDefaultSong.addEventListener('click', async () => {
        const ok = await audio.switchToDefaultSong();
        if (ok) {
            musicSourceLabel.textContent = `🎶 当前配乐：${audio.defaultSongTitle}`;
            btnMusic.classList.add('active');
            btnMusic.textContent = getActiveMusicBtnLabel(true);
            soundHint.classList.add('hidden');
        }
    });
}

inputAudioFile.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const ok = await audio.loadCustomAudioFile(file);
    if (ok) {
        const shortName = audio.customTrackName.slice(0, 16);
        musicSourceLabel.textContent = `🎶 当前配乐：${shortName}`;
        btnMusic.classList.add('active');
        btnMusic.textContent = getActiveMusicBtnLabel(true);
        soundHint.classList.add('hidden');
    }
});

btnResetSynth.addEventListener('click', () => {
    audio.switchToBuiltinSynth();
    musicSourceLabel.textContent = '🎶 当前配乐：内置电子八音盒';
    if (audio.isPlaying) {
        btnMusic.textContent = getActiveMusicBtnLabel(true);
    }
});

btnRewrite.addEventListener('click', () => {
    const txt = inputGreeting.value.trim() || 'Merry Christmas';
    syncLetterContent();
    calligraphy.prepareText(txt);
    calligraphy.startWriting(txt);
});

[inputGreeting, inputLetterTo, inputLetterBody, inputLetterFrom].forEach(el => {
    el.addEventListener('keydown', e => e.stopPropagation());
    el.addEventListener('input', syncLetterContent);
});

inputGreeting.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') btnRewrite.click();
});

inputPhotos.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            new THREE.TextureLoader().load(ev.target.result, (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tree.addPhotoOrnament(tex);
            });
        };
        reader.readAsDataURL(file);
    });
});

btnScreenshot.addEventListener('click', () => {
    lakeAndGifts.renderReflection(renderer, scene, camera, controls.target);
    composer.render();
    const out = document.createElement('canvas');
    out.width = renderer.domElement.width;
    out.height = renderer.domElement.height;
    const octx = out.getContext('2d');
    octx.drawImage(renderer.domElement, 0, 0);
    octx.drawImage(wandCanvas, 0, 0, out.width, out.height);

    const link = document.createElement('a');
    link.download = `Enchanted-Christmas-Tree-${Date.now()}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
});

window.addEventListener('keydown', (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (letterModal.classList.contains('open')) {
        if (e.key === 'ArrowLeft') {
            btnLetterPrev.click();
            return;
        } else if (e.key === 'ArrowRight') {
            btnLetterNext.click();
            return;
        } else if (e.key === 'Escape') {
            closeLetterModal();
            return;
        }
    }
    if (e.shiftKey && e.key.toLowerCase() === 'e') {
        if (btnSettings) btnSettings.classList.add('dev-unlocked');
        controlDrawer.classList.toggle('open');
        return;
    }
    if (e.key.toLowerCase() === 'h') {
        bottomDock.classList.toggle('ui-pure-hidden');
        stageBadge.classList.toggle('ui-pure-hidden');
        envelopePill.classList.toggle('ui-pure-hidden');
        controlDrawer.classList.remove('open');
    }
});

let appliedCanvasW = 0;
let appliedCanvasH = 0;
let resizeTimer = 0;
function applyCanvasSize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (Math.abs(w - appliedCanvasW) < 16 && Math.abs(h - appliedCanvasH) < 16) return;
    appliedCanvasW = w;
    appliedCanvasH = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const pr = Math.min(window.devicePixelRatio || 1, w < 800 ? 1.25 : 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    nightSky.onResize();
    tree.onResize();
    lakeAndGifts.onResize(w, h);
    fireworks.onResize();
    calligraphy.resize();
}
function scheduleCanvasSize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(applyCanvasSize, 200);
}
window.addEventListener('resize', scheduleCanvasSize);
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleCanvasSize);
}

// --- One-Take Cinematic Camera Trajectory ---
function updateCinematicCamera(t, dt) {
    if (!TIMELINE.cameraChoreoActive || TIMELINE.userInteractingCamera) return;

    const isPortrait = window.innerWidth < window.innerHeight;
    const heroDist = isPortrait ? 61.0 : 47.5;
    const closeDist = isPortrait ? 38 : 30.0;

    let desiredRadius, desiredY, desiredAzimuth, targetLookY;

    if (t < 2.6) {
        // Act 1: Intimate low-angle close-up watching pioneer comet stars wake up
        const p = t / 2.6;
        const ease = p * p * (3 - 2 * p);
        desiredRadius = THREE.MathUtils.lerp(closeDist, closeDist + 4, ease);
        desiredY = THREE.MathUtils.lerp(-2.5, 0.2, ease);
        desiredAzimuth = THREE.MathUtils.lerp(0.42, 0.24, ease);
        targetLookY = THREE.MathUtils.lerp(-1.2, -0.6, ease);
    } else if (t < 9.8) {
        // Act 2: Sweeping helical pull-back & ascent as 24,000 particles & 3D baubles build the tree
        const p = (t - 2.6) / 7.2;
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        desiredRadius = THREE.MathUtils.lerp(closeDist + 4, heroDist - 1.5, ease);
        desiredY = THREE.MathUtils.lerp(0.2, 2.25, ease);
        desiredAzimuth = THREE.MathUtils.lerp(0.24, 0.0, ease);
        targetLookY = THREE.MathUtils.lerp(-0.6, -1.95, ease);
    } else if (t < 15.0) {
        // Act 3: Golden-Ratio Winter Snowfield Framing — Full Tree against Aurora Sky + Snowfield Gifts & Pets!
        const p = Math.min(1, (t - 9.8) / 4.5);
        const ease = 1 - Math.pow(1 - p, 2.5);
        desiredRadius = THREE.MathUtils.lerp(heroDist - 1.5, heroDist, ease);
        desiredY = THREE.MathUtils.lerp(2.25, 2.0, ease);
        desiredAzimuth = 0.0;
        targetLookY = THREE.MathUtils.lerp(-1.95, -2.3, ease);
    } else {
        TIMELINE.cameraChoreoActive = false;
        return;
    }

    const desiredX = Math.sin(desiredAzimuth) * desiredRadius;
    const desiredZ = Math.cos(desiredAzimuth) * desiredRadius;

    const smooth = Math.min(1, dt * 3.2);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, smooth);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, smooth);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, smooth);
    controls.target.y = THREE.MathUtils.lerp(controls.target.y, targetLookY, smooth);
}

// Expose diagnostic/verification hook
window.__PINK_XMAS__ = {
    TIMELINE,
    renderer,
    composer,
    scene,
    camera,
    controls,
    bloomPass,
    nightSky,
    tree,
    lakeAndGifts,
    petsPack,
    fireworks,
    calligraphy,
    audio,
    openLetterModal,
    closeLetterModal,
    openedCardSet,
    triggerPrincessGrandFinale,
    openRoyalCurtainAndStart,
    skipToTime(t) {
        TIMELINE.curtainOpened = true;
        if (openingCurtain) openingCurtain.classList.add('curtain-opened');
        soundHint.classList.add('hidden');
        TIMELINE.assembleTime = t;
        TIMELINE.cameraChoreoActive = false;
        const isPortrait = window.innerWidth < window.innerHeight;
        camera.position.set(0, 6.2, isPortrait ? 66 : 51.5);
        controls.target.set(0, -3.75, 0);
        controls.update();
        if (fireworks.style === 'disney' && !fireworks.openingStarted && t < 9.5) {
            fireworks.startOpeningShow();
        }
        if (t >= 10.05 && !TIMELINE.grandVolleyFired) {
            TIMELINE.grandVolleyFired = true;
            fireworks.triggerGrandVolley();
            if (fireworks.style !== 'disney') fireworks.ambientEnabled = true;
        }
        if (t >= 11.55 && !TIMELINE.writingStarted) {
            TIMELINE.writingStarted = true;
            calligraphy.startWriting(inputGreeting.value);
        }
        if (t >= 12.2 && !TIMELINE.dockRevealed) {
            TIMELINE.dockRevealed = true;
            bottomDock.classList.add('visible');
        }
        if (t >= 16.5 && !TIMELINE.envelopeRevealed) {
            TIMELINE.envelopeRevealed = true;
            envelopePill.classList.add('visible');
        }
    },
    renderNow() {
        controls.update();
        lakeAndGifts.renderReflection(renderer, scene, camera, controls.target);
        composer.render();
    }
};

// --- Master Render Loop ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = clock.elapsedTime;

    if (TIMELINE.curtainOpened) {
        TIMELINE.assembleTime += dt;
    }
    const t = TIMELINE.assembleTime;

    audio.setTimelineTime(t);
    const audioEnergy = audio.update(dt);

    if (!TIMELINE.curtainOpened) {
        stageText.textContent = SITE.stageCurtain;
    } else if (t < 2.3) {
        stageText.textContent = '星尘初醒 · 专属坐标逐颗归位';
    } else if (t < 9.9) {
        const pct = Math.min(99, Math.floor(((t - 0.2) / 9.8) * 100));
        stageText.textContent = `极光星河筑树中 · ${pct}%`;
    } else if (fireworks.style === 'disney' && t < 10.05 + fireworks.showDuration) {
        stageText.textContent = '星梦齐放';
    } else if (t < 11.55) {
        stageText.textContent = '全彩漫天烟花盛放 · 初雪映辉';
    } else if (!calligraphy.isCompleted) {
        stageText.textContent = '星光执笔 · 3D 天幕手写祝福';
    } else {
        stageText.textContent = '双击放烟花 · 点弯月唤雪橇 · 点小猫小狗对话 · 点礼盒拆信笺';
    }

    if (fireworks.style === 'disney' && TIMELINE.curtainOpened && !fireworks.openingStarted && t < 9.5) {
        fireworks.startOpeningShow();
    }

    if (!TIMELINE.grandVolleyFired && t >= 10.05) {
        TIMELINE.grandVolleyFired = true;
        fireworks.triggerGrandVolley();
        const ambientDelay = fireworks.style === 'disney'
            ? fireworks.showDuration * 1000 + 1200
            : 2600;
        setTimeout(() => {
            if (TIMELINE.grandVolleyFired) {
                fireworks.ambientEnabled = true;
            }
        }, ambientDelay);
    }

    if (!TIMELINE.writingStarted && t >= 11.55) {
        TIMELINE.writingStarted = true;
        calligraphy.startWriting(inputGreeting.value);
    }

    if (!TIMELINE.dockRevealed && t >= 12.2) {
        TIMELINE.dockRevealed = true;
        bottomDock.classList.add('visible');
    }

    if (!TIMELINE.envelopeRevealed && calligraphy.isCompleted && t >= 16.5) {
        TIMELINE.envelopeRevealed = true;
        envelopePill.classList.add('visible');
    }

    updateCinematicCamera(t, dt);

    if (Math.abs(TIMELINE.handVelY) > 0.005) {
        tree.rootGroup.rotation.y += TIMELINE.handVelY * dt;
        TIMELINE.handVelY *= Math.pow(0.08, dt);
    }

    if (TIMELINE.handActive) {
        tree.rootGroup.rotation.x = THREE.MathUtils.lerp(tree.rootGroup.rotation.x, TIMELINE.handTargetRotX, dt * 4.5);
    } else {
        tree.rootGroup.rotation.x = THREE.MathUtils.lerp(tree.rootGroup.rotation.x, 0, dt * 2.5);
        if (tree.mode === 'HEART') {
            const curMod = ((tree.rootGroup.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
            const swayTarget = Math.sin(elapsed * 0.85) * 0.24;
            tree.rootGroup.rotation.y += (swayTarget - curMod) * Math.min(1, dt * 2.8);
        } else if (TIMELINE.autoRotate && !TIMELINE.userInteractingCamera && t > 2.2 && Math.abs(TIMELINE.handVelY) < 0.05) {
            tree.rootGroup.rotation.y += 0.20 * dt;
        }
    }

    nightSky.update(dt, elapsed, t);
    tree.update(dt, elapsed, t, audioEnergy);
    lakeAndGifts.update(dt, elapsed, t, audioEnergy, tree.morphScatter, tree.morphHeart);
    petsPack.update(dt, elapsed, t, tree.morphScatter, tree.morphHeart);
    fireworks.update(dt, elapsed);
    controls.update();

    calligraphy.updateAndRender(dt, elapsed);
    lakeAndGifts.renderReflection(renderer, scene, camera, controls.target);
    composer.render();
}

animate();
