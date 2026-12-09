import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "./theme";

const { colors, fonts } = theme;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Dotted paper backdrop, as on the website. */
export const Paper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill
    style={{
      backgroundColor: colors.paper,
      backgroundImage: "radial-gradient(rgba(21,25,29,0.08) 1.6px, transparent 1.6px)",
      backgroundSize: "34px 34px",
    }}
  >
    {children}
  </AbsoluteFill>
);

export const Dark: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ backgroundColor: colors.dark }}>{children}</AbsoluteFill>
);

/** Words that rise in one after another; listed words take the accent colour. */
export const Words: React.FC<{
  text: string;
  at?: number;
  stagger?: number;
  size: number;
  color: string;
  accent?: string[];
  accentColor?: string;
  weight?: number;
  align?: "left" | "center";
  lineHeight?: number;
  maxWidth?: number;
}> = ({ text, at = 0, stagger = 3, size, color, accent = [], accentColor, weight = 750, align = "left", lineHeight = 1, maxWidth }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        fontFamily: fonts.display,
        fontWeight: weight,
        fontSize: size,
        letterSpacing: "-0.045em",
        lineHeight,
        color,
        textAlign: align,
        maxWidth,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        columnGap: size * 0.24,
      }}
    >
      {text.split(" ").map((w, i) => {
        const s = spring({ frame: frame - at - i * stagger, fps, config: { damping: 16, mass: 0.7 } });
        const clean = w.replace(/[.,?!]/g, "");
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: size * 0.12, marginBottom: -size * 0.12 }}>
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${(1 - s) * 105}%)`,
                color: accent.includes(clean) ? accentColor : color,
              }}
            >
              {w}
            </span>
          </span>
        );
      })}
    </div>
  );
};

export const Chip: React.FC<{ children: React.ReactNode; bg: string; color?: string; at?: number }> = ({ children, bg, color = colors.ink, at = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 14 } });
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        fontFamily: fonts.mono,
        fontSize: 24,
        fontWeight: 600,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        padding: "10px 20px",
        borderRadius: 999,
        background: bg,
        color,
        transform: `scale(${0.6 + 0.4 * s})`,
        opacity: s,
        transformOrigin: "left center",
      }}
    >
      {children}
    </div>
  );
};

/** The shield-and-meter mark. `grow` (0..1 per bar) animates the bars. */
export const LogoMark: React.FC<{ size: number; grow?: number[]; tone?: "ink" | "paper" }> = ({ size, grow = [1, 1, 1, 1, 1], tone = "ink" }) => {
  const body = tone === "ink" ? colors.ink : colors.paper2;
  const bar = tone === "ink" ? colors.paper : colors.ink;
  const bars = [
    { x: 8.6, y: 13, h: 5.4 },
    { x: 12, y: 10.6, h: 10.2 },
    { x: 15.4, y: 7.8, h: 15.8 },
    { x: 18.8, y: 10.6, h: 10.2 },
    { x: 22.2, y: 13, h: 5.4 },
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M16 2.2 27.4 6.4V15c0 7.1-4.8 12.4-11.4 14.8C9.4 27.4 4.6 22.1 4.6 15V6.4Z" fill={body} />
      {bars.map((b, i) => {
        const g = Math.max(0.0001, grow[i] ?? 1);
        const h = b.h * g;
        const cy = b.y + b.h / 2;
        return <rect key={i} x={b.x} y={cy - h / 2} width={2.4} height={h} rx={1.2} fill={i === 2 ? colors.fake : bar} />;
      })}
    </svg>
  );
};

/**
 * Scene change: a row of level-meter bars shoots up to cover the frame,
 * then drops away. The centre bar carries the accent, like the logo.
 */
export const MeterWipe: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const n = 24;
  const local = frame - at;
  if (local < -14 || local > 16) return null;
  const bw = width / n;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: n }, (_, i) => {
        const d = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2); // 0 centre .. 1 edges
        const inStart = -14 + d * 6;
        const outStart = 2 + d * 6;
        const up = interpolate(local, [inStart, inStart + 8], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        const down = interpolate(local, [outStart, outStart + 8], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
        const h = up * (1 - down);
        const fromTop = down > 0;
        const c = i === n / 2 - 1 || i === n / 2 ? colors.fake : i % 2 ? colors.ink2 : colors.ink;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: i * bw - 0.5,
              width: bw + 1,
              height: height * h,
              [fromTop ? "top" : "bottom"]: 0,
              background: c,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** A row of animated meter bars driven by seeded noise (for hooks and outros). */
export const MeterRow: React.FC<{ n: number; width: number; height: number; color: string; accent?: string; energy?: number; seed?: string }> = ({
  n,
  width,
  height,
  color,
  accent,
  energy = 1,
  seed = "m",
}) => {
  const frame = useCurrentFrame();
  const gap = width / n;
  return (
    <div style={{ position: "relative", width, height, display: "flex", alignItems: "center" }}>
      {Array.from({ length: n }, (_, i) => {
        const base = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.37 + random(`${seed}${i}`) * 3));
        const wob = 0.55 + 0.45 * Math.sin(frame * (0.18 + random(`${seed}f${i}`) * 0.14) + i);
        const h = Math.max(0.03, base * wob * energy);
        const mid = Math.abs(i - n / 2) < 1.5;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: i * gap + gap * 0.22,
              width: gap * 0.56,
              height: height * h,
              top: (height - height * h) / 2,
              borderRadius: gap,
              background: mid && accent ? accent : color,
            }}
          />
        );
      })}
    </div>
  );
};

/** Browser window around a screen recording, with optional zoom into a region. */
export const Browser: React.FC<{
  src: string;
  trimBefore: number;
  playbackRate?: number;
  width: number;
  url?: string;
  enterAt?: number;
  focus?: { from: number; to: number; scale: number; x: number; y: number; hold?: number };
}> = ({ src, trimBefore, playbackRate = 1, width, url = "hardik-25-audioshield.hf.space", enterAt = 0, focus }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const h = (width * 900) / 1440;
  const bar = 54;
  const s = spring({ frame: frame - enterAt, fps, config: { damping: 18, mass: 0.9 } });
  let scale = 1;
  let ox = 0.5;
  let oy = 0.5;
  if (focus) {
    const hold = focus.hold ?? 50;
    const zin = interpolate(frame, [focus.from, focus.to], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    const zout = interpolate(frame, [focus.to + hold, focus.to + hold + 22], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    const z = zin * (1 - zout);
    scale = 1 + (focus.scale - 1) * z;
    ox = focus.x;
    oy = focus.y;
  }
  return (
    <div
      style={{
        width,
        borderRadius: 26,
        overflow: "hidden",
        background: colors.paper2,
        border: `1.5px solid ${colors.line}`,
        boxShadow: "0 50px 90px -40px rgba(21,25,29,0.55)",
        transform: `translateY(${(1 - s) * 140}px) scale(${0.94 + 0.06 * s})`,
        opacity: Math.min(1, s * 1.4),
      }}
    >
      <div style={{ height: bar, display: "flex", alignItems: "center", gap: 10, padding: "0 22px", borderBottom: `1.5px solid ${colors.line}` }}>
        {[colors.fake, colors.amber, colors.real].map((c) => (
          <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c, opacity: 0.85 }} />
        ))}
        <div
          style={{
            marginLeft: 18,
            padding: "7px 18px",
            borderRadius: 999,
            background: colors.paper3,
            fontFamily: fonts.mono,
            fontSize: 18,
            color: colors.muted,
          }}
        >
          {url}
        </div>
      </div>
      <div style={{ width, height: h, overflow: "hidden", position: "relative" }}>
        <div style={{ width, height: h, transform: `scale(${scale})`, transformOrigin: `${ox * 100}% ${oy * 100}%` }}>
          <OffthreadVideo src={staticFile(`clips/${src}`)} trimBefore={trimBefore} playbackRate={playbackRate} muted style={{ width, height: h }} />
        </div>
      </div>
    </div>
  );
};

export const Caption: React.FC<{ num: string; chipBg: string; title: string; accent?: string[]; accentColor?: string; sub?: string; dark?: boolean }> = ({
  num,
  chipBg,
  title,
  accent,
  accentColor,
  sub,
  dark,
}) => {
  const frame = useCurrentFrame();
  const subOpacity = interpolate(frame, [22, 36], [0, 1], clamp);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <Chip bg={chipBg} color={chipBg === colors.ink ? colors.paper : colors.ink} at={2}>
        {num}
      </Chip>
      <Words text={title} at={6} size={84} color={dark ? colors.paper : colors.ink} accent={accent} accentColor={accentColor} lineHeight={0.98} maxWidth={560} />
      {sub && (
        <div style={{ fontFamily: fonts.body, fontSize: 30, lineHeight: 1.4, color: dark ? colors.darkText : colors.ink2, maxWidth: 520, opacity: subOpacity }}>
          {sub}
        </div>
      )}
    </div>
  );
};
