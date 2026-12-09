/** Browser-side audio helpers: decoding, a log-frequency spectrogram for the
 *  3D view, and WAV encoding for microphone recordings. Nothing here affects
 *  the verdict, which comes from the server. */

export const SPEC_ROWS = 56; // time slices
export const SPEC_COLS = 96; // frequency bands

let ctx: AudioContext | null = null;
function audioContext(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

export async function decodeFile(file: Blob): Promise<AudioBuffer> {
  const data = await file.arrayBuffer();
  return audioContext().decodeAudioData(data);
}

function mono(buffer: AudioBuffer, maxSeconds = 30): Float32Array {
  const n = Math.min(buffer.length, Math.floor(maxSeconds * buffer.sampleRate));
  const out = new Float32Array(n);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) out[i] += ch[i] / buffer.numberOfChannels;
  }
  return out;
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Spectrogram as SPEC_ROWS × SPEC_COLS values in 0..1 (log frequency, dB scaled). */
export function spectrogram(buffer: AudioBuffer, maxSeconds = 30): Float32Array {
  const x = mono(buffer, maxSeconds);
  const sr = buffer.sampleRate;
  const size = 2048;
  const out = new Float32Array(SPEC_ROWS * SPEC_COLS);
  const window = new Float64Array(size).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
  const fMin = 60;
  const fMax = Math.min(8000, sr / 2);
  const edges = Array.from({ length: SPEC_COLS + 1 }, (_, i) => fMin * (fMax / fMin) ** (i / SPEC_COLS));
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  let max = -Infinity;

  for (let r = 0; r < SPEC_ROWS; r++) {
    const start = Math.floor(((x.length - size) * r) / Math.max(1, SPEC_ROWS - 1));
    for (let i = 0; i < size; i++) {
      re[i] = (x[start + i] ?? 0) * window[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let c = 0; c < SPEC_COLS; c++) {
      const lo = Math.max(1, Math.floor((edges[c] / sr) * size));
      const hi = Math.max(lo + 1, Math.floor((edges[c + 1] / sr) * size));
      let p = 0;
      for (let k = lo; k < hi; k++) p += re[k] * re[k] + im[k] * im[k];
      const db = 10 * Math.log10(p / (hi - lo) + 1e-12);
      out[r * SPEC_COLS + c] = db;
      if (db > max) max = db;
    }
  }
  const floor = max - 70;
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, (out[i] - floor) / 70);
  return out;
}

/** Mono 16-bit PCM WAV at the given rate (resampled with an OfflineAudioContext). */
export async function toWav(buffer: AudioBuffer, rate = 16000): Promise<Blob> {
  const length = Math.ceil(buffer.duration * rate);
  const offline = new OfflineAudioContext(1, length, rate);
  const src = offline.createBufferSource();
  src.buffer = buffer;
  src.connect(offline.destination);
  src.start();
  const rendered = await offline.startRendering();
  const pcm = rendered.getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (o: number, s: string) => [...s].forEach((ch, i) => view.setUint8(o + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([view], { type: "audio/wav" });
}

export function formatSeconds(s: number): string {
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}

export function formatBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}
