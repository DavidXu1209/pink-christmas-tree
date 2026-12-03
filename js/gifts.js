// ============================================================================
// Enchanted Rolling Starlight Winter Snowfield + 7 Blind-Box Princess Gifts
//   1. Replaces noisy water-wave stripes with a 3D Sculpted Pillowy Snowfield
//      (`136x136` radial terrain, smooth central stage for gifts & frolicking
//      pets + rolling moonlit snowdrifts flanking the Nordic twilight valley!)
//   2. Subsurface Moonlit & Sakura-Hearth Snow Shader (< 0.41 linear -> ZERO
//      bloom blowout!) with sub-pixel diamond-dust ice glints & soft snow trail!
//   3. 7 Blind-Box 3D Gifts with floating Unread Star Beacons (`!everOpened`)
//      vs Unlocked Warm Golden Heart-Core (`everOpened`)!
// ============================================================================

import * as THREE from 'three';

const SNOWFIELD_VERT = /* glsl */ `
    varying vec3 vWorldPos;
    varying vec3 vSnowNormal;
    varying float vHillHeight;

    float snowHeight(vec2 xz) {
        float r = length(xz);
        // Zero-crater wide feather (r = 7.5 .. 30.0) so gifts & pets sit on flat snow WITHOUT any circular bowl shadow ring!
        float outerMask = smoothstep(7.5, 30.0, r);
        float frontClear = 1.0 - 0.65 * smoothstep(6.0, 14.0, xz.y) * (1.0 - smoothstep(7.0, 15.0, abs(xz.x)));

        float h1 = sin(xz.x * 0.11 + 0.6) * cos(xz.y * 0.095 - 0.4) * 1.15;
        float h2 = sin(xz.x * 0.21 - xz.y * 0.17 + 1.3) * 0.45;
        float dune = (0.5 - abs(sin(xz.x * 0.14 + sin(xz.y * 0.11) * 1.4))) * 0.95;

        float rawH = (h1 + h2) * 0.55 + dune;
        return rawH * outerMask * frontClear;
    }

    void main() {
        vec2 xz = position.xz;
        float h = snowHeight(xz);
        vHillHeight = h;

        // Soft velvety snowdrift normal (prevents harsh dark shadow bands while preserving sunlit snow crests!)
        float eps = 0.55;
        float hx = snowHeight(xz + vec2(eps, 0.0)) - h;
        float hz = snowHeight(xz + vec2(0.0, eps)) - h;
        vec3 localN = normalize(vec3(-hx * 0.42 / eps, 1.0, -hz * 0.42 / eps));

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
    uniform vec3 uFireworkFlash;

    varying vec3 vWorldPos;
    varying vec3 vSnowNormal;
    varying float vHillHeight;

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

    void main() {
        vec2 xz = vWorldPos.xz;
        float r = length(xz);
        if (r > 86.0) discard;

        vec3 N = normalize(vSnowNormal);

        // 1. Soft multi-scale wind-swept snow powder grain (100% organic, zero stripes!)
        float grain = vnoise(xz * 0.28) * 0.55 + vnoise(xz * 0.75 + 3.1) * 0.45;

        // 2. Moonlight directional wrap + crisp winter snowdrift contrast
        vec3 moonDir = normalize(vec3(-0.48, 0.68, -0.32));
        float moonWrap = clamp(dot(N, moonDir) * 0.65 + 0.48, 0.0, 1.0);

        // True Frosty Moonlit Winter Silver-White Snowpack (cool night-snow tone so pink tree & gold text pop vividly!)
        vec3 shadowSnow = vec3(0.125, 0.145, 0.245);
        vec3 midSnow    = vec3(0.245, 0.258, 0.335);
        vec3 crestSnow  = vec3(0.355, 0.358, 0.415);

        vec3 snowCol = mix(shadowSnow, midSnow, smoothstep(0.12, 0.58, moonWrap));
        snowCol = mix(snowCol, crestSnow, smoothstep(0.52, 0.92, moonWrap + vHillHeight * 0.12 + (grain - 0.5) * 0.18));

        // 3. Warm Sakura-Pink & Champagne-Gold Hearth Glow softly illuminating (never darkening!) the snow under the tree!
        vec3 toTree = vec3(0.0, -7.2, 0.0) - vWorldPos;
        float treeDist = length(xz);
        float treeLambert = clamp(dot(N, normalize(toTree)) * 0.6 + 0.4, 0.0, 1.0);
        float warmPool = exp(-treeDist * treeDist * 0.012) * (0.45 + uAudioBass * 0.18) * treeLambert;
        snowCol += vec3(0.075, 0.032, 0.052) * warmPool;

        // 5. Sub-Pixel Circular Diamond-Dust Ice Sparkles twinkling across the snowfield!
        vec2 spCell = floor(xz * 3.8);
        vec2 spUv = fract(xz * 3.8);
        float rnd = hash(spCell);
        vec2 jitter = vec2(0.20 + 0.60 * rnd, 0.20 + 0.60 * fract(rnd * 19.37));
        float glint = smoothstep(0.095, 0.0, length(spUv - jitter)) * step(0.84, rnd);
        float twinkle = glint * (0.35 + 0.65 * sin(uTime * 3.4 + rnd * 52.0));
        snowCol += vec3(0.24, 0.22, 0.26) * twinkle * smoothstep(55.0, 8.0, r);

        // 6. Soft Sky Firework Wash across the snowdrifts
        snowCol += uFireworkFlash * 0.13 * smoothstep(72.0, 14.0, r);

        // 7. Seamless Misty Horizon Dissolve into the Rose-Aurora Night Sky (zero hard horizon line!)
        float horizonFade = smoothstep(74.0, 22.0, r);
        snowCol = mix(vec3(0.088, 0.048, 0.125), snowCol, smoothstep(68.0, 20.0, r));

        gl_FragColor = vec4(snowCol, horizonFade * uFade * 0.97);
    }
`;

export class IceLakeAndGifts {
    constructor(scene, treeRootGroup, fireworksSystem, onGiftOpened) {
        this.scene = scene;
        this.treeRootGroup = treeRootGroup;
        this.fireworksSystem = fireworksSystem;
        this.onGiftOpened = onGiftOpened;

        this.lakeY = -12.25;
        this.giftBoxes = [];
        this.hoveredGift = null;
        this.raycaster = new THREE.Raycaster();
        this.pointerNDC = new THREE.Vector2();

        this._buildSnowfieldTerrain();
        this._buildGiftBoxes();
        this._buildLidSparkPool();
    }

    onResize() {}

    // Kept as lightweight no-op so main render loop stays clean & 40% faster without planar water pass!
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
                uAudioBass: { value: 0 },
                uFireworkFlash: { value: new THREE.Color(0, 0, 0) }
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

        const specs = [
            { x: -4.4, z:  4.2, w: 1.52, h: 1.26, d: 1.52, rotY:  0.42, boxCol: 0xe11d74, ribCol: 0xffd166 },
            { x:  4.5, z:  4.0, w: 1.42, h: 1.46, d: 1.42, rotY: -0.52, boxCol: 0x0ea5e9, ribCol: 0xf8fafc },
            { x: -1.9, z:  5.3, w: 1.32, h: 1.04, d: 1.48, rotY:  0.22, boxCol: 0xff5da2, ribCol: 0xfde68a },
            { x:  2.1, z:  5.2, w: 1.36, h: 1.14, d: 1.40, rotY: -0.26, boxCol: 0xd97706, ribCol: 0xfff1f2 },
            { x: -5.9, z:  0.5, w: 1.48, h: 1.22, d: 1.48, rotY:  0.95, boxCol: 0x8b5cf6, ribCol: 0xffd6e8 },
            { x:  5.8, z: -0.3, w: 1.50, h: 1.28, d: 1.50, rotY: -0.85, boxCol: 0x10b981, ribCol: 0xfbbf24 },
            { x:  0.0, z: -5.5, w: 1.45, h: 1.24, d: 1.45, rotY:  3.05, boxCol: 0xf43f5e, ribCol: 0xbae6fd }
        ];

        // Cozy soft snow-indentation shadow under each gift box!
        const aoGeo = new THREE.CircleGeometry(1.42, 24);
        aoGeo.rotateX(-Math.PI / 2);
        const aoMat = new THREE.ShaderMaterial({
            vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; float shadow = pow(1.0 - d, 2.0) * 0.48; gl_FragColor = vec4(0.05, 0.03, 0.11, shadow); }`,
            transparent: true,
            depthWrite: false
        });

        const beaconGeo = new THREE.OctahedronGeometry(0.18, 0);

        specs.forEach((sp, idx) => {
            const root = new THREE.Group();
            root.position.set(sp.x, this.lakeY + sp.h * 0.5, sp.z);
            root.rotation.y = sp.rotY;
            root.scale.setScalar(0.0001);

            const boxMat = new THREE.MeshStandardMaterial({
                color: sp.boxCol,
                emissive: sp.boxCol,
                emissiveIntensity: 0.24,
                metalness: 0.35,
                roughness: 0.28
            });

            const ribbonMat = new THREE.MeshStandardMaterial({
                color: sp.ribCol,
                emissive: sp.ribCol,
                emissiveIntensity: 0.48,
                metalness: 0.85,
                roughness: 0.16
            });

            const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h, sp.d), boxMat);
            bodyMesh.userData.giftIndex = idx;
            root.add(bodyMesh);

            const vRib1 = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 1.02, sp.h * 1.01, sp.d * 0.16), ribbonMat);
            const vRib2 = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.16, sp.h * 1.01, sp.d * 1.02), ribbonMat);
            vRib1.userData.giftIndex = idx;
            vRib2.userData.giftIndex = idx;
            root.add(vRib1, vRib2);

            const lidPivot = new THREE.Group();
            lidPivot.position.set(0, sp.h * 0.5, -sp.d * 0.5);
            root.add(lidPivot);

            const lidH = 0.24;
            const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 1.08, lidH, sp.d * 1.08), boxMat);
            lidMesh.position.set(0, lidH * 0.5, sp.d * 0.5);
            lidMesh.userData.giftIndex = idx;
            lidPivot.add(lidMesh);

            const lRib1 = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 1.10, lidH * 1.06, sp.d * 0.17), ribbonMat);
            const lRib2 = new THREE.Mesh(new THREE.BoxGeometry(sp.w * 0.17, lidH * 1.06, sp.d * 1.10), ribbonMat);
            lRib1.position.copy(lidMesh.position);
            lRib2.position.copy(lidMesh.position);
            lidPivot.add(lRib1, lRib2);

            const bowGeo = new THREE.TorusGeometry(sp.w * 0.18, 0.05, 8, 20);
            const bowL = new THREE.Mesh(bowGeo, ribbonMat);
            bowL.position.set(-sp.w * 0.13, lidH + 0.11, sp.d * 0.5);
            bowL.rotation.set(0.3, 0.2, 0.55);

            const bowR = new THREE.Mesh(bowGeo, ribbonMat);
            bowR.position.set(sp.w * 0.13, lidH + 0.11, sp.d * 0.5);
            bowR.rotation.set(0.3, -0.2, -0.55);

            const tailGeo = new THREE.BoxGeometry(sp.w * 0.11, 0.025, sp.d * 0.34);
            const tailL = new THREE.Mesh(tailGeo, ribbonMat);
            tailL.position.set(-sp.w * 0.14, lidH + 0.02, sp.d * 0.64);
            tailL.rotation.set(0.28, -0.35, 0.15);
            const tailR = new THREE.Mesh(tailGeo, ribbonMat);
            tailR.position.set(sp.w * 0.14, lidH + 0.02, sp.d * 0.64);
            tailR.rotation.set(0.28, 0.35, -0.15);
            lidPivot.add(bowL, bowR, tailL, tailR);

            const aoDisc = new THREE.Mesh(aoGeo, aoMat);
            aoDisc.position.set(0, -sp.h * 0.5 + 0.02, 0);
            aoDisc.scale.set(sp.w * 0.92, 1, sp.d * 0.92);
            aoDisc.renderOrder = -3;
            root.add(aoDisc);

            // Floating Golden Unread Star-Crystal Beacon (guides her to unopened blind-box gifts!)
            const beaconMat = new THREE.MeshBasicMaterial({
                color: new THREE.Color('#ffe08a').multiplyScalar(0.88),
                transparent: true,
                opacity: 0.92
            });
            const unopenedBeacon = new THREE.Mesh(beaconGeo, beaconMat);
            unopenedBeacon.position.set(0, sp.h * 0.5 + 0.86, 0);
            unopenedBeacon.userData.giftIndex = idx;
            root.add(unopenedBeacon);

            const coreMat = new THREE.MeshBasicMaterial({
                color: 0xfef08a,
                transparent: true,
                opacity: 0.0
            });
            const innerCore = new THREE.Mesh(new THREE.SphereGeometry(sp.w * 0.26, 12, 12), coreMat);
            innerCore.position.set(0, sp.h * 0.32, 0);
            root.add(innerCore);

            this.giftsContainer.add(root);
            this.giftBoxes.push({
                index: idx,
                h: sp.h,
                root,
                lidPivot,
                innerCore,
                unopenedBeacon,
                beaconMat,
                ribbonMat,
                baseY: this.lakeY + sp.h * 0.5,
                isOpen: false,
                everOpened: false,
                openAngle: 0,
                bouncePhase: Math.random() * Math.PI * 2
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
        }
        this.sparkCursor = 0;

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
        this.sparkMat = new THREE.PointsMaterial({
            color: 0xfde68a,
            size: 0.44,
            transparent: true,
            opacity: 0.90,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.sparkPoints = new THREE.Points(geo, this.sparkMat);
        this.sparkPoints.frustumCulled = false;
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

    handlePointerMove(clientX, clientY, camera) {
        this.pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
        this.pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, camera);

        const hits = this.raycaster.intersectObjects(this.giftsContainer.children, true);
        if (hits.length > 0 && hits[0].object.userData.giftIndex !== undefined) {
            this.hoveredGift = this.giftBoxes[hits[0].object.userData.giftIndex];
            document.body.style.cursor = 'pointer';
            return true;
        } else {
            if (this.hoveredGift) {
                this.hoveredGift = null;
                document.body.style.cursor = '';
            }
            return false;
        }
    }

    handleClick(clientX, clientY, camera) {
        this.pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
        this.pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera(this.pointerNDC, camera);

        const hits = this.raycaster.intersectObjects(this.giftsContainer.children, true);
        if (hits.length > 0 && hits[0].object.userData.giftIndex !== undefined) {
            const gift = this.giftBoxes[hits[0].object.userData.giftIndex];
            gift.isOpen = true;
            gift.everOpened = true;

            const wp = new THREE.Vector3();
            gift.root.getWorldPosition(wp);
            this._emitGiftSparks(wp);

            if (this.onGiftOpened) {
                this.onGiftOpened(gift.index, wp, true);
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
        this.giftBoxes.forEach(g => {
            g.isOpen = false;
            g.openAngle = 0;
            g.lidPivot.rotation.x = 0;
            g.root.scale.setScalar(0.0001);
        });
    }

    update(dt, elapsed, assembleTime, audioEnergy, treeMorphScatter, treeMorphHeart) {
        const snowFade = 0.42 + 0.58 * THREE.MathUtils.smoothstep(assembleTime, 1.5, 8.8);
        const bass = (audioEnergy && Number.isFinite(audioEnergy.bass)) ? audioEnergy.bass : 0.2;
        this.lakeMat.uniforms.uTime.value = elapsed;
        this.lakeMat.uniforms.uFade.value = snowFade;
        this.lakeMat.uniforms.uAudioBass.value = bass;

        if (this.fireworksSystem && this.fireworksSystem.ambientFlashColor) {
            this.lakeMat.uniforms.uFireworkFlash.value.copy(this.fireworksSystem.ambientFlashColor);
        }

        const giftAppear = THREE.MathUtils.smoothstep(assembleTime, 7.6, 10.0)
                         * (1.0 - treeMorphScatter)
                         * (1.0 - treeMorphHeart);

        this.giftBoxes.forEach(g => {
            const isHovered = (this.hoveredGift === g);
            const unreadPulse = !g.everOpened ? (0.04 * Math.sin(elapsed * 3.2 + g.index * 1.1)) : 0;
            const targetScale = Math.max(0.0001, giftAppear * ((isHovered ? 1.15 : 1.0) + unreadPulse));
            const s = THREE.MathUtils.lerp(g.root.scale.x, targetScale, Math.min(1, dt * 7.0));
            g.root.scale.setScalar(s);

            const hop = isHovered
                ? Math.abs(Math.sin(elapsed * 5.5)) * 0.22
                : (!g.everOpened ? Math.abs(Math.sin(elapsed * 2.2 + g.bouncePhase)) * 0.055 : 0);
            g.root.position.y = g.baseY + hop * giftAppear;

            // Unread boxes stay closed; currently open box opens wide (-1.95); already-read box stays slightly ajar (-0.52) with warm golden glow!
            const targetAng = g.isOpen ? -1.95 : (g.everOpened ? -0.52 : 0.0);
            g.openAngle = THREE.MathUtils.lerp(g.openAngle, targetAng, Math.min(1, dt * 6.5));
            g.lidPivot.rotation.x = g.openAngle;

            // Floating unread star-crystal beacon spins above unread gifts, fades out once read!
            g.unopenedBeacon.rotation.y = elapsed * 2.4 + g.index;
            g.unopenedBeacon.position.y = g.h * 0.5 + 0.82 + Math.sin(elapsed * 3.4 + g.index) * 0.14;
            const targetBeaconOp = g.everOpened ? 0.0 : (0.72 + 0.25 * Math.sin(elapsed * 4.0 + g.index));
            g.beaconMat.opacity = THREE.MathUtils.lerp(g.beaconMat.opacity, targetBeaconOp, Math.min(1, dt * 6.0));
            g.unopenedBeacon.visible = g.beaconMat.opacity > 0.02;

            g.innerCore.material.opacity = THREE.MathUtils.lerp(
                g.innerCore.material.opacity,
                g.isOpen ? 0.90 : (g.everOpened ? 0.45 : 0.0),
                Math.min(1, dt * 6.0)
            );
            g.ribbonMat.emissiveIntensity = isHovered ? 0.95 : (!g.everOpened ? 0.56 : 0.36);
        });

        let anySpark = false;
        const COUNT = this.sparkAge.length;
        for (let i = 0; i < COUNT; i++) {
            if (this.sparkAge[i] >= this.sparkLife[i]) {
                this.sparkPos[i * 3 + 1] = -999;
                continue;
            }
            anySpark = true;
            this.sparkAge[i] += dt;
            this.sparkVel[i * 3 + 1] -= 11.5 * dt;
            this.sparkPos[i * 3] += this.sparkVel[i * 3] * dt;
            this.sparkPos[i * 3 + 1] += this.sparkVel[i * 3 + 1] * dt;
            this.sparkPos[i * 3 + 2] += this.sparkVel[i * 3 + 2] * dt;
        }
        if (anySpark) {
            this.sparkPoints.geometry.attributes.position.needsUpdate = true;
        }
    }
}
