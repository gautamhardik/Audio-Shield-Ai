// Synthesises the Vocto launch video's soundtrack, locked to src/timeline.json (times in seconds).
// A slow, warm groove: 84 BPM, Fmaj7 - Em7 - Dm7 - Cmaj7, soft pads, mellow electric-piano chords,
// round sub bass and light brushed drums. Effects are soft air and swells (no bells or chimes).
// The two sample clips, as heard playing in the screen recording (public/audio/play-*.wav,
// made by cut-clips.sh), are mixed in at their exact times and the music ducks under them.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tl = JSON.parse(readFileSync(join(root, "src", "timeline.json"), "utf8"));
const SR = 48000;
const DUR = tl.total + 0.2;
const N = Math.ceil(SR * DUR);
const TAU = Math.PI * 2;

const bus = () => [new Float32Array(N), new Float32Array(N)];
const music = bus();
const sfx = bus();
const voice = bus();
const verb = bus();

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Adds fn(t, p) to a bus with equal-power pan (-1..1) and a reverb send. */
const add = (target, start, dur, fn, pan = 0, send = 0) => {
  const s0 = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    const v = fn(i / SR, i / n);
    target[0][k] += v * gl;
    target[1][k] += v * gr;
    if (send) {
      verb[0][k] += v * gl * send;
      verb[1][k] += v * gr * send;
    }
  }
};

/** One-pole low-pass, for softening noise. */
const lp1 = () => {
  let y = 0;
  return (x, fc) => (y += (1 - Math.exp((-TAU * fc) / SR)) * (x - y));
};
/** State-variable filter (band/high/low-pass outputs). */
const svf = () => {
  let lp = 0,
    bp = 0;
  return (x, f, q = 0.7) => {
    const g = 2 * Math.sin((Math.PI * Math.min(f, SR / 6)) / SR);
    const hp = x - lp - q * bp;
    bp += g * hp;
    lp += g * bp;
    return { lp, bp, hp };
  };
};

/* ------------------------------------------------------------ instruments */
// Warm pad: detuned harmonic stacks with a steep roll-off, slow swell, wide stereo.
const pad = (t, d, notes, g = 0.04, bright = 6, attack = 1.2) => {
  notes.forEach((m, j) => {
    const f = hz(m);
    for (const [det, pan] of [
      [-0.0035, -0.7],
      [0.0035, 0.7],
      [0, 0],
    ]) {
      add(
        music,
        t,
        d,
        (ts) => {
          const env = Math.min(1, ts / attack) * Math.min(1, (d - ts) / 1.2);
          const open = 0.6 + 0.4 * Math.sin(TAU * 0.11 * ts + j);
          let s = 0;
          for (let h = 1; h <= bright; h++) s += (Math.sin(TAU * f * (1 + det) * h * ts + j * 1.3 + h) / h ** 1.7) * (h === 1 ? 1 : open);
          return s * env * g * (det === 0 ? 0.6 : 1);
        },
        pan,
        0.3,
      );
    }
  });
};

// Mellow electric piano: harmonic partials only (no inharmonic ring), soft attack, quick roll-off of the upper partials.
const keys = (t, notes, g = 0.05, d = 2.2) =>
  notes.forEach((m, j) => {
    const f = hz(m);
    const pan = (j / Math.max(1, notes.length - 1) - 0.5) * 0.6;
    add(
      music,
      t + j * 0.012,
      d,
      (ts) => {
        const env = Math.min(1, ts / 0.012) * Math.exp(-ts * 1.6);
        const tone = Math.sin(TAU * f * ts) + 0.28 * Math.exp(-ts * 5) * Math.sin(TAU * 2 * f * ts) + 0.08 * Math.exp(-ts * 9) * Math.sin(TAU * 3 * f * ts);
        const trem = 1 + 0.08 * Math.sin(TAU * 4.5 * ts);
        return tone * env * trem * g;
      },
      pan,
      0.35,
    );
  });

const kick = (t, g = 0.55) =>
  add(music, t, 0.5, (ts) => {
    const f = 46 + 60 * Math.exp(-ts * 22);
    return Math.sin(TAU * f * ts) * Math.exp(-ts * 7) * Math.min(1, ts * 400) * g;
  });

// Soft brushed snare: low-passed noise with a gentle body.
const snare = (t, g = 0.12) => {
  const f1 = svf();
  add(
    music,
    t,
    0.32,
    (ts) => {
      const n = f1(rnd(), 2200, 0.9).bp * Math.exp(-ts * 14);
      const body = Math.sin(TAU * 190 * ts) * Math.exp(-ts * 30) * 0.4;
      return (n * 1.6 + body) * g;
    },
    0.08,
    0.25,
  );
};

const hat = (t, g = 0.018, pan = 0.25) => {
  const f1 = svf();
  const soft = lp1();
  add(music, t, 0.09, (ts) => soft(f1(rnd(), 7500, 0.7).hp, 9000) * Math.exp(-ts * 55) * g, pan);
};

const bass = (t, m, d, g = 0.26) =>
  add(music, t, d, (ts, p) => {
    const f = hz(m);
    const env = Math.min(1, ts / 0.02) * (p < 0.85 ? 1 : (1 - p) / 0.15);
    return (Math.sin(TAU * f * ts) + 0.18 * Math.sin(TAU * 2 * f * ts)) * env * g;
  });

/* ----------------------------------------------------------------- music */
const BEAT = 60 / tl.bpm;
const BAR = 4 * BEAT;
const CH = [
  { name: "Fmaj7", root: 41, pad: [53, 57, 60, 64], keys: [57, 60, 64, 65] },
  { name: "Em7", root: 40, pad: [52, 55, 59, 62], keys: [55, 59, 62, 64] },
  { name: "Dm7", root: 38, pad: [50, 53, 57, 60], keys: [53, 57, 60, 62] },
  { name: "Cmaj7", root: 36, pad: [48, 52, 55, 59], keys: [52, 55, 59, 60] },
];
const S = tl.scenes;
const GROOVE = S.meet.from; // drums start on the "Meet" hit
const END = S.outro.from;

// Intro: a soft Fmaj7 swell with two gentle chords.
pad(0, S.problem.from + 0.4, CH[0].pad, 0.034, 6, 1.6);
keys(0.6, CH[0].keys, 0.04);
keys(2.4, [57, 60, 64, 67], 0.035);

// Problem: darker A minor drone with a slow, soft heartbeat.
pad(S.problem.from - 0.2, S.problem.duration + 0.6, [45, 52, 57, 60], 0.034, 4, 0.8);
bass(S.problem.from, 33, S.problem.duration, 0.12);
for (let t = S.problem.from + 0.15; t < S.meet.from - 0.3; t += 1.1) {
  kick(t, 0.28);
  kick(t + 0.26, 0.18);
}

// Groove from the "Meet" hit to the outro.
for (let bar = 0; GROOVE + bar * BAR < END - 0.05; bar++) {
  const t = GROOVE + bar * BAR;
  const c = CH[bar % 4];
  pad(t, BAR + 1.0, c.pad, 0.026, 5, 0.6);
  keys(t, c.keys, 0.042);
  keys(t + 2.5 * BEAT, c.keys.slice(1), 0.026, 1.4);
  bass(t, c.root, 2.4 * BEAT);
  bass(t + 2.5 * BEAT, c.root + 7, 1.3 * BEAT, 0.18);
  for (let b = 0; b < 4; b++) {
    const bt = t + b * BEAT;
    if (b === 0 || (b === 2 && bar % 2 === 1)) kick(bt);
    if (b === 2 && bar % 2 === 0) kick(bt + BEAT * 0.5, 0.35);
    if (b === 1 || b === 3) snare(bt);
    hat(bt, 0.02, -0.25);
    hat(bt + BEAT * 0.56, 0.013, 0.3); // swung off-beat
  }
}

// Outro: Cmaj7 resolving to Fmaj7, ringing out.
pad(END, 3.2, CH[3].pad, 0.032, 6, 0.4);
keys(END + 0.05, CH[3].keys, 0.045, 3);
bass(END, 36, 3.0, 0.18);
pad(END + 2.9, tl.total - END - 2.9, [53, 57, 60, 64, 69], 0.034, 6, 0.8);
keys(END + 2.9, [57, 60, 64, 65, 69], 0.04, 4);
bass(END + 2.9, 41, 4, 0.16);

/* ------------------------------------------------------------------ sfx */
const airNoise = (t, d, f0, f1, g, panFrom = 0, panTo = 0) => {
  const flt = svf();
  const n = Math.floor(d * SR);
  const s0 = Math.floor(t * SR);
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    const env = Math.sin(Math.PI * Math.min(1, p * 1.15)) ** 2;
    const v = flt(rnd(), f0 + (f1 - f0) * p * p, 0.55).bp * env * g;
    const pan = panFrom + (panTo - panFrom) * p;
    sfx[0][k] += v * Math.cos(((pan + 1) * Math.PI) / 4);
    sfx[1][k] += v * Math.sin(((pan + 1) * Math.PI) / 4);
    verb[0][k] += v * 0.2;
    verb[1][k] += v * 0.2;
  }
};
const SFX = {
  swell: (t) => {
    pad(t, 2.6, [64, 67, 71, 76], 0.016, 4, 0.9);
    airNoise(t, 1.6, 400, 2400, 0.12);
  },
  pop: (t, e) => {
    const f = 260 * 2 ** ((e.n ?? 0) / 6);
    add(sfx, t, 0.12, (ts) => Math.sin(TAU * f * (1 + 1.2 * Math.min(1, ts * 18)) * ts) * Math.min(1, ts * 600) * Math.exp(-ts * 40) * 0.16, ((e.n ?? 0) - 2) * 0.2, 0.15);
  },
  type: (t) => {
    const t0 = t;
    const text = 19;
    for (let i = 0; i < text; i++) {
      const lp = lp1();
      add(sfx, t0 + i / 14 + Math.abs(rnd()) * 0.01, 0.025, (ts, p) => lp(rnd(), 3500) * (1 - p) * 0.11, rnd() * 0.4);
    }
  },
  air: (t, e) => airNoise(t, e.len ?? 0.6, 300, 3500, 0.2),
  thump: (t, e) => {
    const g = e.g ?? 0.4;
    add(sfx, t, 0.9, (ts) => Math.sin(TAU * (38 + 32 * Math.exp(-ts * 10)) * ts) * Math.exp(-ts * 4) * Math.min(1, ts * 300) * g, 0, 0.3);
  },
  warble: (t) => {
    const lp = lp1();
    add(sfx, t, 0.35, (ts) => {
      const step = Math.floor(ts * 40);
      const f = [180, 240, 150, 300, 200, 260][step % 6];
      return lp(Math.sign(Math.sin(TAU * f * ts)), 1800) * 0.05 * Math.exp(-ts * 3);
    }, 0.5, 0.2);
  },
  settle: (t) => add(sfx, t, 0.4, (ts) => Math.sin(TAU * (70 + 40 * Math.exp(-ts * 18)) * ts) * Math.exp(-ts * 10) * 0.22, 0, 0.1),
  whoosh: (t) => airNoise(t, 0.9, 250, 2600, 0.26, -0.8, 0.8),
  verdictReal: (t) => {
    // A warm major swell under the verdict: soft, no attack transient.
    pad(t, 2.6, [60, 64, 67, 71, 76], 0.022, 5, 0.25);
    airNoise(t - 0.15, 1.2, 1200, 4800, 0.07);
  },
  verdictFake: (t) => {
    // A soft low drop with a short downward-bending minor tone.
    add(sfx, t, 1.3, (ts) => Math.sin(TAU * (62 - 22 * Math.min(1, ts / 0.6)) * ts) * Math.exp(-ts * 2.4) * Math.min(1, ts * 200) * 0.34, 0, 0.25);
    [57, 60, 64].forEach((m, i) =>
      add(sfx, t + 0.02, 1.1, (ts) => {
        const f = hz(m) * (1 - 0.06 * Math.min(1, ts / 0.8));
        let s = 0;
        for (let h = 1; h <= 4; h++) s += Math.sin(TAU * f * h * ts) / h ** 1.8;
        return s * Math.min(1, ts / 0.03) * Math.exp(-ts * 2.6) * 0.03;
      }, (i - 1) * 0.4, 0.4),
    );
  },
};
for (const e of tl.sfx) {
  const fn = SFX[e.type];
  if (!fn) throw new Error(`unknown sfx ${e.type}`);
  fn(e.t, e);
}

/* --------------------------------------------------------------- voices */
const readWav = (file) => {
  const b = readFileSync(join(root, "public", "audio", file));
  let p = 12;
  let fmt = null;
  while (p < b.length) {
    const id = b.toString("ascii", p, p + 4);
    const size = b.readUInt32LE(p + 4);
    if (id === "fmt ") fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === "data") {
      if (!fmt || fmt.bits !== 16 || fmt.sr !== SR) throw new Error(`${file}: need 16-bit ${SR} Hz`);
      const n = size / 2 / fmt.ch;
      const L = new Float32Array(n);
      const R = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        L[i] = b.readInt16LE(p + 8 + i * 2 * fmt.ch) / 32768;
        R[i] = fmt.ch > 1 ? b.readInt16LE(p + 8 + i * 2 * fmt.ch + 2) / 32768 : L[i];
      }
      return [L, R];
    }
    p += 8 + size + (size % 2);
  }
  throw new Error(`${file}: no data chunk`);
};
for (const v of tl.voices ?? []) {
  const [L, R] = readWav(v.file);
  const s0 = Math.floor(v.at * SR);
  for (let i = 0; i < L.length; i++) {
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    voice[0][k] += L[i];
    voice[1][k] += R[i];
  }
}

// Duck: follow the voice level (fast attack, slow release) and pull music and effects down by up to 18 dB.
const duck = new Float32Array(N);
{
  let env = 0;
  const att = Math.exp(-1 / (0.03 * SR));
  const rel = Math.exp(-1 / (0.6 * SR));
  for (let k = 0; k < N; k++) {
    const x = Math.max(Math.abs(voice[0][k]), Math.abs(voice[1][k]));
    env = x > env ? att * env + (1 - att) * x : rel * env + (1 - rel) * x;
    const amt = Math.min(1, env / 0.05); // fully ducked once the voice is clearly present
    duck[k] = 1 - amt * (1 - 0.126); // -18 dB
  }
  // Hold the duck across short gaps between words.
  const hold = Math.floor(0.35 * SR);
  const out = new Float32Array(N);
  let minQ = [];
  for (let k = 0; k < N; k++) {
    while (minQ.length && duck[minQ[minQ.length - 1]] >= duck[k]) minQ.pop();
    minQ.push(k);
    if (minQ[0] <= k - hold) minQ.shift();
    out[k] = duck[minQ[0]];
  }
  let y = 1;
  const sm = 1 - Math.exp(-1 / (0.08 * SR));
  for (let k = 0; k < N; k++) duck[k] = y += sm * (out[k] - y);
}

/* ------------------------------------------------------------- reverb */
const reverb = (x, off) => {
  const out = new Float32Array(N);
  const combs = [1687, 1601, 2053, 2251].map((d) => ({ buf: new Float32Array(d + off), i: 0, fb: 0.82, lp: 0 }));
  const aps = [347, 113].map((d) => ({ buf: new Float32Array(d + off), i: 0 }));
  for (let n = 0; n < N; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.lp += 0.35 * (y - c.lp); // damping: darker tail
      c.buf[c.i] = x[n] + c.lp * c.fb;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    s *= 0.25;
    for (const a of aps) {
      const y = a.buf[a.i];
      const v = -0.5 * s + y;
      a.buf[a.i] = s + 0.5 * y;
      a.i = (a.i + 1) % a.buf.length;
      s = v;
    }
    out[n] = s;
  }
  return out;
};
const vL = reverb(verb[0], 0);
const vR = reverb(verb[1], 31);

/* ------------------------------------------------------------------ mix */
const L = new Float32Array(N);
const R = new Float32Array(N);
const fade = (k) => Math.min(1, Math.max(0, (N - k) / (SR * 1.4)));
for (let k = 0; k < N; k++) {
  const d = duck[k];
  const bed = (ch, v) => (ch * 0.9 + v * 0.45) * d;
  L[k] = Math.tanh(bed(music[0][k], vL[k]) + sfx[0][k] * (0.5 + 0.5 * d) + voice[0][k] * 0.7) * fade(k);
  R[k] = Math.tanh(bed(music[1][k], vR[k]) + sfx[1][k] * (0.5 + 0.5 * d) + voice[1][k] * 0.7) * fade(k);
}

const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(N * 4, 40);
for (let k = 0; k < N; k++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[k])) * 32767), 44 + k * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[k])) * 32767), 46 + k * 4);
}
mkdirSync(join(root, "public", "audio"), { recursive: true });
writeFileSync(join(root, "public", "audio", "raw.wav"), buf);
console.log(`raw.wav ${DUR.toFixed(2)} s, stereo, ${tl.sfx.length} effects, ${(tl.voices ?? []).length} voice clips`);
