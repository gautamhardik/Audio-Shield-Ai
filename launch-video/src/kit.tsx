import React from "react";
import { AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme, toneColor, type Tone } from "./theme";

const { colors, fonts } = theme;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

/** Current time in seconds inside the enclosing Sequence. */
export const useTime = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f / fps;
};
/** 0→1 over [a, a+d] with an easing (ease-out by default). */
export const ramp = (t: number, a: number, d: number, easing = easeOut) => interpolate(t, [a, a + d], [0, 1], { ...clamp, easing });

/* ------------------------------------------------------------------ backdrop */
const TINTS: Record<string, string[]> = {
  sage: [colors.realTint, colors.skyTint, colors.sageWash],
  peach: [colors.fakeTint, colors.sand, colors.peachWash],
  lilac: [colors.lilacTint, colors.skyTint, colors.lilacWash],
};

/** Paper with a faint dot grid and three soft colour blobs drifting very slowly. */
export const Backdrop: React.FC<{ tint?: string; children?: React.ReactNode }> = ({ tint = "sage", children }) => {
  const t = useTime();
  const [a, b, c] = TINTS[tint] ?? TINTS.sage;
  const blob = (color: string, x: number, y: number, r: number, k: number) => (
    <div
      style={{
        position: "absolute",
        left: x + Math.sin(t / 5 + k) * 50,
        top: y + Math.cos(t / 6 + k) * 34,
        width: r,
        height: r,
        borderRadius: "50%",
        background: color,
        filter: "blur(100px)",
        opacity: 0.9,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ backgroundColor: colors.paper, overflow: "hidden" }}>
      {blob(a, -200, -160, 780, 0)}
      {blob(b, 1250, 560, 820, 2)}
      {blob(c, 700, -300, 640, 4)}
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(21,25,29,0.08) 1.4px, transparent 1.4px)", backgroundSize: "28px 28px" }} />
      {children}
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- twin wave */
const wavePath = (w: number, h: number, phase: number, flip: number, cycles: number) => {
  let d = "";
  for (let i = 0; i <= 140; i++) {
    const x = (i / 140) * w;
    const y = h / 2 + flip * Math.sin((i / 140) * Math.PI * 2 * cycles + phase) * (h / 2 - 6);
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
};

/** The logo's twin waves: a solid green wave and a dotted orange one, drawn on left to right. */
export const TwinWave: React.FC<{ width: number; height: number; draw: number; phase?: number; stroke?: number; cycles?: number }> = ({
  width,
  height,
  draw,
  phase = 0,
  stroke = 5,
  cycles = 2.5,
}) => {
  const id = React.useId().replace(/:/g, "");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }}>
      <defs>
        <clipPath id={id}>
          <rect x={-20} y={-40} width={(width + 40) * draw} height={height + 80} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <path d={wavePath(width, height, phase, 1, cycles)} stroke={colors.real} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        <path
          d={wavePath(width, height, phase, -1, cycles)}
          stroke={colors.fake}
          strokeWidth={stroke * 0.8}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`0.5 ${stroke * 3.2}`}
        />
      </g>
    </svg>
  );
};

/* ----------------------------------------------------------------- wordmark */
const MeterO: React.FC<{ size: number; kind: "real" | "fake"; t: number; grow?: number; growColor?: string }> = ({ size, kind, t, grow = 0, growColor }) => {
  const c = kind === "real" ? colors.real : colors.fake;
  const h = [8, 18, 11].map((v, i) => v * (0.78 + 0.28 * Math.sin(t * 7 + i * 1.7)));
  const s = size * 0.66;
  return (
    <span style={{ position: "relative", display: "inline-block", width: s, height: s, margin: `0 ${size * 0.015}px ${size * 0.03}px` }}>
      <svg width={s} height={s} viewBox="0 0 40 40" style={{ overflow: "visible", display: "block" }}>
        <circle cx="20" cy="20" r="15.5" fill="none" stroke={c} strokeWidth={7.5} strokeDasharray={kind === "fake" ? "0.6 8.6" : undefined} strokeLinecap="round" />
        {h.map((hh, i) => (
          <rect key={i} x={12.5 + i * 5.7} y={20 - hh / 2} width={3.6} height={hh} rx={1.8} fill={c} />
        ))}
      </svg>
      {grow > 0 && (
        <span style={{ position: "absolute", left: s / 2 - grow, top: s / 2 - grow, width: grow * 2, height: grow * 2, borderRadius: "50%", background: growColor }} />
      )}
    </span>
  );
};

/**
 * "vocto" in Bagel Fat One with sound-meter o's. Letters pop in from `enterAt` seconds
 * (one every `stagger` s) and, after `rideAt`, bob gently like a passing voice.
 * `grow` expands a disc from the dotted o (used to open into the next scene).
 */
export const Wordmark: React.FC<{ size: number; enterAt?: number; stagger?: number; rideAt?: number; color?: string; grow?: number; growColor?: string }> = ({
  size,
  enterAt = 0,
  stagger = 0.2,
  rideAt = 1e9,
  color = colors.ink,
  grow = 0,
  growColor = colors.ink,
}) => {
  const t = useTime();
  const parts: React.ReactNode[] = [
    "v",
    <MeterO key="o1" size={size} kind="real" t={t} />,
    "c",
    "t",
    <MeterO key="o2" size={size} kind="fake" t={t + 0.3} grow={grow} growColor={growColor} />,
  ];
  return (
    <div style={{ display: "inline-flex", alignItems: "flex-end", fontFamily: fonts.wordmark, fontSize: size, lineHeight: 1, color }}>
      {parts.map((p, i) => {
        const k = t - enterAt - i * stagger;
        const s = interpolate(k, [0, 0.45], [0, 1], { ...clamp, easing: Easing.bezier(0.34, 1.45, 0.64, 1) });
        const ride = t > rideAt ? Math.sin((t - rideAt) * 3.2 - i * 0.7) * size * 0.045 * Math.min(1, (t - rideAt) / 0.6) : 0;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              transform: `translateY(${(1 - s) * size * 0.35 + ride}px) scale(${0.5 + 0.5 * s})`,
              opacity: Math.min(1, Math.max(0, k / 0.18)),
            }}
          >
            {p}
          </span>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------- chips */
export const Chip: React.FC<{ children: React.ReactNode; tone: Tone; size?: number }> = ({ children, tone, size = 22 }) => {
  const t = toneColor(tone);
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: `${size * 0.38}px ${size * 0.8}px`,
        borderRadius: 999,
        background: t.bg,
        color: tone === "paper" ? colors.ink : t.fg,
        fontFamily: fonts.mono,
        fontWeight: 600,
        fontSize: size,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
};

/** Title whose words rise in softly one after another; `accent` words take the accent colour. */
export const RiseTitle: React.FC<{ text: string; accent?: string; color?: string; size: number; at?: number; weight?: number; accentColor?: string }> = ({
  text,
  accent = "",
  color = colors.ink,
  size,
  at = 0,
  weight = 720,
  accentColor = colors.real,
}) => {
  const t = useTime();
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9/]/g, "");
  const hot = new Set(accent.split(" ").map(norm).filter(Boolean));
  return (
    <div style={{ fontFamily: fonts.display, fontWeight: weight, fontSize: size, lineHeight: 1.06, letterSpacing: "-0.03em", color, whiteSpace: "nowrap" }}>
      {text.split(" ").map((w, i) => {
        const s = ramp(t, at + i * 0.06, 0.55);
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", paddingBottom: size * 0.1, marginRight: size * 0.24 }}>
            <span style={{ display: "inline-block", transform: `translateY(${(1 - s) * 105}%)`, color: hot.has(norm(w)) ? accentColor : undefined }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/* ---------------------------------------------------------------- wave wipe */
const WIPE: Record<Tone, string> = { real: colors.real, fake: colors.fake, lilac: colors.lilac, sky: colors.sky, paper: colors.paper2, ink: colors.ink };

/**
 * Transition, 0.9 s: a colour sheet with a slow sine edge sweeps in (0–0.38 s), covers the
 * screen (0.38–0.52 s) while the scene changes underneath, then sweeps out.
 */
export const WaveWipe: React.FC<{ at: number; tone: Tone }> = ({ at, tone }) => {
  const t = useTime() - at;
  if (t < 0 || t > 0.9) return null;
  const W = 1920;
  const H = 1080;
  const lead = interpolate(t, [0, 0.38], [-300, W + 300], { ...clamp, easing: easeInOut });
  const trail = interpolate(t, [0.52, 0.9], [-300, W + 300], { ...clamp, easing: easeInOut });
  const edge = (x0: number, k: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 48; i++) {
      const y = (i / 48) * H;
      pts.push(`${(x0 + Math.sin((i / 48) * Math.PI * 2.4 + t * 6 + k) * 80).toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts;
  };
  const d = `M${edge(lead, 0).join(" L")} L${edge(trail, 1.2).reverse().join(" L")} Z`;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 50 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <path d={d} fill={WIPE[tone]} />
      </svg>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ footage */
export type CaptionSpec = { at: number; dur: number; chip: string; title: string; accent?: string; tone: Tone; sub?: string };
export type MaskSpec = { top: number; left: [number, number][]; path: [number, string][] };
export type ClipSpec = {
  src: string;
  from: number;
  dur: number;
  mask?: MaskSpec;
  glows?: { at: number; tone: Tone }[];
  xfade?: number;
  captions: CaptionSpec[];
};
export type TrackSpec = { id: string; from: number; to: number; tint: string; clips: ClipSpec[] };

// The clips are 1600x970 and shown at exactly that size: no rescaling, so text stays crisp.
const CARD = { left: 160, top: 100, w: 1600, h: 970 };
const XFADE = 0.3;

const Caption: React.FC<{ c: CaptionSpec }> = ({ c }) => {
  const t = useTime();
  const inn = ramp(t, 0, 0.45);
  const out = 1 - ramp(t, c.dur - 0.35, 0.35, easeInOut);
  const tc = toneColor(c.tone);
  return (
    <div style={{ position: "absolute", left: CARD.left, top: 20, width: CARD.w, height: 66, display: "flex", alignItems: "center", gap: 22, opacity: out }}>
      <div style={{ opacity: inn, transform: `translateY(${(1 - inn) * 10}px)` }}>
        <Chip tone={c.tone} size={18}>
          {c.chip}
        </Chip>
      </div>
      <RiseTitle text={c.title} accent={c.accent} size={46} at={0.08} accentColor={tc.fg} />
      <div style={{ flex: 1 }} />
      {c.sub && (
        <div style={{ fontFamily: fonts.body, fontSize: 22, lineHeight: 1.3, color: colors.muted, maxWidth: 560, textAlign: "right", opacity: ramp(t, 0.3, 0.5) }}>
          {c.sub}
        </div>
      )}
    </div>
  );
};

const stepAt = <T,>(keys: [number, T][], t: number): T => {
  let v = keys[0][1];
  for (const [k, val] of keys) if (t >= k) v = val;
  return v;
};

/** Covers the file dialog's address bar and side folder list, and shows only the repo path. */
const DialogMask: React.FC<{ m: MaskSpec }> = ({ m }) => {
  const t = useTime();
  const topH = m.top * CARD.h;
  const lk = m.left;
  const leftW =
    (lk.length > 1
      ? interpolate(
          t,
          lk.map((k) => k[0]),
          lk.map((k) => k[1]),
          { ...clamp, easing: easeOut },
        )
      : lk[0][1]) * CARD.w;
  const path = stepAt(m.path, t);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: CARD.w,
          height: topH,
          background: "#1C1C1C",
          borderBottom: "1px solid #2A2A2A",
          display: "flex",
          alignItems: "center",
          padding: "0 28px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            height: Math.min(56, topH * 0.62),
            padding: "0 22px",
            borderRadius: 12,
            background: "#2B2B2B",
            border: "1px solid #3A3A3A",
            fontFamily: fonts.mono,
            fontSize: 24,
            color: "#EDEDED",
          }}
        >
          <svg width="28" height="23" viewBox="0 0 34 28">
            <path d="M2 5a3 3 0 0 1 3-3h8l3 4h13a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z" fill={colors.amber} />
          </svg>
          {path}
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, top: topH, width: leftW, height: CARD.h - topH, background: "#202020", borderRight: "1px solid #2A2A2A" }} />
    </>
  );
};

/** One clip inside the card: fades in (except the first), holds its last frame through the cross-fade. */
const ClipLayer: React.FC<{ clip: ClipSpec; first: boolean }> = ({ clip, first }) => {
  const t = useTime();
  const { fps } = useVideoConfig();
  const lastFrame = Math.floor(clip.dur * fps) - 2;
  const video = <OffthreadVideo src={staticFile(`clips/${clip.src}`)} muted style={{ width: CARD.w, height: CARD.h, display: "block" }} />;
  return (
    <AbsoluteFill style={{ opacity: first ? 1 : ramp(t, 0, clip.xfade ?? XFADE, easeInOut) }}>
      {t * fps >= lastFrame ? <Freeze frame={lastFrame}>{video}</Freeze> : video}
      {clip.mask && <DialogMask m={clip.mask} />}
    </AbsoluteFill>
  );
};

/** Soft coloured glow around the card when a verdict lands. The card itself does not move. */
const glowShadow = (track: TrackSpec, t: number) => {
  let out = "";
  for (const c of track.clips)
    for (const g of c.glows ?? []) {
      const k = t - (c.from - track.from) - g.at;
      if (k < 0 || k > 2.6) continue;
      const a = interpolate(k, [0, 0.35, 2.6], [0, 1, 0], { ...clamp, easing: easeOut });
      const col = toneColor(g.tone).fg;
      const hex = Math.round(a * 150)
        .toString(16)
        .padStart(2, "0");
      out += `, 0 0 0 ${4 + 6 * a}px ${col}${hex}, 0 0 ${60 * a}px ${col}${hex}`;
    }
  return out;
};

/** A stage of footage: the card fades up once, clips cross-fade inside it, captions sit above. */
export const FootageTrack: React.FC<{ track: TrackSpec }> = ({ track }) => {
  const t = useTime();
  const { fps } = useVideoConfig();
  const enter = ramp(t, 0, 0.7);
  return (
    <Backdrop tint={track.tint}>
      <div
        style={{
          position: "absolute",
          left: CARD.left,
          top: CARD.top,
          width: CARD.w,
          height: CARD.h,
          borderRadius: 22,
          overflow: "hidden",
          background: colors.paper2,
          boxShadow: `0 40px 90px -45px rgba(21,25,29,0.5), 0 0 0 1px rgba(21,25,29,0.08)${glowShadow(track, t)}`,
          transform: `translateY(${Math.round((1 - enter) * 40)}px)`,
          opacity: enter,
        }}
      >
        {track.clips.map((c, i) => (
          <Sequence key={c.src} from={Math.round((c.from - track.from) * fps)} durationInFrames={Math.round((c.dur + 0.8) * fps)} layout="none">
            <ClipLayer clip={c} first={i === 0} />
          </Sequence>
        ))}
      </div>
      {track.clips.flatMap((c) =>
        c.captions.map((cap, j) => (
          <Sequence key={`${c.src}-${j}`} from={Math.round((c.from - track.from + cap.at) * fps)} durationInFrames={Math.round(cap.dur * fps)} layout="none">
            <Caption c={cap} />
          </Sequence>
        )),
      )}
    </Backdrop>
  );
};
