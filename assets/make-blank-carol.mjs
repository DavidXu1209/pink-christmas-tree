import fs from 'node:fs';

const sampleRate = 22050;
const duration = 36;
const length = sampleRate * duration;
const mix = new Float32Array(length);

function addBell(start, freq, amp, decay) {
    const n = Math.floor(decay * 4 * sampleRate);
    for (let i = 0; i < n; i++) {
        const idx = start + i;
        if (idx >= length) break;
        const t = i / sampleRate;
        const env = Math.exp(-t / decay);
        mix[idx] += amp * env * (
            Math.sin(2 * Math.PI * freq * t)
            + 0.18 * Math.sin(2 * Math.PI * freq * 2.01 * t) * Math.exp(-t / (decay * 0.35))
        );
    }
}

function addPad(start, freq, amp, seconds) {
    const n = Math.floor(seconds * sampleRate);
    const attack = Math.floor(0.18 * sampleRate);
    const release = Math.floor(0.35 * sampleRate);
    for (let i = 0; i < n; i++) {
        const idx = start + i;
        if (idx >= length) break;
        const t = i / sampleRate;
        let env = 1;
        if (i < attack) env = i / attack;
        else if (i > n - release) env = (n - i) / release;
        mix[idx] += amp * env * Math.sin(2 * Math.PI * freq * t);
    }
}

const beat = sampleRate * 0.5;
const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77];
const melody = [0, 2, 4, 2, 5, 4, 2, 1, 0, 4, 6, 4, 2, 5, 4, 0, 1, 2, 4, 5, 4, 2, 1, 0];
const chords = [
    [261.63, 329.63, 392.0],
    [293.66, 369.99, 440.0],
    [246.94, 311.13, 392.0],
    [261.63, 329.63, 392.0]
];

for (let bar = 0; bar < 6; bar++) {
    const chord = chords[bar % chords.length];
    const barStart = Math.floor(bar * 8 * beat);
    chord.forEach((freq) => addPad(barStart, freq, 0.045, 4.05));
    for (let step = 0; step < 8; step++) {
        const degree = melody[(bar * 4 + Math.floor(step / 2)) % melody.length];
        const freq = notes[degree] * (step % 4 === 3 ? 2 : 1);
        addBell(barStart + Math.floor(step * beat), freq, step % 2 === 0 ? 0.16 : 0.09, 0.85);
    }
}

let peak = 0;
for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(mix[i]));
const gain = peak > 0 ? 0.72 / peak : 1;
const fade = Math.floor(0.08 * sampleRate);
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
