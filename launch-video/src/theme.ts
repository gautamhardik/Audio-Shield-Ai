import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadHanken } from "@remotion/google-fonts/HankenGrotesk";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const display = loadBricolage("normal", { weights: ["500", "700", "800"], subsets: ["latin"] }).fontFamily;
const body = loadHanken("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
const mono = loadMono("normal", { weights: ["400", "600"], subsets: ["latin"] }).fontFamily;

// Same palette as the web app.
export const theme = {
  colors: {
    paper: "#ECEEE9",
    paper2: "#F7F8F4",
    paper3: "#E2E5DE",
    ink: "#15191D",
    ink2: "#2B3138",
    muted: "#5F6770",
    line: "#D3D8CF",
    dark: "#15191D",
    dark2: "#1F252B",
    darkLine: "#2E363E",
    darkText: "#C9CFD4",
    fake: "#E4572E",
    fakeSoft: "#F6D9CF",
    real: "#2F9E77",
    realSoft: "#D3ECDF",
    amber: "#E9A23B",
  },
  fonts: { display, body, mono },
};
