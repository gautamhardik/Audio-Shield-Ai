type Tone = "ink" | "paper";

/**
 * Twin waves: a solid wave (a real voice) crossed by a dotted one (a synthetic copy).
 * Sits on a rounded tile so it reads as an app icon at any size.
 */
export function LogoMark({ size = 32, tone = "ink" }: { size?: number; tone?: Tone }) {
  const tile = tone === "ink" ? "var(--ink)" : "var(--paper-2)";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <rect width="32" height="32" rx="8" style={{ fill: tile }} />
      <path className="wave-real" d="M5 16C9 8 12.5 8 16 16S23 24 27 16" />
      <path className="wave-fake" d="M5 16C9 24 12.5 24 16 16S23 8 27 16" />
    </svg>
  );
}

/** An "o" drawn as a round level meter: solid for the real voice, dotted for the fake one. */
function MeterO({ kind }: { kind: "real" | "fake" }) {
  return (
    <svg viewBox="0 0 40 40" className={`wm-o wm-o-${kind}`} aria-hidden="true">
      <circle cx="20" cy="20" r="15.5" />
      <rect x="12.5" y="16" width="3.6" height="8" rx="1.8" />
      <rect x="18.2" y="11" width="3.6" height="18" rx="1.8" />
      <rect x="23.9" y="14.5" width="3.6" height="11" rx="1.8" />
    </svg>
  );
}

/**
 * The "vocto" wordmark. With `ride`, the letters bob along the twin waves one after
 * another, like a voice passing through them (stills under prefers-reduced-motion).
 */
export function Wordmark({ ride = false, tone = "ink" }: { ride?: boolean; tone?: Tone }) {
  const parts = ["v", <MeterO key="o1" kind="real" />, "c", "t", <MeterO key="o2" kind="fake" />];
  return (
    <span className={`wordmark wordmark-${tone}${ride ? " wordmark-ride" : ""}`} role="img" aria-label="Vocto">
      {parts.map((p, i) => (
        <span key={i} className="wm-l" style={{ ["--i" as string]: i }} aria-hidden="true">
          <span className="wm-in">{p}</span>
        </span>
      ))}
      {ride && (
        <svg className="wm-wave" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
          <path className="wave-real" d="M0 20C25 4 50 4 75 20S125 36 150 20 200 4 225 20 275 36 300 20" />
          <path className="wave-fake" d="M0 20C25 36 50 36 75 20S125 4 150 20 200 36 225 20 275 4 300 20" />
        </svg>
      )}
    </span>
  );
}

export default function Logo({
  size = 32,
  withMark = true,
  withWord = true,
  tone = "ink",
}: {
  size?: number;
  withMark?: boolean;
  withWord?: boolean;
  tone?: Tone;
}) {
  return (
    <span className={`logo logo-${tone}`}>
      {withMark && <LogoMark size={size} tone={tone} />}
      {withWord && <Wordmark tone={tone} />}
    </span>
  );
}
