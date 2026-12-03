import fs from 'node:fs';

// Original music-box performance of Jingle Bells.
// The 1857 melody is in the public domain; this recording is generated here.
const sampleRate = 22050;
const quarter = 0.46;
const duration = 34;
const length = Math.floor(sampleRate * duration);
const mix = new Float32Array(length);

function addBell(startSample, freq, amp, seconds) {
    const n = Math.floor(seconds * sampleRate);
    for (let i = 0; i < n; i++) {
        const idx = startSample + i;
        if (idx < 0 || idx >= length) continue;
        const t = i / sampleRate;
        const env = Math.exp(-t / (seconds * 0.42));
        mix[idx] += amp * env * (
            Math.sin(2 * Math.PI * freq * t)
            + 0.22 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t / (seconds * 0.22))
        );
    }
}

function addPad(startSample, freq, amp, seconds) {
    const n = Math.floor(seconds * sampleRate);
    const attack = Math.floor(0.06 * sampleRate);
    const release = Math.floor(0.2 * sampleRate);
    for (let i = 0; i < n; i++) {
        const idx = startSample + i;
        if (idx >= length) break;
        const t = i / sampleRate;
        let env = 1;
        if (i < attack) env = i / attack;
        else if (i > n - release) env = Math.max(0, (n - i) / release);
        mix[idx] += amp * env * Math.sin(2 * Math.PI * freq * t);
    }
}

const at = (beats) => Math.floor(beats * quarter * sampleRate);
const E = 659.25;
const F = 698.46;
const G = 783.99;
const C = 523.25;
const D = 587.33;

function note(beats, freq, dur, amp = 0.2) {
    addBell(at(beats), freq, amp, dur * quarter * 1.35);
}

function chord(beats, freqs, seconds) {
    freqs.forEach((freq) => addPad(at(beats), freq, 0.04, seconds));
}

function sleigh(beats) {
    addBell(at(beats), 1567.98, 0.035, 0.07);
    addBell(at(beats) + Math.floor(0.045 * sampleRate), 1975.53, 0.028, 0.06);
}

// Chorus, twice, so the tune is obvious on a loop.
for (const origin of [0, 36]) {
    chord(origin + 0, [261.63, 329.63, 392.0], 3.6);
    chord(origin + 8, [261.63, 329.63, 392.0], 3.6);
    chord(origin + 16, [174.61, 220.0, 261.63], 3.6);
    chord(origin + 24, [196.0, 246.94, 293.66], 1.8);
    chord(origin + 28, [196.0, 246.94, 392.0], 1.6);

    note(origin + 0, E, 1);
    note(origin + 1, E, 1, 0.16);
    note(origin + 2, E, 2, 0.22);
    note(origin + 4, E, 1);
    note(origin + 5, E, 1, 0.16);
    note(origin + 6, E, 2, 0.22);
    note(origin + 8, E, 1);
    note(origin + 9, G, 1, 0.18);
    note(origin + 10, C, 1, 0.16);
    note(origin + 11, D, 1, 0.16);
    note(origin + 12, E, 4, 0.24);

    note(origin + 16, F, 1, 0.18);
    note(origin + 17, F, 1, 0.15);
    note(origin + 18, F, 1, 0.15);
    note(origin + 19, F, 1, 0.15);
    note(origin + 20, F, 1, 0.18);
    note(origin + 21, E, 1, 0.16);
    note(origin + 22, E, 1, 0.14);
    note(origin + 23, E, 1, 0.14);
    note(origin + 24, E, 1, 0.16);
    note(origin + 25, D, 1, 0.14);
    note(origin + 26, D, 1, 0.14);
    note(origin + 27, E, 1, 0.16);
    note(origin + 28, D, 2, 0.2);
    note(origin + 30, G, 2, 0.2);
}

for (let beat = 0; beat < 68; beat += 1) sleigh(beat);

let peak = 0;
for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(mix[i]));
const gain = peak > 0 ? 0.78 / peak : 1;
const fade = Math.floor(0.04 * sampleRate);
const pcm = Buffer.alloc(length * 2);
for (let i = 0; i < length; i++) {
    let s = mix[i] * gain;
    if (i < fade) s *= i / fade;
    if (i > length - fade) s *= (length - i) / fade;
    const v = Math.max(-1, Math.min(1, s));
    pcm.writeInt16LE((v * 32767) | 0, i * 2);
}

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + pcm.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(sampleRate, 24);
header.writeUInt32LE(sampleRate * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(new URL('./blank-carol.wav', import.meta.url), Buffer.concat([header, pcm]));
console.log('wrote blank-carol.wav', ((36 + pcm.length) / 1024 / 1024).toFixed(2), 'MB');
