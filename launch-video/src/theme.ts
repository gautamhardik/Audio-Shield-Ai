import { loadFont as loadBagel } from "@remotion/google-fonts/BagelFatOne";
import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadHanken } from "@remotion/google-fonts/HankenGrotesk";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const display = loadBricolage("normal", { weights: ["500", "700", "800"], subsets: ["latin"] }).fontFamily;
const body = loadHanken("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
const mono = loadMono("normal", { weights: ["400", "600"], subsets: ["latin"] }).fontFamily;
const wordmark = loadBagel("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;

// Same palette as the Vocto web app ("Cool garden").
export const theme = {
  colors: {
    paper: "#ECEEE9",
    paper2: "#F7F8F4",
    paper3: "#E2E5DE",
    ink: "#15191D",
    ink2: "#2B3138",
    muted: "#5F6770",
    line: "#D3D8CF",
    real: "#2F9E77",
    realTint: "#D6EBE0",
    fake: "#E4572E",
    fakeTint: "#F4DCD5",
    sky: "#4F86B8",
    skyTint: "#DBE7F3",
    lilac: "#8A6FB0",
    lilacTint: "#E5DEF0",
    sand: "#F1E6CC",
    amber: "#E9A23B",
    sageWash: "#E3EDE7",
    peachWash: "#F5E7E1",
    lilacWash: "#ECE8F2",
  },
  fonts: { display, body, mono, wordmark },
};

export type Tone = "real" | "fake" | "sky" | "lilac" | "paper" | "ink";

export const toneColor = (t: Tone): { fg: string; bg: string } => {
  const c = theme.colors;
  switch (t) {
    case "real":
      return { fg: c.real, bg: c.realTint };
    case "fake":
      return { fg: c.fake, bg: c.fakeTint };
    case "sky":
      return { fg: c.sky, bg: c.skyTint };
    case "lilac":
      return { fg: c.lilac, bg: c.lilacTint };
    case "ink":
      return { fg: c.paper2, bg: c.ink };
    default:
      return { fg: c.ink, bg: c.paper };
  }
};
