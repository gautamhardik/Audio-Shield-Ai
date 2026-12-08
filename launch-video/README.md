# AudioShield launch video

A 46-second, 1920×1080 video made with [Remotion](https://www.remotion.dev/) 4.

| Path | What it is |
|---|---|
| `src/timeline.json` | Scene timings (30 fps, 120 BPM: one beat is 15 frames, so every cut lands on a beat) |
| `src/scenes.tsx`, `src/kit.tsx` | Scenes and shared pieces: level-meter wipe, logo build, browser frame, word reveals |
| `public/clips/*.webm` | Headless recordings of the real web app at 1440×900 |
| `scripts/gen-audio.mjs` | Synthesises the soundtrack in code, locked to the timeline (no samples) |
| `scripts/build-audio.sh` | Limiter, stereo, two-pass loudness normalisation to −14 LUFS |

```bash
npm ci
npm run audio     # rebuild public/audio/soundtrack.wav (needs ffmpeg and Python)
npm run studio    # preview
npm run render    # out/audioshield-launch.mp4
```
