import { ArrowRight, ArrowUpRight, AudioLines, BrainCircuit, Gauge, Layers } from "lucide-react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef } from "react";
import CountUp from "./CountUp";
import type { Health } from "../lib/api";
import Logo, { Wordmark } from "./Logo";
import SpectralTerrain from "./SpectralTerrain";

export const REPO_URL = "https://github.com/gautamhardik/Audio-Shield-Ai";

const rise = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

export function Nav({ health }: { health: Health | null | undefined }) {
  const online = health?.status === "ok";
  return (
    <header className="nav">
      <div className="nav-inner">
        <a href="#top" className="nav-logo" aria-label="Vocto home">
          <Logo withMark={false} />
        </a>
        <nav className="nav-links" aria-label="Sections">
          <a href="#analyze">Analyze</a>
          <a href="#how">How it works</a>
          <a href="#model">Accuracy</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub <ArrowUpRight size={14} />
          </a>
        </nav>
        <span className={`status ${health === undefined ? "pending" : online ? "on" : "off"}`}>
          <i />
          {health === undefined ? "Connecting" : online ? "Model online" : "Offline"}
        </span>
      </div>
    </header>
  );
}

export function Hero() {
  const words = ["Hear", "what’s"];
  // As the hero scrolls away, the 3D panel tips back and the copy drifts at its own pace.
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 26, restDelta: 0.001 });
  const panelRotate = useTransform(p, [0, 1], [0, 22]);
  const panelScale = useTransform(p, [0, 1], [1, 0.86]);
  const panelY = useTransform(p, [0, 1], [0, 90]);
  const copyY = useTransform(p, [0, 1], [0, -60]);
  const brandScale = useTransform(p, [0, 0.6], [1, 0.9]);
  return (
    <section className="hero" id="top" ref={heroRef}>
      <motion.div className="hero-top" style={{ scale: brandScale }}>
        <motion.div className="hero-brand" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <Wordmark ride />
        </motion.div>
        <motion.span className="chip" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
          <AudioLines size={14} /> Synthetic speech detection
        </motion.span>
      </motion.div>
      <motion.div className="hero-copy" style={{ y: copyY }}>
        <h1>
          {words.map((w, i) => (
            <motion.span
              key={w}
              className="h1-word"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              {w}
            </motion.span>
          ))}
          <motion.span
            className="h1-word h1-accent"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.26, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            real.
            <svg viewBox="0 0 220 24" className="scribble" aria-hidden="true">
              <motion.path
                d="M4 16 C 40 6, 70 22, 110 13 S 180 6, 216 14"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.8, duration: 0.9, ease: "easeInOut" }}
              />
            </svg>
          </motion.span>
        </h1>
        <motion.p className="lede" {...rise} transition={{ ...rise.transition, delay: 0.35 }}>
          Vocto listens to a voice clip and tells you whether it sounds recorded or machine-made. A fine-tuned WavLM model scores
          the audio, and you can see where in the clip it reacted.
        </motion.p>
        <motion.div className="hero-cta" {...rise} transition={{ ...rise.transition, delay: 0.45 }}>
          <a href="#analyze" className="btn btn-dark" data-magnetic>
            Check a clip <ArrowRight size={16} />
          </a>
          <a href="#how" className="btn btn-ghost" data-magnetic>
            How it works
          </a>
        </motion.div>
        <motion.ul className="facts" {...rise} transition={{ ...rise.transition, delay: 0.55 }}>
          <li>
            <strong>~1 s</strong>
            <span>per clip, on CPU</span>
          </li>
          <li>
            <strong>5 formats</strong>
            <span>WAV · MP3 · FLAC · OGG · AIFF</span>
          </li>
          <li>
            <strong>Not kept</strong>
            <span>audio is discarded after analysis</span>
          </li>
        </motion.ul>
      </motion.div>

      <motion.div
        className="hero-visual card-dark"
        style={{ rotateX: panelRotate, scale: panelScale, y: panelY, transformPerspective: 1200 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <SpectralTerrain label="Animated field of speech-like spectral energy" />
        <div className="hero-overlay">
          <span className="mono">spectral field</span>
          <span className="mono">60 Hz → 8 kHz</span>
        </div>
        <div className="hero-legend">
          <span>
            <b>↔</b> pitch
          </span>
          <span>
            <b>↕</b> energy
          </span>
          <span>
            <b>↗</b> time
          </span>
          <span className="mono dim">click the field to send a ripple</span>
        </div>
      </motion.div>
    </section>
  );
}

const STEPS = [
  {
    icon: AudioLines,
    title: "Decode",
    body: "The file is read in memory, mixed to mono and resampled to 16 kHz. Up to the first 30 seconds are used.",
  },
  {
    icon: BrainCircuit,
    title: "Listen",
    body: "WavLM-base-plus, Microsoft’s ~95M-parameter speech model fine-tuned for this task, describes every 20 ms of sound with 768 numbers.",
  },
  {
    icon: Layers,
    title: "Weigh",
    body: "A bidirectional LSTM reads those frames forwards and backwards; attention pooling decides which moments matter most.",
  },
  {
    icon: Gauge,
    title: "Decide",
    body: "A small classifier gives a fake probability. At 3.49% or more the clip is flagged. Clips over 6 s are scored in 6 s windows and the highest counts.",
  },
];

export function HowItWorks() {
  return (
    <section className="section" id="how">
      <motion.div className="section-head" {...rise}>
        <span className="eyebrow">How it works</span>
        <h2>From waveform to verdict in four steps.</h2>
      </motion.div>
      <div className="steps">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <motion.article
            key={title}
            className="step card"
            data-tilt="8"
            initial={{ opacity: 0, y: 50, rotateX: -38, transformPerspective: 900 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.8, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="step-top">
              <span className="step-num mono">0{i + 1}</span>
              <span className="step-icon">
                <Icon size={20} strokeWidth={2} />
              </span>
            </div>
            <h3>{title}</h3>
            <p>{body}</p>
            <StepGlyph index={i} />
          </motion.article>
        ))}
      </div>
    </section>
  );
}

function StepGlyph({ index }: { index: number }) {
  const bars = [0.3, 0.6, 0.9, 0.5, 0.75, 0.35, 0.8, 0.55, 0.4, 0.7, 0.45, 0.6];
  return (
    <div className={`glyph glyph-${index}`} aria-hidden="true">
      {bars.map((h, i) => (
        <span key={i} style={{ height: `${h * 100}%`, animationDelay: `${i * 0.09}s` }} />
      ))}
    </div>
  );
}

export function ModelCard() {
  return (
    <section className="section" id="model">
      <motion.div className="section-head" {...rise}>
        <span className="eyebrow">Accuracy, honestly</span>
        <h2>Strong on voices like its training data. Weaker on the unfamiliar.</h2>
      </motion.div>

      <div className="model-grid">
        <motion.div className="card metric-card" data-tilt="5" {...rise}>
          <div className="card-head">
            <span className="eyebrow">Fake-or-Real test set</span>
            <span className="tag tag-sky">same source as training</span>
          </div>
          <div className="big-metric">
            <CountUp value="99.7" />
            <small>%</small>
          </div>
          <p className="metric-label">accuracy on 4,634 held-out clips</p>
          <dl className="metric-list">
            <div>
              <dt>Equal error rate</dt>
              <dd className="mono">0.27%</dd>
            </div>
            <div>
              <dt>Precision · recall</dt>
              <dd className="mono">99.96% · 99.41%</dd>
            </div>
            <div>
              <dt>ROC AUC</dt>
              <dd className="mono">0.99999</dd>
            </div>
          </dl>
        </motion.div>

        <motion.div className="card metric-card" data-tilt="5" {...rise} transition={{ ...rise.transition, delay: 0.08 }}>
          <div className="card-head">
            <span className="eyebrow">ASVspoof 2019 LA</span>
            <span className="tag tag-sand">cross-dataset test</span>
          </div>
          <div className="big-metric">
            <CountUp value="61.5" />
            <small>%</small>
          </div>
          <p className="metric-label">accuracy on 2,000 evaluation clips</p>
          <dl className="metric-list">
            <div>
              <dt>Equal error rate</dt>
              <dd className="mono">19.92%</dd>
            </div>
            <div>
              <dt>Precision · recall</dt>
              <dd className="mono">98.82% · 57.03%</dd>
            </div>
            <div>
              <dt>ROC AUC</dt>
              <dd className="mono">0.865</dd>
            </div>
          </dl>
        </motion.div>

        <motion.div className="card card-dark limits-card" {...rise} transition={{ ...rise.transition, delay: 0.16 }}>
          <span className="eyebrow light">Read results with care</span>
          <ul>
            <li>On a different dataset it misses many fakes: it flagged 57% of the ASVspoof fakes in that test.</li>
            <li>The decision threshold was picked on test data, so the in-distribution figures are on the optimistic side.</li>
            <li>Very quiet, noisy or heavily compressed audio can shift the score.</li>
            <li>A verdict is a model’s opinion, not forensic proof.</li>
          </ul>
          <a className="link-light" href={`${REPO_URL}/tree/master/combined_dataset_evaluation`} target="_blank" rel="noreferrer">
            Evaluation scripts and results <ArrowUpRight size={14} />
          </a>
        </motion.div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <Logo size={26} />
        <p>
          Code under the MIT licence. Demo clips come from the Fake-or-Real and ASVspoof 2019 datasets and keep their own terms. WavLM
          is Microsoft’s model.
        </p>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="footer-link">
          Source on GitHub <ArrowUpRight size={14} />
        </a>
      </div>
    </footer>
  );
}
