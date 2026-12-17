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
        this.defaultSongTitle = '铃儿响叮当';
        this.defaultFetchUrl = './assets/blank-carol.wav';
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
        this._prevFreqData = null;
        this._bandBins = null;
        this._bandScratch = { level: 0, flux: 0 };
        this._burstNoiseBuffer = null;
        this._lastLaunchSfxTime = -1;
        this._lastBurstSfxTime = -1;
        this._fluxMean = 0.04;
        this._fluxPeak = 0.14;
        this._beatCooldown = 0;
        this._lowFloor = 0.05;
        this._bodyFloor = 0.05;
        this._needsFluxPrime = true;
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
        this.analyser.fftSize = 1024;
        this.analyser.smoothingTimeConstant = 0.52;
        this.analyser.minDecibels = -92;
        this.analyser.maxDecibels = -18;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
        this._prevFreqData = new Uint8Array(this.analyser.frequencyBinCount);
        this._bandBins = this._computeBandBins(this.ctx.sampleRate, this.analyser.fftSize);
        this._burstNoiseBuffer = this._buildBurstNoiseBuffer(1.35);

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

        // Main mix routing
        this.musicGain.connect(compressor);
        this.musicGain.connect(this.reverbNode);
        this.sfxGain.connect(compressor);
        this.sfxGain.connect(this.reverbNode);
        this.userMediaGain.connect(compressor);

        // Pre-fader, music-only sidechain tap so SFX salvos, hall reverb, and
        // volume changes never contaminate or flatten the musical pulse.
        this.musicGain.connect(this.analyser);
        this.userMediaGain.connect(this.analyser);

        this.reverbNode.connect(reverbWet);
        reverbWet.connect(compressor);

        compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
    }

    _computeBandBins(sampleRate, fftSize) {
        const maxBin = (fftSize >> 1) - 1;
        const hzToBin = (hz) => Math.max(0, Math.min(maxBin, Math.round((hz * fftSize) / sampleRate)));
        return {
            low: [hzToBin(40), hzToBin(280)],
            body: [hzToBin(280), hzToBin(900)],
            mid: [hzToBin(900), hzToBin(2400)],
            high: [hzToBin(2400), hzToBin(8000)],
            air: [hzToBin(8000), hzToBin(16000)]
        };
    }

    _buildBurstNoiseBuffer(duration) {
        const len = Math.floor(this.ctx.sampleRate * duration);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.9);
        }
        return buf;
    }

    _resetEnergyState() {
        if (this._prevFreqData) this._prevFreqData.fill(0);
        this._fluxMean = 0.04;
        this._fluxPeak = 0.14;
        this._beatCooldown = 0;
        this._lowFloor = 0.05;
        this._bodyFloor = 0.05;
        this._lastBeatPulse = 0;
        this._needsFluxPrime = true;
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

    // Prime bundled default BGM (铃儿响叮当) via same-origin Blob URL so BOTH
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
                const blob = new Blob([bytes], { type: bundled.mime || 'audio/wav' });
                if (this.defaultSongBlobUrl) URL.revokeObjectURL(this.defaultSongBlobUrl);
                this.defaultSongBlobUrl = URL.createObjectURL(blob);
                this.defaultSongTitle = bundled.title || '铃儿响叮当';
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
        this._resetEnergyState();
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
        this._resetEnergyState();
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
        this._resetEnergyState();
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
                // Warm 0.65s fade-in so the track enters smoothly without sudden pop
                if (this.userMediaGain && this.ctx) {
                    this.userMediaGain.gain.cancelScheduledValues(this.ctx.currentTime);
                    this.userMediaGain.gain.setValueAtTime(0.08, this.ctx.currentTime);
                    this.userMediaGain.gain.linearRampToValueAtTime(0.96, this.ctx.currentTime + 0.65);
                }
                this._resetEnergyState();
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
        this._resetEnergyState();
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
                this._resetEnergyState();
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
        // Avoid C-major synth notes clashing over the default/custom track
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
        if (now - this._lastLaunchSfxTime < 0.035) return;
        this._lastLaunchSfxTime = now;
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
        if (now - this._lastBurstSfxTime < 0.045) return;
        this._lastBurstSfxTime = now;
        const clampedScale = Math.min(1.2, Math.max(0.2, scale));
        const dur = 0.65 + clampedScale * 0.35;
        if (!this._burstNoiseBuffer) {
            this._burstNoiseBuffer = this._buildBurstNoiseBuffer(1.35);
        }

        const src = this.ctx.createBufferSource();
        src.buffer = this._burstNoiseBuffer;
        src.playbackRate.value = 0.88 + Math.random() * 0.24;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(620, now);
        bp.frequency.exponentialRampToValueAtTime(160, now + dur);
        bp.Q.value = 0.85;

        const burstGain = (this.mode === 'CUSTOM_FILE' ? 0.052 : 0.15) * clampedScale;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(burstGain, now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(bp);
        bp.connect(env);
        env.connect(this.sfxGain);
        src.start(now);
        src.stop(now + dur + 0.05);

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

    _sampleBand(range) {
        const startBin = range[0];
        const endBin = range[1];
        const count = Math.max(1, endBin - startBin + 1);
        let sum = 0;
        let peak = 0;
        let fluxSum = 0;
        let fluxPeak = 0;
        for (let i = startBin; i <= endBin; i++) {
            const curr = this.freqData[i] / 255;
            const prev = this._prevFreqData[i] / 255;
            sum += curr;
            if (curr > peak) peak = curr;
            const diff = curr - prev;
            if (diff > 0) {
                fluxSum += diff;
                if (diff > fluxPeak) fluxPeak = diff;
            }
        }
        const out = this._bandScratch;
        out.level = (sum / count) * 0.42 + peak * 0.58;
        out.flux = (fluxSum / count) * 0.35 + fluxPeak * 0.65;
        return out;
    }

    _softCap(x, knee, ceiling) {
        if (x <= 0) return 0;
        if (x <= knee) return x;
        const span = Math.max(0.05, ceiling - knee);
        return knee + span * Math.tanh((x - knee) / span);
    }

    update(dt) {
        const safeDt = Math.max(0.001, Math.min(0.1, Number.isFinite(dt) ? dt : 0.016));
        this._lastBeatPulse *= Math.exp(-safeDt * 4.8);
        if (this._lastBeatPulse < 0.002) this._lastBeatPulse = 0;
        this._beatCooldown = Math.max(0, this._beatCooldown - safeDt);

        const isMediaPaused = (this.mode === 'CUSTOM_FILE' && (!this.audioElement || this.audioElement.paused));
        if (!this.analyser || !this.isPlaying || isMediaPaused || !this.ctx || this.ctx.state !== 'running' || this.volume <= 0.001) {
            this._needsFluxPrime = true;
            const t = performance.now() * 0.001;
            const breath = 0.19 + 0.05 * Math.sin(t * 1.8);
            const idleRate = 1 - Math.exp(-safeDt * 4.0);
            this.energy.bass = Math.max(0, Math.min(0.55, this.energy.bass + (breath - this.energy.bass) * idleRate));
            this.energy.mid = Math.max(0, Math.min(1, this.energy.mid + (breath * 0.85 - this.energy.mid) * idleRate));
            this.energy.high = Math.max(0, Math.min(1, this.energy.high + ((0.14 + 0.06 * Math.cos(t * 2.8)) - this.energy.high) * idleRate));
            this.energy.overall = this.energy.bass * 0.45 + this.energy.mid * 0.35 + this.energy.high * 0.20;
            this.energy.beatPulse = 0;
            return this.energy;
        }

        if (!this._bandBins) {
            this._bandBins = this._computeBandBins(this.ctx.sampleRate, this.analyser.fftSize);
        }

        this.analyser.getByteFrequencyData(this.freqData);

        if (this._needsFluxPrime) {
            this._prevFreqData.set(this.freqData);
            this._lowFloor = this._sampleBand(this._bandBins.low).level;
            this._bodyFloor = this._sampleBand(this._bandBins.body).level;
            this._needsFluxPrime = false;
            this.energy.beatPulse = 0;
            return this.energy;
        }

        let b = this._sampleBand(this._bandBins.low);
        const lowL = b.level, lowF = b.flux;
        b = this._sampleBand(this._bandBins.body);
        const bodyL = b.level, bodyF = b.flux;
        b = this._sampleBand(this._bandBins.mid);
        const midL = b.level, midF = b.flux;
        b = this._sampleBand(this._bandBins.high);
        const highL = b.level, highF = b.flux;
        b = this._sampleBand(this._bandBins.air);
        const airL = b.level, airF = b.flux;

        this._prevFreqData.set(this.freqData);

        // Adaptive half-wave spectral-flux onset detection (works for sparse
        // music-box bells, built-in synth kicks, and full-range user tracks).
        const combinedFlux = lowF * 1.15 + bodyF * 1.05 + midF * 0.85 + highF * 0.45;
        const meanAlpha = 1 - Math.exp(-safeDt / 1.1);
        this._fluxMean += (combinedFlux - this._fluxMean) * meanAlpha;
        if (combinedFlux > this._fluxPeak) {
            this._fluxPeak += (combinedFlux - this._fluxPeak) * (1 - Math.exp(-safeDt * 14));
        } else {
            this._fluxPeak += (Math.max(0.08, combinedFlux) - this._fluxPeak) * (1 - Math.exp(-safeDt / 3.2));
        }

        const excess = Math.max(0, combinedFlux - this._fluxMean * 1.28);
        const denom = Math.max(0.06, this._fluxPeak - this._fluxMean);
        const onsetStrength = Math.min(1, excess / denom);

        if (onsetStrength > 0.22 && (this._beatCooldown <= 0 || (onsetStrength > 0.72 && this._beatCooldown < 0.08))) {
            const hit = Math.min(1, 0.38 + onsetStrength * 0.62);
            if (hit > this._lastBeatPulse) this._lastBeatPulse = hit;
            this._beatCooldown = 0.18;
        }

        // Track slow baseline floors so sustained chord pads do not flatten the
        // breath, while letting the floor settle gently during brief rests.
        const floorRise = 1 - Math.exp(-safeDt / 2.4);
        const floorFall = 1 - Math.exp(-safeDt / 0.25);
        this._lowFloor += (lowL - this._lowFloor) * (lowL < this._lowFloor ? floorFall : floorRise);
        this._bodyFloor += (bodyL - this._bodyFloor) * (bodyL < this._bodyFloor ? floorFall : floorRise);
        const lowLift = Math.min(1, Math.max(0, (lowL - this._lowFloor * 0.90) * 2.4));
        const bodyLift = Math.min(1, Math.max(0, (bodyL - this._bodyFloor * 0.92) * 2.8));

        // Keep bass smooth and restrained (~0.15-0.25 baseline, soft-capped at 0.55)
        // with NO beatPulse transient mixed in, so legacy consumers (tree starLight,
        // starHalo, godRayMat, lake warmPool) breathe gently without strobing at 130 BPM.
        // Route the sharp [0, 1] onset transient exclusively through energy.beatPulse.
        const rawBass = 0.15 + lowL * 0.08 + lowLift * 0.36 + bodyLift * 0.48;
        const targetBass = this._softCap(rawBass, 0.44, 0.55);
        const targetMid = this._softCap(bodyL * 0.52 + midL * 0.48, 0.58, 0.82);
        const shimmer = Math.max(highL, airL * 0.92, midL * 0.68);
        const highFluxBoost = Math.min(1, (highF * 1.2 + midF * 0.55 + airF * 0.75) * 1.2);
        const targetHigh = this._softCap(shimmer * 0.58 + highFluxBoost * 0.28, 0.50, 0.72);

        const bassAlpha = 1 - Math.exp(-safeDt * (targetBass > this.energy.bass ? 7.5 : 3.6));
        const midAlpha = 1 - Math.exp(-safeDt * (targetMid > this.energy.mid ? 9.5 : 4.2));
        const highAlpha = 1 - Math.exp(-safeDt * (targetHigh > this.energy.high ? 10.5 : 4.6));

        this.energy.bass = Math.max(0, Math.min(0.55, this.energy.bass + (targetBass - this.energy.bass) * bassAlpha));
        this.energy.mid = Math.max(0, Math.min(1, this.energy.mid + (targetMid - this.energy.mid) * midAlpha));
        this.energy.high = Math.max(0, Math.min(1, this.energy.high + (targetHigh - this.energy.high) * highAlpha));
        this.energy.beatPulse = Math.max(0, Math.min(1, this._lastBeatPulse));
        this.energy.overall = Math.max(0, Math.min(1, this.energy.bass * 0.45 + this.energy.mid * 0.35 + this.energy.high * 0.20));
        return this.energy;
    }
}
