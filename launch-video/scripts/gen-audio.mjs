// Synthesises the AudioShield launch video's soundtrack, locked to src/timeline.json.
// 120 BPM, one beat = 15 frames at 30 fps, so every scene cut lands on a beat.
// Everything is generated in code (no samples), deterministic, mono 48 kHz.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tl = JSON.parse(readFileSync(join(root, "src", "timeline.json"), "utf8"));
const SR = 48000;
const FPS = tl.fps;
const DUR = tl.total / FPS;
const N = Math.ceil(SR * DUR);
const out = new Float32Array(N);
const sec = f => f / FPS;
const BEAT = 0.5;
const BAR = 4 * BEAT;

const add = (start, dur, fn) => {
  const s0 = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  for (let i = 0; i < n; i++) {
    const k = s0 + i;
    if (k >= 0 && k < N) out[k] += fn(i / SR, i / n);
  }
};
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

/* ------------------------------------------------------------ instruments */
const kick = (t, g = 0.75) =>
  add(t, 0.32, (ts, p) => Math.sin(2 * Math.PI * (120 - 75 * Math.min(1, ts * 10)) * ts) * Math.exp(-p * 6) * g);
const hat = (t, g = 0.07) => add(t, 0.05, (ts, p) => rnd() * 2 * Math.exp(-p * 9) * g);
const bass = (t, f, d = 0.22, g = 0.26) =>
  add(t, d, (ts, p) => {
    const env = Math.min(1, ts * 120) * Math.exp(-p * 3.5);
    return (Math.sin(2 * Math.PI * f * ts) + Math.sin(2 * Math.PI * 2 * f * ts) * 0.25) * env * g;
  });
// Soft marimba-like pluck: fundamental + quiet 4th harmonic, quick decay, tiny click.
const pluck = (t, f, g = 0.22, d = 0.7) =>
  add(t, d, (ts, p) => {
    const env = Math.min(1, ts * 400) * Math.exp(-ts * 7);
    return (Math.sin(2 * Math.PI * f * ts) + 0.18 * Math.sin(2 * Math.PI * 4 * f * ts) * Math.exp(-ts * 30)) * env * g;
  });
const tick = (t, g = 0.08) => add(t, 0.02, (ts, p) => Math.sin(2 * Math.PI * 2600 * ts) * (1 - p) * g);
// Soft air swoosh: noise through two cascaded low-pass filters that never open
// past a low cutoff (no bright hiss), a smooth bell envelope, plus a gentle
// falling sine underneath so it reads as motion rather than a tear.
const whoosh = (t, d, g = 0.1) => {
  let a1 = 0, a2 = 0;
  add(t, d, (ts, p) => {
    const k = 0.012 + 0.028 * Math.sin(Math.PI * p); // cutoff stays low
    a1 += k * (rnd() * 2 - a1);
    a2 += k * (a1 - a2);
    const env = Math.sin(Math.PI * p) ** 2;
    const tone = Math.sin(2 * Math.PI * (420 - 260 * p) * ts) * 0.08;
    return (a2 * 6 + tone) * env * g;
  });
};
// Bass hit on the cut: a rounded sub thump only (no noise crack).
const impact = (t, g = 0.5) =>
  add(t, 0.8, (ts, p) => Math.sin(2 * Math.PI * (62 - 18 * Math.min(1, ts * 3)) * ts) * Math.min(1, ts * 200) * Math.exp(-p * 5) * g);

/* ------------------------------------------------------------------ music */
// Dm - Bb - F - C, one chord per bar.
const CHORDS = [
  { pad: [57, 62, 65], root: 38 }, // D minor
  { pad: [58, 62, 65], root: 34 }, // Bb
  { pad: [57, 60, 65], root: 41 }, // F
  { pad: [55, 60, 64], root: 36 }, // C
];
const chordAt = t => CHORDS[Math.floor(t / BAR) % CHORDS.length];

for (let b = 0; b * BAR < DUR; b++) {
  const c = CHORDS[b % CHORDS.length];
  add(b * BAR - 0.15, BAR + 0.3, (ts, p) => {
    const env = Math.min(1, ts / 0.35) * Math.min(1, (BAR + 0.3 - ts) / 0.35);
    let s = 0;
    for (const m of c.pad) {
      const f = hz(m);
      s += Math.sin(2 * Math.PI * f * ts) + Math.sin(2 * Math.PI * f * 1.004 * ts) * 0.7 + Math.sin(2 * Math.PI * f * 0.5 * ts) * 0.3;
    }
    return s * env * 0.03;
  });
}

const sc = tl.scenes;
const grooveFrom = sec(sc.problem.from);
const grooveTo = sec(sc.outro.from);
for (let t = grooveFrom; t < grooveTo - 0.01; t += BEAT) kick(t);
for (let t = sec(sc.home.from); t < grooveTo - 0.01; t += BEAT) hat(t + BEAT / 2);
for (let t = grooveFrom; t < grooveTo - 0.01; t += BEAT / 2) {
  const c = chordAt(t);
  const step = Math.round((t - grooveFrom) / (BEAT / 2)) % 4;
  bass(t, hz(c.root + (step === 3 ? 12 : 0)));
}
// Light arpeggio under the screen recordings.
for (let t = sec(sc.home.from); t < sec(sc.numbers.from) - 0.01; t += BEAT) {
  const c = chordAt(t);
  const i = Math.round(t / BEAT) % 3;
  pluck(t, hz(c.pad[i] + 12), 0.07, 0.45);
}
for (let t = sec(sc.outro.from); t < sec(sc.outro.from) + 2.1; t += BAR / 2) kick(t, 0.6);

/* -------------------------------------------------------------------- sfx */
const PENTA = [62, 65, 67, 69, 72, 74, 77, 79]; // D minor pentatonic, rising
const stab = (t, notes = [62, 65, 69, 74]) => {
  for (const m of notes) pluck(t, hz(m), 0.17, 1.6);
  add(t, 0.6, (ts, p) => Math.sin(2 * Math.PI * hz(86) * ts) * Math.exp(-ts * 6) * 0.05);
};
// Hook: soft blips as the meter wakes, a chord as the question lands.
for (let i = 0; i < 4; i++) pluck(sec(6 + i * 4), hz(PENTA[i]), 0.08, 0.35);
stab(sec(sc.hook.from + 30));
// Problem lines.
tl.problemLines.forEach((f, i) => pluck(sec(sc.problem.from + f + 4), hz([69, 72, 74][i]), 0.13, 0.5));
// Reveal: the five logo bars rise (centre first), then the word mark.
[2, 1, 3, 0, 4].forEach((bar, order) => pluck(sec(sc.reveal.from + tl.reveal.barsAt + order * tl.reveal.barStagger + 3), hz(PENTA[3 + order]), 0.15, 0.6));
stab(sec(sc.reveal.from + tl.reveal.wordAt), [62, 69, 74, 77]);
// Wipes and scene entries.
for (const w of tl.wipes) {
  whoosh(sec(w) - 0.45, 0.7, 0.22);
  impact(sec(w));
}
for (const k of ["fake", "genuine"]) whoosh(sec(sc[k].from) - 0.25, 0.45, 0.05);
// Counter ticks while the numbers count up.
const nm = tl.numbers;
for (let f = nm.countFrom; f < nm.countFrom + nm.countFrames + nm.stagger; f += 3) tick(sec(sc.numbers.from + f));
// Riser into the outro, final chord as the logo lands.
add(sec(sc.outro.from) - 2, 2, (ts, p) => rnd() * 2 * p ** 2.2 * 0.14);
stab(sec(sc.outro.from + 4));

/* ----------------------------------------------------------- master + wav */
const fadeIn = 0.4;
const fadeOut = 2.5;
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  out[i] *= Math.min(1, t / fadeIn) * Math.min(1, (DUR - t) / fadeOut);
  out[i] = Math.tanh(out[i] * 1.1); // gentle soft clip
  peak = Math.max(peak, Math.abs(out[i]));
}
const g = 0.89 / peak;
const buf = Buffer.alloc(44 + N * 2);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + N * 2, 4);
buf.write("WAVE", 8);
buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(1, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * g)) * 32767), 44 + i * 2);
const dir = join(root, "public", "audio");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "raw.wav"), buf);
console.log(`raw.wav ${DUR.toFixed(2)}s, peak before gain ${peak.toFixed(2)}`);
