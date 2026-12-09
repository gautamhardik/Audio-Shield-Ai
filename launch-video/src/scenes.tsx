import React from "react";
import { AbsoluteFill, Easing, interpolate, random } from "remotion";
import { Backdrop, Chip, easeInOut, ramp, RiseTitle, TwinWave, useTime, Wordmark } from "./kit";
import { theme, type Tone } from "./theme";

const { colors, fonts } = theme;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Typed line: characters appear one by one with a blinking caret. */
const Typed: React.FC<{ text: string; at: number; size: number; color: string; cps?: number }> = ({ text, at, size, color, cps = 14 }) => {
  const t = useTime();
  const n = Math.max(0, Math.min(text.length, Math.floor((t - at) * cps)));
  const caret = t >= at && (n < text.length || Math.floor(t * 2.2) % 2 === 0);
  return (
    <span style={{ fontFamily: fonts.mono, fontSize: size, color, letterSpacing: "0.02em" }}>
      {text.slice(0, n)}
      <span style={{ opacity: caret ? 1 : 0, color: colors.real }}>▍</span>
    </span>
  );
};

/* -------------------------------------------------------------------- intro */
export const Intro: React.FC = () => {
  const t = useTime();
  const draw = ramp(t, 0.15, 0.9);
  // The dotted "o" grows into the dark problem scene.
  const grow = interpolate(t, [4.15, 4.6], [0, 2400], { ...clamp, easing: Easing.bezier(0.7, 0, 0.84, 0) });
  return (
    <Backdrop tint="sage">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <Wordmark size={230} enterAt={0.6} rideAt={1.7} grow={grow} />
          <div style={{ marginTop: -10, opacity: grow > 0 ? 0 : 1 }}>
            <TwinWave width={820} height={70} draw={draw} phase={t * 3.2} stroke={7} />
          </div>
          <div style={{ marginTop: 40, height: 56, opacity: grow > 0 ? 0 : 1 }}>
            <Typed text="Is that voice real?" at={2.4} size={44} color={colors.ink2} />
          </div>
        </div>
      </AbsoluteFill>
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ problem */
const Bars: React.FC<{ seed: string; color: string; glitch?: boolean }> = ({ seed, color, glitch }) => {
  const t = useTime();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, height: 170 }}>
      {Array.from({ length: 30 }, (_, i) => {
        const base = 0.25 + random(`${seed}${i}`) * 0.75;
        const h = base * (0.55 + 0.45 * Math.sin(t * 6 + i * 0.8 + random(seed) * 6));
        const g = glitch ? (random(`${seed}${i}${Math.floor(t * 24)}`) - 0.5) * 14 : 0;
        return <div key={i} style={{ width: 11, height: `${Math.max(8, h * 100)}%`, borderRadius: 6, background: color, transform: `translateX(${g}px)` }} />;
      })}
    </div>
  );
};

export const Problem: React.FC = () => {
  const t = useTime();
  const l1 = ramp(t, 1.9, 0.4, easeInOut);
  const cards = ramp(t, 2.25, 0.7);
  const glitch = t >= 2.9 && t <= 3.25;
  const zoom = interpolate(t, [3.6, 4.4], [1, 1.5], { ...clamp, easing: Easing.bezier(0.6, 0, 0.84, 0) });
  const flash = interpolate(t, [3.95, 4.4], [0, 1], clamp);
  const card = (label: string, seed: string, g: boolean) => (
    <div style={{ width: 620, padding: "34px 40px", borderRadius: 30, background: "#1F252B", border: "1px solid #2E363E", boxShadow: g ? `0 0 0 3px ${colors.fake}` : "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: fonts.mono, fontSize: 24, color: "#8C959E", letterSpacing: "0.08em" }}>
        <span>{label}</span>
        <span style={{ color: colors.amber, fontFamily: fonts.display, fontWeight: 800, fontSize: 40, marginTop: -8 }}>?</span>
      </div>
      <Bars seed={seed} color={g ? colors.fake : "#C9CFD4"} glitch={g} />
    </div>
  );
  return (
    <AbsoluteFill style={{ backgroundColor: colors.ink, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - l1, transform: `translateY(${-70 * l1}px)` }}>
          <RiseTitle text="Synthetic voices sound human now." size={92} color={colors.paper2} at={0.15} accent="human" accentColor={colors.amber} />
        </AbsoluteFill>
        <AbsoluteFill style={{ alignItems: "center", paddingTop: 150 }}>
          {t >= 2.0 && <RiseTitle text="Can you hear which one is real?" size={76} color={colors.paper2} at={2.0} accent="real?" accentColor={colors.real} />}
          <div style={{ display: "flex", gap: 60, marginTop: 80, opacity: cards, transform: `translateY(${(1 - cards) * 60}px)` }}>
            {card("VOICE A", "a", false)}
            {card("VOICE B", "b", glitch)}
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: colors.paper, opacity: flash }} />
    </AbsoluteFill>
  );
};

/* --------------------------------------------------------------------- meet */
export const Meet: React.FC = () => {
  const t = useTime();
  const meet = ramp(t, 0.05, 0.3);
  // Push gently through the green "o" into the product.
  const push = interpolate(t, [0.95, 1.7], [1, 18], { ...clamp, easing: Easing.bezier(0.55, 0, 0.9, 0.45) });
  const out = 1 - ramp(t, 1.4, 0.45, easeInOut);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Backdrop tint="sage">
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `scale(${push})`, transformOrigin: "818px 536px" }}>
          <div style={{ fontFamily: fonts.mono, fontSize: 34, letterSpacing: "0.3em", color: colors.muted, opacity: meet, marginBottom: 20 }}>MEET</div>
          <Wordmark size={250} enterAt={0.05} stagger={0.08} rideAt={0.5} />
        </AbsoluteFill>
      </Backdrop>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------------- outro */
export const Outro: React.FC = () => {
  const t = useTime();
  const fade = ramp(t, 6.9, 0.6, easeInOut);
  const row = (a: number, label: string, url: string, tone: Tone) => {
    const o = ramp(t, a, 0.5);
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: o, transform: `translateY(${(1 - o) * 16}px)` }}>
        <Chip tone={tone} size={20}>
          {label}
        </Chip>
        <span style={{ fontFamily: fonts.mono, fontSize: 32, color: colors.ink }}>{url}</span>
      </div>
    );
  };
  return (
    <Backdrop tint="sage">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
        <Wordmark size={210} enterAt={0.4} rideAt={1.5} />
        <div style={{ marginTop: -6 }}>
          <TwinWave width={760} height={64} draw={ramp(t, 0.3, 0.9)} phase={t * 3.2} stroke={6} />
        </div>
        <div style={{ marginTop: 34, height: 100 }}>{t >= 1.1 && <RiseTitle text="Hear what’s real." accent="real." size={86} at={1.1} />}</div>
        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 18, alignItems: "flex-start" }}>
          {row(1.6, "Try it", "huggingface.co/spaces/Hardik-25/vocto", "real")}
          {row(1.85, "Code", "github.com/gautamhardik/Vocto", "sky")}
        </div>
        <div style={{ marginTop: 34, fontFamily: fonts.body, fontSize: 26, color: colors.muted, opacity: ramp(t, 2.2, 0.5) }}>Open source · WavLM + BiLSTM · runs on a CPU</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: colors.ink, opacity: fade }} />
    </Backdrop>
  );
};
