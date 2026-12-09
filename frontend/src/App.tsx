import { CircleAlert, X } from "lucide-react";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import InputPanel from "./components/InputPanel";
import Results from "./components/Results";
import { Footer, Hero, HowItWorks, ModelCard, Nav } from "./components/Sections";
import { detect, getHealth, type DetectResult, type Health } from "./lib/api";
import { decodeFile, formatBytes, spectrogram } from "./lib/audio";
import { usePointerFx } from "./lib/fx";

type State =
  | { phase: "idle" }
  | { phase: "analyzing"; file: File }
  | { phase: "done"; file: File; result: DetectResult; url: string; spectrum: Float32Array | null }
  | { phase: "error"; message: string };

export default function App() {
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  const [state, setState] = useState<State>({ phase: "idle" });
  const abort = useRef<AbortController | null>(null);
  const urlRef = useRef<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const maxSecondsRef = useRef(30);
  usePointerFx();
  const { scrollYProgress } = useScroll();
  const progressX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const h = await getHealth();
      if (alive) setHealth(h);
    };
    poll();
    const id = window.setInterval(poll, 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  const releaseUrl = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  };

  const reset = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    releaseUrl();
    setState({ phase: "idle" });
  }, []);

  useEffect(() => () => releaseUrl(), []);

  const analyze = useCallback(async (file: File) => {
    abort.current?.abort();
    releaseUrl();
    const controller = new AbortController();
    abort.current = controller;
    setState({ phase: "analyzing", file });

    // The 3D spectrogram is drawn locally while the server scores the clip.
    const spectrumJob = decodeFile(file)
      .then((buffer) => spectrogram(buffer, maxSecondsRef.current))
      .catch(() => null);

    try {
      const result = await detect(file, controller.signal);
      const spectrum = await spectrumJob;
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(file);
      urlRef.current = url;
      setState({ phase: "done", file, result, url, spectrum });
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        resultsRef.current?.focus({ preventScroll: true });
      });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setState({ phase: "error", message: (err as Error).message });
    }
  }, []);

  const limits = health?.limits ?? { max_upload_mb: 15, max_analysis_seconds: 30 };
  maxSecondsRef.current = limits.max_analysis_seconds;

  return (
    <>
      <Nav health={health} />
      <motion.div className="scroll-progress" style={{ scaleX: progressX }} aria-hidden="true" />
      <main>
        <Hero />

        <section className="section analyze" id="analyze">
          <div className="section-head">
            <span className="eyebrow">Analyze</span>
            <h2>Drop in a clip. Get a straight answer.</h2>
          </div>

          <div className="analyze-card card">
            <AnimatePresence mode="wait" initial={false}>
              {state.phase === "analyzing" ? (
                <Analyzing key="busy" file={state.file} onCancel={reset} />
              ) : (
                <motion.div key="input" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
                  <InputPanel
                    onFile={analyze}
                    maxUploadMb={limits.max_upload_mb}
                    maxSeconds={limits.max_analysis_seconds}
                    disabled={health === null}
                  />
                  {health === null && <p className="banner">The analysis server is not reachable right now.</p>}
                  <AnimatePresence>
                    {state.phase === "error" && (
                      <motion.div
                        className="error"
                        role="alert"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                      >
                        <CircleAlert size={18} />
                        <span>{state.message}</span>
                        <button onClick={reset} aria-label="Dismiss">
                          <X size={16} />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div ref={resultsRef} className="results-anchor" tabIndex={-1} aria-label="Analysis results">
            <AnimatePresence>
              {state.phase === "done" && (
                <Results key={state.url} result={state.result} audioUrl={state.url} spectrum={state.spectrum} onReset={reset} />
              )}
            </AnimatePresence>
          </div>
        </section>

        <HowItWorks />
        <ModelCard />
      </main>
      <Footer />
    </>
  );
}

function Analyzing({ file, onCancel }: { file: File; onCancel: () => void }) {
  const steps = ["Decoding audio", "Running WavLM", "Weighing frames", "Scoring segments"];
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 650);
    return () => window.clearInterval(id);
  }, [steps.length]);

  return (
    <motion.div
      className="analyzing"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18 }}
    >
      <div className="scan" aria-hidden="true">
        {Array.from({ length: 48 }, (_, i) => (
          <span key={i} style={{ animationDelay: `${(i % 12) * 0.07}s`, height: `${20 + ((i * 37) % 70)}%` }} />
        ))}
        <i className="scan-line" />
      </div>
      <div className="analyzing-text">
        <strong>{file.name}</strong>
        <span className="mono dim">{formatBytes(file.size)}</span>
      </div>
      <ol className="progress-steps" aria-live="polite">
        {steps.map((s, i) => (
          <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
            {s}
          </li>
        ))}
      </ol>
      <button className="btn btn-ghost small" onClick={onCancel}>
        Cancel
      </button>
    </motion.div>
  );
}
