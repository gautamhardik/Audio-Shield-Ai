import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Browser, Caption, Chip, Dark, LogoMark, MeterRow, Paper, Words } from "./kit";
import { theme } from "./theme";
import timeline from "./timeline.json";

const { colors, fonts } = theme;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const energy = interpolate(frame, [0, 20, 110, 140], [0.15, 1, 1, 0.06], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <Dark>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 70, flexDirection: "column" }}>
        <MeterRow n={56} width={1500} height={230} color={colors.darkLine} accent={colors.fake} energy={energy} seed="hook" />
        <Words text="Is that voice real?" at={24} stagger={5} size={150} color={colors.paper} accent={["real"]} accentColor={colors.real} align="center" />
      </AbsoluteFill>
    </Dark>
  );
};

const PROBLEMS = [
  { tag: "01", text: "Seconds of someone’s voice." },
  { tag: "02", text: "A convincing clone in minutes." },
  { tag: "03", text: "Hard to tell apart by ear." },
];

export const Problem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <Paper>
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 170px", gap: 40 }}>
        {PROBLEMS.map((p, i) => {
          const at = timeline.problemLines[i];
          const s = spring({ frame: frame - at, fps, config: { damping: 15 } });
          return (
            <div key={p.tag} style={{ display: "flex", alignItems: "center", gap: 40, opacity: s, transform: `translateX(${(1 - s) * -80}px)` }}>
              <span style={{ fontFamily: fonts.mono, fontSize: 34, color: i === 2 ? colors.fake : colors.muted, width: 70 }}>{p.tag}</span>
              <span
                style={{
                  fontFamily: fonts.display,
                  fontWeight: 750,
                  fontSize: 92,
                  letterSpacing: "-0.045em",
                  color: i === 2 ? colors.fake : colors.ink,
                }}
              >
                {p.text}
              </span>
            </div>
          );
        })}
      </AbsoluteFill>
    </Paper>
  );
};

export const Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const r = timeline.reveal;
  const shield = spring({ frame, fps, config: { damping: 13, mass: 0.8 } });
  const grow = [0, 1, 2, 3, 4].map((i) => {
    const order = [2, 1, 3, 0, 4].indexOf(i);
    return spring({ frame: frame - r.barsAt - order * r.barStagger, fps, config: { damping: 9, stiffness: 170 } });
  });
  const slide = spring({ frame: frame - r.wordAt, fps, config: { damping: 17 } });
  const tag = interpolate(frame, [r.wordAt + 18, r.wordAt + 34], [0, 1], clamp);
  return (
    <Dark>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 46 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 44 }}>
          <div style={{ transform: `scale(${0.4 + 0.6 * shield}) rotate(${(1 - shield) * -14}deg)` }}>
            <LogoMark size={250} grow={grow} tone="paper" />
          </div>
          <div style={{ overflow: "hidden", width: 1040 * slide }}>
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: 176,
                letterSpacing: "-0.05em",
                color: colors.paper,
                whiteSpace: "nowrap",
                transform: `translateX(${(1 - slide) * -120}px)`,
              }}
            >
              <span style={{ fontWeight: 800 }}>Audio</span>
              <span style={{ fontWeight: 500 }}>Shield</span>
            </div>
          </div>
        </div>
        <div style={{ fontFamily: fonts.body, fontSize: 46, color: colors.darkText, opacity: tag, transform: `translateY(${(1 - tag) * 16}px)` }}>
          Hear what’s <span style={{ color: colors.real, fontWeight: 700 }}>real</span>.
        </div>
      </AbsoluteFill>
    </Dark>
  );
};

/** Caption on the left, screen recording on the right. */
export const Footage: React.FC<{
  num: string;
  chipBg: string;
  title: string;
  accent?: string[];
  accentColor?: string;
  sub?: string;
  src: string;
  trimBefore: number;
  playbackRate?: number;
  focus?: React.ComponentProps<typeof Browser>["focus"];
}> = ({ num, chipBg, title, accent, accentColor, sub, src, trimBefore, playbackRate, focus }) => (
  <Paper>
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 90px 0 120px", gap: 70 }}>
      <div style={{ width: 560, flex: "none" }}>
        <Caption num={num} chipBg={chipBg} title={title} accent={accent} accentColor={accentColor} sub={sub} />
      </div>
      <Browser src={src} trimBefore={trimBefore} playbackRate={playbackRate} width={1110} enterAt={4} focus={focus} />
    </AbsoluteFill>
  </Paper>
);

const Counter: React.FC<{ value: number; at: number; label: string; tag: string; good: boolean }> = ({ value, at, label, tag, good }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const n = timeline.numbers;
  const p = interpolate(frame, [at, at + n.countFrames], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const s = spring({ frame: frame - at + 6, fps, config: { damping: 16 } });
  return (
    <div
      style={{
        width: 700,
        padding: "44px 48px",
        borderRadius: 34,
        background: colors.paper2,
        border: `1.5px solid ${colors.line}`,
        boxShadow: "0 30px 60px -40px rgba(21,25,29,0.45)",
        opacity: s,
        transform: `translateY(${(1 - s) * 60}px)`,
      }}
    >
      <div
        style={{
          display: "inline-block",
          fontFamily: fonts.mono,
          fontSize: 22,
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          padding: "8px 16px",
          borderRadius: 999,
          background: good ? colors.realSoft : colors.fakeSoft,
          color: good ? "#1d6e51" : "#a63a1a",
        }}
      >
        {tag}
      </div>
      <div style={{ fontFamily: fonts.display, fontWeight: 800, fontSize: 190, letterSpacing: "-0.055em", lineHeight: 1, marginTop: 30, color: colors.ink }}>
        {(value * p).toFixed(1)}
        <span style={{ fontSize: 90, color: colors.muted }}>%</span>
      </div>
      <div style={{ fontFamily: fonts.body, fontSize: 30, color: colors.muted, marginTop: 12 }}>{label}</div>
    </div>
  );
};

export const Numbers: React.FC = () => {
  const n = timeline.numbers;
  return (
    <Paper>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 60 }}>
        <Words text="Honest about its limits." at={2} size={96} color={colors.ink} accent={["limits"]} accentColor={colors.fake} align="center" />
        <div style={{ display: "flex", gap: 48 }}>
          <Counter value={99.7} at={n.countFrom} label="accuracy · Fake-or-Real test set" tag="like its training data" good />
          <Counter value={61.5} at={n.countFrom + n.stagger} label="accuracy · ASVspoof 2019 LA" tag="cross-dataset test" good={false} />
        </div>
      </AbsoluteFill>
    </Paper>
  );
};

export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 14 } });
  const lines = interpolate(frame, [30, 46], [0, 1], clamp);
  const energy = interpolate(frame, [0, 30, 130, 160], [0.1, 0.8, 0.8, 0.05], clamp);
  return (
    <Dark>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, transform: `scale(${0.7 + 0.3 * s})`, opacity: s }}>
          <LogoMark size={170} tone="paper" />
          <div style={{ fontFamily: fonts.display, fontSize: 130, letterSpacing: "-0.05em", color: colors.paper }}>
            <span style={{ fontWeight: 800 }}>Audio</span>
            <span style={{ fontWeight: 500 }}>Shield</span>
          </div>
        </div>
        <div style={{ opacity: lines, display: "flex", flexDirection: "column", alignItems: "center", gap: 18, transform: `translateY(${(1 - lines) * 20}px)` }}>
          <Chip bg={colors.amber} at={30}>
            Try it free
          </Chip>
          <div style={{ fontFamily: fonts.mono, fontSize: 40, color: colors.paper }}>huggingface.co/spaces/Hardik-25/audioshield</div>
          <div style={{ fontFamily: fonts.mono, fontSize: 28, color: colors.darkText }}>github.com/gautamhardik/Audio-Shield-Ai</div>
        </div>
        <div style={{ marginTop: 30 }}>
          <MeterRow n={40} width={900} height={70} color={colors.darkLine} accent={colors.fake} energy={energy} seed="outro" />
        </div>
      </AbsoluteFill>
    </Dark>
  );
};
