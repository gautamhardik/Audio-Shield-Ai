# Vocto launch video

A 93-second, 1920×1080, 60 fps video made with [Remotion](https://www.remotion.dev/) 4.
Most of it is a real screen recording of the app, at its real speed (the file pick is slowed down). Both test clips are
uploaded through the normal file dialog from the repo's `samples/for/real` and
`samples/for/fake` folders, so nothing is preloaded, and you hear each clip as it plays.
The dialog's address bar and side folder list are covered; only the repo path is shown.

| Path | What it is |
|---|---|
| `src/timeline.json` | The plan, in seconds: scenes, footage clips, captions, dialog masks, verdict glows, wipes, voice clips and sound cues |
| `src/kit.tsx` | Shared pieces: wordmark with meter o's, twin-wave line, wave wipe, footage card (clips at 1:1 pixels, cross-fades, dialog mask, verdict glow) |
| `src/scenes.tsx` | Intro, problem, "Meet Vocto", outro |
| `public/clips/*.mp4` | Shots cut from the screen recording: browser window only, 1600×970, 60 fps |
| `public/audio/play-*.wav` | The two sample clips as heard playing in the recording |
| `scripts/cut-clips.sh` | Makes the shots and the playback audio from the original recording with ffmpeg |
| `scripts/gen-audio.mjs` | Synthesises the soundtrack in code: 84 BPM, Fmaj7–Em7–Dm7–Cmaj7, pads, electric piano, sub bass, brushed drums, soft effects; mixes in the playback audio and ducks the music under it |
| `scripts/build-audio.sh` | Limiter, stereo, two-pass loudness normalisation to −14 LUFS |

```bash
npm ci
bash scripts/cut-clips.sh path/to/demo.mp4   # only when re-cutting the footage
npm run audio     # builds public/audio/soundtrack.wav (needs ffmpeg and Python); run before studio/render
npm run studio    # preview
npm run render    # out/vocto-launch.mp4
```
