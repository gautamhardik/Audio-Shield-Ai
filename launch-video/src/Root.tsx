import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Composition, Sequence, staticFile } from "remotion";
import { MeterWipe } from "./kit";
import { Footage, Hook, Numbers, Outro, Problem, Reveal } from "./scenes";
import { theme } from "./theme";
import timeline from "./timeline.json";

const { colors } = theme;
const S = timeline.scenes;

// Footage: headless recordings of the real app at 1440×900, 25 fps.
// trimBefore is in composition frames (30 fps) of the source clip.
const Launch: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: colors.dark }}>
    <Sequence from={S.hook.from} durationInFrames={S.hook.duration} name="Hook">
      <Hook />
    </Sequence>
    <Sequence from={S.problem.from} durationInFrames={S.problem.duration} name="Problem">
      <Problem />
    </Sequence>
    <Sequence from={S.reveal.from} durationInFrames={S.reveal.duration} name="Reveal">
      <Reveal />
    </Sequence>
    <Sequence from={S.home.from} durationInFrames={S.home.duration} name="Home">
      <Footage
        num="Live demo"
        chipBg={colors.amber}
        title="A detector you can see into."
        accent={["see", "into"]}
        accentColor={colors.real}
        sub="A fine-tuned WavLM model, a verdict you can read, and your clip drawn in 3D."
        src="home.webm"
        trimBefore={30}
        playbackRate={1}
      />
    </Sequence>
    <Sequence from={S.fake.from} durationInFrames={S.fake.duration} name="Synthetic clip">
      <Footage
        num="01"
        chipBg={colors.fake}
        title="Synthetic speech, flagged."
        accent={["flagged"]}
        accentColor={colors.fake}
        sub="Pick a sample or drop in a file. The gauge is centred on the decision line."
        src="fake.webm"
        trimBefore={90}
        playbackRate={1.15}
        focus={{ from: 150, to: 172, scale: 1.45, x: 0.3, y: 0.45, hold: 48 }}
      />
    </Sequence>
    <Sequence from={S.genuine.from} durationInFrames={S.genuine.duration} name="Genuine clip">
      <Footage
        num="02"
        chipBg={colors.real}
        title="Genuine speech, cleared."
        accent={["cleared"]}
        accentColor={colors.real}
        sub="Every 2-second window is scored, so you can see where the model reacts."
        src="genuine.webm"
        trimBefore={330}
        playbackRate={1.15}
      />
    </Sequence>
    <Sequence from={S.numbers.from} durationInFrames={S.numbers.duration} name="Numbers">
      <Numbers />
    </Sequence>
    <Sequence from={S.outro.from} durationInFrames={S.outro.duration} name="Outro">
      <Outro />
    </Sequence>
    {timeline.wipes.map((at) => (
      <MeterWipe key={at} at={at} />
    ))}
    <Audio src={staticFile("audio/soundtrack.wav")} />
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Launch"
    component={Launch}
    durationInFrames={timeline.total}
    fps={timeline.fps}
    width={timeline.width}
    height={timeline.height}
  />
);
