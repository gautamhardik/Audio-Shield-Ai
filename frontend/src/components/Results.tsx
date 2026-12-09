import { Pause, Play, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { DetectResult } from "../lib/api";
import { formatBytes, formatSeconds } from "../lib/audio";
import CountUp from "./CountUp";
import SpectralTerrain from "./SpectralTerrain";

interface Props {
  result: DetectResult;
  audioUrl: string;
  spectrum: Float32Array | null;
  onReset: () => void;
}

const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`;

/** Colour for a decision score: green below the decision line, orange above, stronger further from it. */
const scoreColor = (s: number) => {
  const strength = Math.min(1, Math.abs(s - 0.5) * 2);
  const alpha = (0.28 + strength * 0.72).toFixed(2);
  return s >= 0.5 ? `rgba(228, 87, 46, ${alpha})` : `rgba(47, 158, 119, ${alpha})`;
};

export default function Results({ result, audioUrl, spectrum, onReset }: Props) {
  const fake = result.verdict === "fake";
  const accent = fake ? "#E4572E" : "#2F9E77";
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const analysed = result.audio.analysed_seconds;

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    let raf = 0;
    const tick = () => {
      setTime(el.currentTime);
      raf = requestAnimationFrame(tick);
    };
    const onPlay = () => {
      setPlaying(true);
      raf = requestAnimationFrame(tick);
    };
    const onPause = () => {
      setPlaying(false);
      cancelAnimationFrame(raf);
      setTime(el.currentTime);
    };
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onPause);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onPause);
    };
  }, [audioUrl]);

  const progress = playing || time > 0 ? Math.min(1, time / analysed) : null;

  return (
    <motion.section
      className="results"
      style={{ ["--accent" as string]: accent }}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <p className="sr-only" aria-live="polite">
        {`${fake ? "Likely synthetic" : "Likely genuine"}, decision score ${pct(result.confidence)}.`}
      </p>
      <audio ref={audio} src={audioUrl} preload="auto" />

      <div className="results-grid">
        <VerdictCard result={result} />

        <div className="card card-dark spectrum-card">
          <div className="card-head">
            <span className="eyebrow light">Spectrogram · 60 Hz–8 kHz</span>
            <span className="mono dim">{formatSeconds(analysed)}</span>
          </div>
          {spectrum ? (
            <SpectralTerrain data={spectrum} accent={accent} progress={progress} label="3D spectrogram of the clip" />
          ) : (
            <div className="terrain terrain-empty">This browser could not decode the file for the 3D view.</div>
          )}
          <p className="card-foot">
            Time runs front to back, pitch left to right, loudness upward. Drawn in your browser; the verdict comes from the model.
          </p>
        </div>
      </div>

      <div className="card wave-card">
        <div className="card-head">
          <div className="wave-title">
            <button
              className="play"
              onClick={() => (playing ? audio.current?.pause() : audio.current?.play())}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            </button>
            <div>
              <strong className="file-name">{result.audio.filename}</strong>
              <span className="mono dim">
                {formatSeconds(time)} / {formatSeconds(analysed)}
              </span>
            </div>
          </div>
          <span className="eyebrow">Segment scores</span>
        </div>
        <Waveform
          result={result}
          time={time}
          onSeek={(t) => {
            if (audio.current) {
              audio.current.currentTime = t;
              setTime(t);
            }
          }}
        />
        <div className="segments">
          {result.segments.map((s, i) => (
            <motion.div
              key={i}
              className={`segment ${s.above_threshold ? "hot" : ""}`}
              title={`Fake probability ${pct(s.fake_probability, 2)}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.05 }}
            >
              <span className="mono">
                {s.start.toFixed(1)}–{s.end.toFixed(1)} s
              </span>
              <span className="seg-bar">
                <span style={{ width: pct(s.decision_score), background: scoreColor(s.decision_score) }} />
              </span>
              <span className="num">{pct(s.decision_score, 0)}</span>
            </motion.div>
          ))}
        </div>
        <p className="card-foot dark-text">
          Each 2 s window is scored on its own: orange leans synthetic, green leans genuine. Windows are shorter than the clips the model
          learned from, so a single window can cross the line in genuine speech. Only the whole-clip verdict counts.
        </p>
      </div>

      <div className="stats">
        <Stat label="Length" value={formatSeconds(result.audio.duration_seconds)} sub={result.audio.truncated ? `first ${formatSeconds(analysed)} analysed` : "all analysed"} />
        <Stat label="Source" value={`${(result.audio.sample_rate / 1000).toFixed(1)} kHz`} sub={`${result.audio.channels === 1 ? "mono" : `${result.audio.channels} channels`} · ${result.audio.format} · ${formatBytes(result.audio.size_bytes)}`} />
        <Stat label="Level" value={`${result.signal.peak_dbfs} dBFS`} sub={`peak · RMS ${result.signal.rms_dbfs} dBFS`} />
        <Stat label="Active audio" value={pct(result.signal.active_fraction, 0)} sub={result.signal.clipped_fraction > 0.001 ? `${pct(result.signal.clipped_fraction)} clipped` : "no clipping"} />
        <Stat label="Model time" value={`${result.inference_seconds.toFixed(2)} s`} sub={`${result.windows_scored} window${result.windows_scored > 1 ? "s" : ""} for the verdict`} />
      </div>

      <div className="results-actions">
        <button className="btn btn-dark" onClick={onReset}>
          <RotateCcw size={16} /> Check another clip
        </button>
      </div>
    </motion.section>
  );
}

function VerdictCard({ result }: { result: DetectResult }) {
  const fake = result.verdict === "fake";
  const score = result.decision_score;
  const angle = (score - 0.5) * 180;
  // Start at the far left and swing to the score once mounted.
  const [needle, setNeedle] = useState(-90);
  useEffect(() => {
    const id = requestAnimationFrame(() => setNeedle(angle));
    return () => cancelAnimationFrame(id);
  }, [angle]);
  const R = 88;
  const arc = (from: number, to: number) => {
    const a = Math.PI * (1 - from);
    const b = Math.PI * (1 - to);
    return `M ${110 + R * Math.cos(a)} ${110 - R * Math.sin(a)} A ${R} ${R} 0 0 1 ${110 + R * Math.cos(b)} ${110 - R * Math.sin(b)}`;
  };

  return (
    <motion.div
      className={`card verdict-card ${fake ? "is-fake" : "is-real"}`}
      initial={{ scale: 0.94, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 220, damping: 18 }}
    >
      <span className="verdict-pulse" aria-hidden="true" />
      <div className="card-head">
        <span className="eyebrow">Verdict</span>
        <span className={`tag tag-${result.verdict}`}>{fake ? "Synthetic" : "Genuine"}</span>
      </div>

      <svg viewBox="0 0 220 128" className="gauge" role="img" aria-label={`Decision score ${pct(score)}`}>
        <path d={arc(0, 0.497)} className="gauge-real" />
        <path d={arc(0.503, 1)} className="gauge-fake" />
        {Array.from({ length: 21 }, (_, i) => {
          const a = Math.PI * (1 - i / 20);
          const r1 = i % 5 === 0 ? 70 : 74;
          return (
            <line
              key={i}
              x1={110 + r1 * Math.cos(a)}
              y1={110 - r1 * Math.sin(a)}
              x2={110 + 78 * Math.cos(a)}
              y2={110 - 78 * Math.sin(a)}
              className="gauge-tick"
            />
          );
        })}
        <line x1="110" y1="12" x2="110" y2="30" className="gauge-threshold" />
        <g className="needle" style={{ transform: `rotate(${needle}deg)` }}>
          <line x1="110" y1="110" x2="110" y2="34" className="gauge-needle" />
        </g>
        <circle cx="110" cy="110" r="7" className="gauge-hub" />
      </svg>

      <motion.h3 className={`verdict-word ${fake ? "glitch" : ""}`} data-text={fake ? "Likely synthetic" : "Likely genuine"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        {fake ? "Likely synthetic" : "Likely genuine"}
      </motion.h3>
      <p className="verdict-sub">
        <strong className="num">
          <CountUp value={pct(result.confidence)} />
        </strong>{" "}
        decision score towards this verdict
      </p>

      {result.signal.warnings.length > 0 && (
        <p className="warning">
          {result.signal.warnings.includes("quiet")
            ? "This recording is very quiet. The model was trained on normally levelled speech, so treat this result with extra caution."
            : "This file has samples above full scale. The model was not trained on such audio, so treat this result with extra caution."}
        </p>
      )}

      <dl className="verdict-nums">
        <div>
          <dt>Fake probability</dt>
          <dd className="num">{pct(result.fake_probability, 2)}</dd>
        </div>
        <div>
          <dt>Threshold</dt>
          <dd className="num">{pct(result.threshold, 2)}</dd>
        </div>
      </dl>
      <p className="card-foot dark-text">
        The middle mark is the decision line ({pct(result.threshold, 1)} fake probability). This is a model score, not a calibrated
        chance.
      </p>
    </motion.div>
  );
}

function Waveform({ result, time, onSeek }: { result: DetectResult; time: number; onSeek: (t: number) => void }) {
  const env = result.signal.envelope;
  const dur = result.audio.analysed_seconds;
  const heat = useMemo(
    () =>
      env.map((_, i) => {
        const t = ((i + 0.5) / env.length) * dur;
        const covering = result.segments.filter((s) => t >= s.start && t <= s.end);
        return covering.length ? Math.max(...covering.map((s) => s.decision_score)) : result.decision_score;
      }),
    [env, dur, result],
  );
  const played = time / dur;
  const W = 960;
  const H = 120;
  const bw = W / env.length;

  return (
    <svg
      viewBox={`0 0 ${W} ${H + 22}`}
      className="waveform"
      preserveAspectRatio="none"
      onClick={(e) => {
        const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        onSeek(((e.clientX - rect.left) / rect.width) * dur);
      }}
      role="slider"
      tabIndex={0}
      aria-label="Playback position; segment scores shown below the waveform"
      aria-valuemin={0}
      aria-valuemax={Math.round(dur * 10) / 10}
      aria-valuenow={Math.round(time * 10) / 10}
      aria-valuetext={`${time.toFixed(1)} of ${dur.toFixed(1)} seconds`}
      onKeyDown={(e) => {
        const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
        if (step) {
          e.preventDefault();
          onSeek(Math.min(dur, Math.max(0, time + step)));
        } else if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          onSeek(e.key === "Home" ? 0 : dur);
        }
      }}
    >
      {env.map((v, i) => {
        const h = Math.max(2, v * (H - 8));
        const isPlayed = (i + 0.5) / env.length <= played;
        return (
          <motion.rect
            key={i}
            x={i * bw + bw * 0.18}
            width={bw * 0.64}
            rx={bw * 0.3}
            initial={{ height: 2, y: H / 2 - 1 }}
            animate={{ height: h, y: H / 2 - h / 2 }}
            transition={{ delay: i * 0.004, duration: 0.4 }}
            className={isPlayed ? "wf-bar played" : "wf-bar"}
          />
        );
      })}
      {heat.map((s, i) => (
        <rect
          key={`h${i}`}
          x={i * bw}
          y={H + 10}
          width={bw + 0.5}
          height={7}
          className="heat"
          style={{ fill: scoreColor(s) }}
        />
      ))}
      <line x1={played * W} x2={played * W} y1={0} y2={H + 18} className="playhead" />
    </svg>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="stat" data-tilt="8">
      <span className="eyebrow">{label}</span>
      <strong>
        <CountUp value={value} duration={0.9} />
      </strong>
      <span className="stat-sub">{sub}</span>
    </div>
  );
}
