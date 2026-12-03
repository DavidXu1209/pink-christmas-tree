// ============================================================================
// Romantic Pink Christmas Tree — Procedural Music-Box Synth + Local MP3 Engine
// - Built-in procedural 3-stage ("arc") synth & music-box soundtrack
// - ALSO supports user-imported local audio files (.mp3/.wav/.flac/.m4a/.ogg)
//   routed through the exact same Web Audio AnalyserNode so all 24,000 pink
//   particles & spiral neon garlands dance to ANY real song!
// ============================================================================

export class RomanticAudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.userMediaGain = null;
        this.analyser = null;
        this.reverbNode = null;
        this.freqData = null;

        this.isUnlocked = false;
        this.isPlaying = false;
        this.mode = 'SYNTH'; // 'SYNTH' | 'CUSTOM_FILE'
        this.customTrackName = '';
        this.isDefaultSongActive = false;
        this.defaultSongTitle = '呆呆破 - 番茄花';
        this.defaultFetchUrl = './assets/bgm-fanqiehua.mp3';
        this.defaultSongBlobUrl = null;
        this.audioElement = null;
        this.mediaSourceNode = null;
        this.objectUrl = null;

        this.volume = 0.78;
        this.timelineTime = 0;

        this.schedulerTimer = null;
        this.nextNoteTime = 0;
        this.currentStep = 0;
        this.bpm = 96;

        this.chimesScale = [
            523.25, 587.33, 659.25, 698.46, 783.99,
            880.00, 987.77, 1046.50, 1174.66, 1318.51, 1567.98
        ];

        this.chords = [
            { bass: 87.31, pad: [174.61, 220.00, 261.63, 329.63, 392.00], arp: [523.25, 659.25, 783.99, 880.00, 1046.50, 880.00, 783.99, 659.25] },
            { bass: 82.41, pad: [164.81, 196.00, 246.94, 293.66, 392.00], arp: [493.88, 587.33, 783.99, 987.77, 1174.66, 987.77, 783.99, 587.33] },
            { bass: 73.42, pad: [146.83, 174.61, 220.00, 261.63, 329.63], arp: [440.00, 523.25, 659.25, 880.00, 1046.50, 880.00, 659.25, 523.25] },
            { bass: 65.41, pad: [130.81, 164.81, 196.00, 246.94, 293.66], arp: [392.00, 493.88, 587.33, 783.99, 987.77, 783.99, 659.25, 493.88] }
        ];

        this.melodyBars = [
            [1046.50, 0, 0, 880.00, 783.99, 0, 659.25, 0, 698.46, 0, 783.99, 0, 880.00, 0, 0, 0],
            [987.77, 0, 0, 783.99, 659.25, 0, 587.33, 0, 659.25, 0, 783.99, 0, 1174.66, 0, 0, 0],
            [880.00, 0, 0, 698.46, 659.25, 0, 523.25, 0, 587.33, 0, 659.25, 0, 783.99, 0, 880.00, 0],
            [783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0, 659.25, 0, 0, 0, 783.99, 0, 0, 0]
        ];

        this.energy = { bass: 0, mid: 0, high: 0, overall: 0, beatPulse: 0 };
        this._lastBeatPulse = 0;
    }

    initContext() {
        if (this.ctx) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        this.ctx = new AudioCtx();

        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.knee.value = 24;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.008;
        compressor.release.value = 0.22;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.80;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.9;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.85;

        this.userMediaGain = this.ctx.createGain();
        this.userMediaGain.gain.value = 0.95;

        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this._buildHallImpulse(2.6, 2.4);

        const reverbWet = this.ctx.createGain();
        reverbWet.gain.value = 0.44;

        this.musicGain.connect(compressor);
        this.musicGain.connect(this.reverbNode);
        this.sfxGain.connect(compressor);
        this.sfxGain.connect(this.reverbNode);
        this.userMediaGain.connect(compressor);

        this.reverbNode.connect(reverbWet);
        reverbWet.connect(compressor);

        compressor.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
    }

    _buildHallImpulse(duration, decay) {
        const rate = this.ctx.sampleRate;
        const length = Math.floor(rate * duration);
        const impulse = this.ctx.createBuffer(2, length, rate);
        for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            let lp = 0;
            for (let i = 0; i < length; i++) {
                const t = i / length;
                const env = Math.pow(1 - t, decay);
                const white = (Math.random() * 2 - 1);
                lp = lp * 0.72 + white * 0.28;
                data[i] = lp * env * 0.55;
            }
        }
        return impulse;
    }

    _ensureAudioElement() {
        if (!this.audioElement) {
            this.audioElement = new Audio();
            this.audioElement.loop = true;
            this.audioElement.preload = 'auto';
        }
        if (this.ctx && !this.mediaSourceNode) {
            this.mediaSourceNode = this.ctx.createMediaElementSource(this.audioElement);
            this.mediaSourceNode.connect(this.userMediaGain);
        }
    }

    // Prime bundled default BGM (呆呆破 - 番茄花) via same-origin Blob URL so BOTH
    // offline double-click (file://) and HTTP servers play cleanly with full FFT reactivity!
    async initDefaultTrack() {
        try {
            const bundled = typeof window !== 'undefined' ? window.__DEFAULT_BGM_TRACK__ : null;
            if (bundled && bundled.base64) {
                const binStr = atob(bundled.base64);
                const len = binStr.length;
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) {
                    bytes[i] = binStr.charCodeAt(i);
                }
                const blob = new Blob([bytes], { type: bundled.mime || 'audio/mpeg' });
                if (this.defaultSongBlobUrl) URL.revokeObjectURL(this.defaultSongBlobUrl);
                this.defaultSongBlobUrl = URL.createObjectURL(blob);
                this.defaultSongTitle = bundled.title || '呆呆破 - 番茄花';
            } else if (typeof window !== 'undefined' && window.location.protocol !== 'file:') {
                const resp = await fetch(this.defaultFetchUrl);
                const type = (resp.headers.get('content-type') || '').toLowerCase();
                if (resp.ok && !type.includes('text/html')) {
                    const blob = await resp.blob();
                    if (this.defaultSongBlobUrl) URL.revokeObjectURL(this.defaultSongBlobUrl);
                    this.defaultSongBlobUrl = URL.createObjectURL(blob);
                }
            }

            if (this.defaultSongBlobUrl) {
                this._ensureAudioElement();
                this.audioElement.src = this.defaultSongBlobUrl;
                this.mode = 'CUSTOM_FILE';
                this.customTrackName = this.defaultSongTitle;
                this.isDefaultSongActive = true;
                return true;
            }
        } catch (err) {
            console.warn('Default BGM init fallback to synth:', err);
        }
        return false;
    }

    async switchToDefaultSong() {
        if (!this.defaultSongBlobUrl) {
            const ok = await this.initDefaultTrack();
            if (!ok) return false;
        }
        this.initContext();
        this._ensureAudioElement();
        if (this.schedulerTimer) {
            clearInterval(this.schedulerTimer);
            this.schedulerTimer = null;
        }
        this.mode = 'CUSTOM_FILE';
        this.customTrackName = this.defaultSongTitle;
        this.isDefaultSongActive = true;
        if (this.audioElement.src !== this.defaultSongBlobUrl) {
            this.audioElement.src = this.defaultSongBlobUrl;
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            await this.ctx.resume().catch(() => {});
        }
        try {
            await this.audioElement.play();
            this.isUnlocked = true;
            this.isPlaying = true;
        } catch (_) {}
        return true;
    }

    // Load any user-selected local MP3/WAV/FLAC/OGG file for real-time audio-reactive tree glow!
    async loadCustomAudioFile(file) {
        if (!file) return false;
        this.initContext();
        if (this.ctx && this.ctx.state === 'suspended') {
            await this.ctx.resume();
        }

        if (this.objectUrl) {
            URL.revokeObjectURL(this.objectUrl);
        }
        this.objectUrl = URL.createObjectURL(file);
        this.customTrackName = file.name.replace(/\.[^/.]+$/, '');
        this.isDefaultSongActive = false;

        this._ensureAudioElement();

        // Stop procedural sequencer while playing custom song
        if (this.schedulerTimer) {
            clearInterval(this.schedulerTimer);
            this.schedulerTimer = null;
        }

        this.mode = 'CUSTOM_FILE';
        this.audioElement.src = this.objectUrl;
        await this.audioElement.play();
        this.isUnlocked = true;
        this.isPlaying = true;
        return true;
    }

    switchToBuiltinSynth() {
        if (this.audioElement) {
            this.audioElement.pause();
        }
        this.mode = 'SYNTH';
        this.customTrackName = '';
        this.isDefaultSongActive = false;
        if (this.isPlaying) {
            this.isPlaying = false;
            this.startMusic();
        }
    }

    async unlockAndPlay() {
        this.initContext();
        if (!this.ctx) return false;
        this._ensureAudioElement();
        if (this.ctx.state === 'suspended') {
            try {
                await this.ctx.resume();
            } catch (_) {
                return false;
            }
        }
        if (this.mode === 'CUSTOM_FILE' && this.audioElement) {
            try {
                // Warm 0.65s fade-in so vocals/guitar enter smoothly without sudden pop
                if (this.userMediaGain && this.ctx) {
                    this.userMediaGain.gain.setValueAtTime(0.08, this.ctx.currentTime);
                    this.userMediaGain.gain.linearRampToValueAtTime(0.96, this.ctx.currentTime + 0.65);
                }
                await this.audioElement.play();
                this.isUnlocked = true;
                this.isPlaying = true;
                return true;
            } catch (_) {
                this.isUnlocked = false;
                this.isPlaying = false;
                return false;
            }
        }
        this.isUnlocked = this.ctx.state === 'running';
        if (this.isUnlocked && !this.isPlaying) {
            this.startMusic();
        }
        return this.isUnlocked;
    }

    startMusic() {
        this.initContext();
        if (!this.ctx) return;
        this._ensureAudioElement();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        if (this.isPlaying) return;
        this.isPlaying = true;

        if (this.mode === 'CUSTOM_FILE' && this.audioElement) {
            this.audioElement.play().catch(() => {
                this.isPlaying = false;
            });
        } else {
            this.nextNoteTime = this.ctx.currentTime + 0.05;
            this.schedulerTimer = setInterval(() => this._scheduleLoop(), 35);
        }
    }

    pauseMusic() {
        this.isPlaying = false;
        if (this.schedulerTimer) {
            clearInterval(this.schedulerTimer);
            this.schedulerTimer = null;
        }
        if (this.audioElement && !this.audioElement.paused) {
            this.audioElement.pause();
        }
    }

    toggle() {
        if (this.isPlaying) {
            this.pauseMusic();
            return false;
        } else {
            this.unlockAndPlay();
            return true;
        }
    }

    setVolume(val) {
        this.volume = Math.max(0, Math.min(1, val));
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
        }
    }

    setTimelineTime(t) {
        this.timelineTime = t;
    }

    resetForReplay() {
        this.timelineTime = 0;
        this.currentStep = 0;
        // Keep real vocal track flowing uninterrupted during camera replay unless paused
        if (this.mode === 'CUSTOM_FILE' && this.audioElement) {
            if (this.audioElement.paused) {
                this.audioElement.currentTime = 0;
            }
        } else if (this.ctx) {
            this.nextNoteTime = this.ctx.currentTime + 0.06;
        }
    }

    _getArcProfile() {
        const t = this.timelineTime;
        if (t < 2.5) {
            return { pad: 0.16, arp: 0.0, bass: 0.0, beat: 0.0, melody: 0.12, filterHz: 1400 };
        } else if (t < 6.5) {
            const p = (t - 2.5) / 4.0;
            return {
                pad: 0.22 + p * 0.35,
                arp: 0.15 + p * 0.45,
                bass: p * 0.35,
                beat: 0.0,
                melody: 0.25 + p * 0.35,
                filterHz: 1600 + p * 1800
            };
        } else if (t < 12.4) {
            return {
                pad: 0.62,
                arp: 0.72,
                bass: 0.78,
                beat: 0.85,
                melody: 0.75,
                filterHz: 4200
            };
        } else {
            const settle = Math.min(1, (t - 12.4) / 3.0);
            return {
                pad: 0.56,
                arp: 0.50,
                bass: 0.52,
                beat: 0.85 - settle * 0.43,
                melody: 0.82,
                filterHz: 4200 - settle * 1500
            };
        }
    }

    _scheduleLoop() {
        if (!this.isPlaying || this.mode !== 'SYNTH' || !this.ctx || this.ctx.state !== 'running') return;
        const stepDur = (60 / this.bpm) / 4;

        while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
            this._triggerStep(this.currentStep, this.nextNoteTime, stepDur);
            this.nextNoteTime += stepDur;
            this.currentStep = (this.currentStep + 1) % 64;
        }
    }

    _triggerStep(step, time, stepDur) {
        const barIdx = Math.floor(step / 16) % 4;
        const stepInBar = step % 16;
        const chord = this.chords[barIdx];
        const profile = this._getArcProfile();

        if (stepInBar === 0 && profile.pad > 0.05) {
            this._playPadChord(chord.pad, time, stepDur * 16, profile.pad * 0.13, profile.filterHz);
        }

        if (profile.bass > 0.05 && (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14)) {
            const dur = (stepInBar === 0 || stepInBar === 8) ? stepDur * 5.2 : stepDur * 2.0;
            const octave = (stepInBar === 14) ? 2 : 1;
            this._playBass(chord.bass * octave, time, dur, profile.bass * 0.24);
        }

        if (profile.beat > 0.05) {
            if (stepInBar === 0 || stepInBar === 8 || (profile.beat > 0.65 && stepInBar === 10)) {
                const kickGain = (stepInBar === 10 ? 0.55 : 1.0) * profile.beat * 0.34;
                this._playSoftKick(time, kickGain);
                this._lastBeatPulse = 1.0;
            }
            if (stepInBar === 4 || stepInBar === 12) {
                this._playWarmSnareSnap(time, profile.beat * 0.12);
            }
            if (stepInBar % 2 === 0) {
                const hatAmp = (stepInBar % 4 === 2 ? 0.065 : 0.035) * profile.beat;
                this._playSilkHat(time, hatAmp);
            }
        }

        if (profile.arp > 0.05 && stepInBar % 2 === 0) {
            const arpNote = chord.arp[(stepInBar / 2) % chord.arp.length];
            this._playCelestaNote(arpNote, time, 0.55, profile.arp * 0.09);
        }

        if (profile.melody > 0.05) {
            const melFreq = this.melodyBars[barIdx][stepInBar];
            if (melFreq > 0) {
                this._playCelestaNote(melFreq, time, 1.15, profile.melody * 0.14, true);
            }
        }
    }

    _playPadChord(freqs, time, dur, gainVal, cutoff) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, time);
        filter.Q.value = 1.2;

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(gainVal, time + dur * 0.28);
        env.gain.setValueAtTime(gainVal, time + dur * 0.7);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.4);

        filter.connect(env);
        env.connect(this.musicGain);

        freqs.forEach((f, idx) => {
            const osc = this.ctx.createOscillator();
            osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(f, time);
            osc.detune.setValueAtTime((idx - 2) * 5.5, time);
            osc.connect(filter);
            osc.start(time);
            osc.stop(time + dur + 0.45);
        });
    }

    _playBass(freq, time, dur, gainVal) {
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        osc.type = 'triangle';
        sub.type = 'sine';
        osc.frequency.setValueAtTime(freq * 2, time);
        sub.frequency.setValueAtTime(freq, time);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, time);
        filter.frequency.exponentialRampToValueAtTime(130, time + dur);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(gainVal, time + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(env);
        env.connect(this.musicGain);

        osc.start(time);
        sub.start(time);
        osc.stop(time + dur + 0.05);
        sub.stop(time + dur + 0.05);
    }

    _playSoftKick(time, gainVal) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(128, time);
        osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

        env.gain.setValueAtTime(gainVal, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(time);
        osc.stop(time + 0.3);
    }

    _playWarmSnareSnap(time, gainVal) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, time);
        osc.frequency.exponentialRampToValueAtTime(170, time + 0.055);
        env.gain.setValueAtTime(gainVal, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(time);
        osc.stop(time + 0.1);
    }

    _playSilkHat(time, gainVal) {
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 7200;

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(gainVal, time);
        env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

        src.connect(hp);
        hp.connect(env);
        env.connect(this.musicGain);
        src.start(time);
    }

    _playCelestaNote(freq, time, dur, gainVal, withBellOvertone = false) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, time);
        env.gain.linearRampToValueAtTime(gainVal, time + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(time);
        osc.stop(time + dur + 0.04);

        if (withBellOvertone) {
            const bell = this.ctx.createOscillator();
            const bellEnv = this.ctx.createGain();
            bell.type = 'triangle';
            bell.frequency.setValueAtTime(freq * 2, time);
            bellEnv.gain.setValueAtTime(0.0001, time);
            bellEnv.gain.linearRampToValueAtTime(gainVal * 0.32, time + 0.005);
            bellEnv.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.45);
            bell.connect(bellEnv);
            bellEnv.connect(this.musicGain);
            bell.start(time);
            bell.stop(time + dur * 0.5);
        }
    }

    // --- Sound Effects (key-neutral airy foley when playing real vocal songs so zero pitch clash!) ---

    playStarArrival(index = 0) {
        if (!this.ctx || this.ctx.state !== 'running' || !this.isPlaying) return;
        // Avoid C-major synth notes clashing over real vocal track (呆呆破 - 番茄花)
        if (this.mode === 'CUSTOM_FILE') return;
        const now = this.ctx.currentTime;
        const freq = this.chimesScale[index % this.chimesScale.length];
        this._playCelestaNote(freq, now, 0.95, 0.09, true);
    }

    playGiftOpenChime() {
        if (!this.ctx || this.ctx.state !== 'running' || !this.isPlaying) return;
        const now = this.ctx.currentTime;
        if (this.mode === 'CUSTOM_FILE') {
            // Ultra-delicate high fairy sparkle that won't clash with song harmony
            [2637.02, 3520.00].forEach((f, i) => {
                this._playCelestaNote(f, now + i * 0.045, 0.28, 0.018, false);
            });
            return;
        }
        [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => {
            this._playCelestaNote(f, now + i * 0.055, 0.85, 0.085, true);
        });
    }

    playFireworkLaunch() {
        if (!this.ctx || this.ctx.state !== 'running' || !this.isPlaying) return;
        const now = this.ctx.currentTime;
        const peak = this.mode === 'CUSTOM_FILE' ? 0.014 : 0.036;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(280 + Math.random() * 90, now);
        osc.frequency.exponentialRampToValueAtTime(1150 + Math.random() * 350, now + 0.45);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(peak, now + 0.06);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.5);
    }

    playFireworkBurst(scale = 1.0) {
        if (!this.ctx || this.ctx.state !== 'running' || !this.isPlaying) return;
        const now = this.ctx.currentTime;
        const dur = 0.65 + scale * 0.35;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.9);
        }

        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(620, now);
        bp.frequency.exponentialRampToValueAtTime(160, now + dur);
        bp.Q.value = 0.85;

        const burstGain = (this.mode === 'CUSTOM_FILE' ? 0.052 : 0.15) * Math.min(1.2, scale);
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(burstGain, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(bp);
        bp.connect(env);
        env.connect(this.sfxGain);
        src.start(now);

        if (this.mode !== 'CUSTOM_FILE') {
            const baseIdx = Math.floor(Math.random() * 5) + 3;
            this._playCelestaNote(this.chimesScale[baseIdx], now + 0.03, 0.7, 0.05 * scale, true);
            this._playCelestaNote(this.chimesScale[baseIdx + 2], now + 0.09, 0.7, 0.04 * scale, false);
        }
    }

    playPenSparkle() {
        if (!this.ctx || this.ctx.state !== 'running' || !this.isPlaying) return;
        if (this.mode === 'CUSTOM_FILE') return;
        const now = this.ctx.currentTime;
        const freq = 1318.5 + Math.random() * 1100;
        this._playCelestaNote(freq, now, 0.22, 0.022, false);
    }

    // Soft, pitch-gliding acoustic kitten "mew~" & puppy "arf-arf!" foley (gentle & key-neutral over vocals!)
    playPetVoice(isCat = true) {
        this.initContext();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        const now = this.ctx.currentTime;
        const gainScale = this.mode === 'CUSTOM_FILE' ? 0.058 : 0.11;

        if (isCat) {
            // Sweet rising-then-falling kitten "mew~" formant glide
            const osc = this.ctx.createOscillator();
            const sub = this.ctx.createOscillator();
            const bp = this.ctx.createBiquadFilter();
            const env = this.ctx.createGain();

            osc.type = 'triangle';
            sub.type = 'sine';
            osc.frequency.setValueAtTime(640, now);
            osc.frequency.exponentialRampToValueAtTime(1020, now + 0.09);
            osc.frequency.exponentialRampToValueAtTime(590, now + 0.28);

            sub.frequency.setValueAtTime(1280, now);
            sub.frequency.exponentialRampToValueAtTime(1960, now + 0.09);
            sub.frequency.exponentialRampToValueAtTime(1180, now + 0.28);

            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1450, now);
            bp.Q.value = 1.6;

            env.gain.setValueAtTime(0.0001, now);
            env.gain.linearRampToValueAtTime(gainScale, now + 0.035);
            env.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

            osc.connect(bp);
            sub.connect(bp);
            bp.connect(env);
            env.connect(this.sfxGain);

            osc.start(now);
            sub.start(now);
            osc.stop(now + 0.32);
            sub.stop(now + 0.32);
        } else {
            // Cheerful bouncy double puppy "arf-arf!" yip
            for (let k = 0; k < 2; k++) {
                const t0 = now + k * 0.125;
                const osc = this.ctx.createOscillator();
                const lp = this.ctx.createBiquadFilter();
                const env = this.ctx.createGain();

                osc.type = 'sawtooth';
                const pitchBoost = k === 1 ? 1.12 : 1.0;
                osc.frequency.setValueAtTime(340 * pitchBoost, t0);
                osc.frequency.exponentialRampToValueAtTime(610 * pitchBoost, t0 + 0.038);
                osc.frequency.exponentialRampToValueAtTime(290 * pitchBoost, t0 + 0.095);

                lp.type = 'lowpass';
                lp.frequency.setValueAtTime(1350, t0);
                lp.Q.value = 1.8;

                env.gain.setValueAtTime(0.0001, t0);
                env.gain.linearRampToValueAtTime(gainScale * 0.92, t0 + 0.016);
                env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.10);

                osc.connect(lp);
                lp.connect(env);
                env.connect(this.sfxGain);

                osc.start(t0);
                osc.stop(t0 + 0.11);
            }
        }
    }

    update(dt) {
        this._lastBeatPulse = Math.max(0, this._lastBeatPulse - dt * 3.8);

        if (!this.analyser || !this.isPlaying || !this.ctx || this.ctx.state !== 'running') {
            const t = performance.now() * 0.001;
            const breath = 0.25 + 0.15 * Math.sin(t * 2.1);
            this.energy.bass = breath;
            this.energy.mid = breath * 0.8;
            this.energy.high = 0.2 + 0.1 * Math.cos(t * 3.4);
            this.energy.overall = breath;
            this.energy.beatPulse = 0;
            return this.energy;
        }

        this.analyser.getByteFrequencyData(this.freqData);
        let bSum = 0, mSum = 0, hSum = 0;
        for (let i = 0; i < 10; i++) bSum += this.freqData[i];
        for (let i = 10; i < 42; i++) mSum += this.freqData[i];
        for (let i = 42; i < 96; i++) hSum += this.freqData[i];

        this.energy.bass = (bSum / (10 * 255));
        this.energy.mid = (mSum / (32 * 255));
        this.energy.high = (hSum / (54 * 255));
        this.energy.overall = this.energy.bass * 0.5 + this.energy.mid * 0.35 + this.energy.high * 0.15;
        this.energy.beatPulse = Math.max(this._lastBeatPulse, Math.max(0, (this.energy.bass - 0.40) * 2.1));
        return this.energy;
    }
}
