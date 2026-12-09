import { FileAudio, Library, Mic, Square, Upload } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { getSamples, sampleToFile, type Sample } from "../lib/api";
import { decodeFile, toWav } from "../lib/audio";

type Tab = "upload" | "record" | "samples";

interface Props {
  onFile: (file: File) => void;
  disabled?: boolean;
  maxUploadMb: number;
  maxSeconds: number;
}

const ACCEPT = ".wav,.mp3,.flac,.ogg,.oga,.opus,.aiff,.aif,audio/wav,audio/mpeg,audio/flac,audio/ogg,audio/aiff";

export default function InputPanel({ onFile, disabled, maxUploadMb, maxSeconds }: Props) {
  const [tab, setTab] = useState<Tab>("upload");
  const tabs: { id: Tab; label: string; icon: typeof Upload }[] = [
    { id: "upload", label: "Upload", icon: Upload },
    { id: "record", label: "Record", icon: Mic },
    { id: "samples", label: "Samples", icon: Library },
  ];

  return (
    <div className="input-panel">
      <div className="segmented" role="tablist" aria-label="Choose an input">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            {tab === id && <motion.span layoutId="seg-pill" className="seg-pill" transition={{ type: "spring", bounce: 0.2, duration: 0.45 }} />}
            <Icon size={16} strokeWidth={2.2} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {tab === "upload" && <Dropzone onFile={onFile} disabled={disabled} maxUploadMb={maxUploadMb} maxSeconds={maxSeconds} />}
          {tab === "record" && <Recorder onFile={onFile} disabled={disabled} maxSeconds={maxSeconds} />}
          {tab === "samples" && <SamplePicker onFile={onFile} disabled={disabled} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Dropzone({ onFile, disabled, maxUploadMb, maxSeconds }: Props) {
  const [over, setOver] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const take = (file: File | undefined) => {
    if (!file) return;
    if (file.size > maxUploadMb * 1024 * 1024) {
      setNote(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${maxUploadMb} MB.`);
      return;
    }
    setNote(null);
    onFile(file);
  };

  return (
    <div
      className={`dropzone ${over ? "over" : ""} ${disabled ? "disabled" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) take(e.dataTransfer.files[0]);
      }}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !disabled) {
          e.preventDefault();
          input.current?.click();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label="Choose an audio file"
    >
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="drop-icon">
        <FileAudio size={26} strokeWidth={1.8} />
      </div>
      <p className="drop-title">
        Drop a voice clip here, or <u>browse</u>
      </p>
      <p className="drop-meta">
        WAV, MP3, FLAC, OGG or AIFF · up to {maxUploadMb} MB · first {maxSeconds} s analysed
      </p>
      {note && <p className="drop-note">{note}</p>}
    </div>
  );
}

function Recorder({ onFile, disabled, maxSeconds }: Omit<Props, "maxUploadMb">) {
  const [state, setState] = useState<"idle" | "recording" | "processing" | "error">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState<number[]>(Array(28).fill(0));
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<() => void>(() => {});
  // Set when the panel goes away (tab switch, new page): stop everything and
  // never start an analysis the user did not finish recording for.
  const cancelled = useRef(false);
  const release = useRef<() => void>(() => {});

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
      stop.current();
      release.current();
    };
  }, []);

  const start = async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } });
    } catch {
      if (cancelled.current) return;
      setState("error");
      setError("Microphone access was blocked. Allow it in the browser, or upload a file instead.");
      return;
    }
    if (cancelled.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const ac = new AudioContext();
    const analyser = ac.createAnalyser();
    analyser.fftSize = 256;
    ac.createMediaStreamSource(stream).connect(analyser);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    const began = performance.now();
    let raf = 0;
    const tick = () => {
      analyser.getByteFrequencyData(buf);
      setLevel(Array.from({ length: 28 }, (_, i) => buf[2 + i * 2] / 255));
      const s = (performance.now() - began) / 1000;
      setElapsed(s);
      if (s >= maxSeconds) stop.current();
      else raf = requestAnimationFrame(tick);
    };

    let released = false;
    release.current = () => {
      if (released) return;
      released = true;
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      ac.close();
    };

    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = async () => {
      release.current();
      if (cancelled.current) return;
      setState("processing");
      try {
        const decoded = await decodeFile(new Blob(chunks, { type: recorder.mimeType }));
        if (decoded.duration < 1) throw new Error("short");
        const wav = await toWav(decoded);
        if (cancelled.current) return;
        setState("idle");
        onFile(new File([wav], `recording-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}.wav`, { type: "audio/wav" }));
      } catch {
        if (cancelled.current) return;
        setState("error");
        setError("That recording was too short or could not be read. Record for at least a second.");
      }
    };
    stop.current = () => recorder.state === "recording" && recorder.stop();
    recorder.start();
    setState("recording");
    setElapsed(0);
    raf = requestAnimationFrame(tick);
  };

  const recording = state === "recording";
  return (
    <div className="recorder">
      <div className="meter" aria-hidden="true">
        {level.map((v, i) => (
          <span key={i} style={{ transform: `scaleY(${recording ? 0.08 + v * 0.92 : 0.08})` }} />
        ))}
      </div>
      <button
        className={`rec-button ${recording ? "on" : ""}`}
        disabled={disabled || state === "processing"}
        onClick={() => (recording ? stop.current() : start())}
        aria-label={recording ? "Stop recording" : "Start recording"}
      >
        {recording ? <Square size={18} fill="currentColor" /> : <Mic size={20} />}
      </button>
      <p className="drop-title">
        {recording
          ? `Recording · ${elapsed.toFixed(1)} s`
          : state === "processing"
            ? "Preparing the clip…"
            : "Record a few seconds of speech"}
      </p>
      <p className="drop-meta">
        {recording ? `Stops by itself at ${maxSeconds} s` : "Recorded in your browser, sent once for analysis, never stored"}
      </p>
      {error && <p className="drop-note">{error}</p>}
    </div>
  );
}

function SamplePicker({ onFile, disabled }: { onFile: (f: File) => void; disabled?: boolean }) {
  const [samples, setSamples] = useState<Sample[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    getSamples().then((all) => {
      // Two of each kind per dataset keeps the grid short.
      const pick: Sample[] = [];
      for (const ds of [...new Set(all.map((s) => s.dataset))]) {
        for (const label of ["real", "fake"] as const) {
          pick.push(...all.filter((s) => s.dataset === ds && s.label === label).slice(0, 2));
        }
      }
      setSamples(pick);
    });
  }, []);

  if (samples === null) return <div className="samples-loading">Loading samples…</div>;
  if (!samples.length) return <div className="samples-loading">No samples are available on this server.</div>;

  return (
    <div className="samples">
      {samples.map((s) => (
        <button
          key={s.url}
          className="sample"
          data-tilt="7"
          disabled={disabled || busy !== null}
          onClick={async () => {
            setBusy(s.url);
            try {
              onFile(await sampleToFile(s));
            } finally {
              setBusy(null);
            }
          }}
        >
          <span className={`tag tag-${s.label}`}>{s.label === "real" ? "Genuine" : "Synthetic"}</span>
          <span className="sample-name">{s.name}</span>
          <span className="sample-ds">{s.dataset}</span>
          {busy === s.url && <span className="sample-busy" />}
        </button>
      ))}
      <p className="samples-note">Labels are the dataset's ground truth, shown so you can check the model.</p>
    </div>
  );
}
