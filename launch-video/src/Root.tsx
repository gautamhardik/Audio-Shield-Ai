import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Composition, Sequence, staticFile } from "remotion";
import { FootageTrack, WaveWipe, type TrackSpec } from "./kit";
import { Intro, Meet, Outro, Problem } from "./scenes";
import { theme, type Tone } from "./theme";
import timeline from "./timeline.json";

const FPS = timeline.fps;
const fr = (s: number) => Math.round(s * FPS);
const S = timeline.scenes;
const tracks = timeline.tracks as TrackSpec[];

// Footage: the author's own screen recording of the app (scripts/cut-clips.sh crops it to
// the browser window). Everything else is drawn here. The soundtrack already contains the
// audio of the two sample clips as they play in the recording.
const Launch: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: theme.colors.paper }}>
    {tracks.map((t) => (
      <Sequence key={t.id} from={fr(t.from)} durationInFrames={fr(t.to - t.from)} name={`Footage: ${t.id}`}>
        <FootageTrack track={t} />
      </Sequence>
    ))}
    <Sequence from={fr(S.intro.from)} durationInFrames={fr(S.intro.duration)} name="Intro">
      <Intro />
    </Sequence>
    <Sequence from={fr(S.problem.from)} durationInFrames={fr(S.problem.duration)} name="Problem">
      <Problem />
    </Sequence>
    <Sequence from={fr(S.meet.from)} durationInFrames={fr(S.meet.duration)} name="Meet">
      <Meet />
    </Sequence>
    <Sequence from={fr(S.outro.from)} durationInFrames={fr(S.outro.duration)} name="Outro">
      <Outro />
    </Sequence>
    {timeline.wipes.map((w) => (
      <WaveWipe key={w.at} at={w.at} tone={w.tone as Tone} />
    ))}
    <Audio src={staticFile("audio/soundtrack.wav")} />
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => (
  <Composition id="Launch" component={Launch} durationInFrames={fr(timeline.total)} fps={FPS} width={timeline.width} height={timeline.height} />
);
