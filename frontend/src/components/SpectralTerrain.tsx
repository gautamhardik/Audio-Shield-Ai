import { useEffect, useRef } from "react";
import * as THREE from "three";
import { SPEC_COLS, SPEC_ROWS } from "../lib/audio";

interface Props {
  /** SPEC_ROWS × SPEC_COLS values in 0..1. Without data the field idles. */
  data?: Float32Array | null;
  accent?: string;
  background?: string;
  /** 0..1, moves a highlight across time rows (playback position). */
  progress?: number | null;
  className?: string;
  label?: string;
}

const WIDTH = 10;
const DEPTH = 8.5;
const HEIGHT = 2.9;

function idleHeight(r: number, c: number, t: number): number {
  const x = c / (SPEC_COLS - 1);
  const z = r / (SPEC_ROWS - 1);
  // A few drifting "formant" ridges plus fine texture: reads as speech energy.
  const f1 = Math.exp(-(((x - 0.22 - 0.05 * Math.sin(t * 0.7 + z * 6)) / 0.07) ** 2));
  const f2 = 0.7 * Math.exp(-(((x - 0.46 - 0.06 * Math.sin(t * 0.5 + z * 4 + 1)) / 0.06) ** 2));
  const f3 = 0.45 * Math.exp(-(((x - 0.7 - 0.04 * Math.sin(t * 0.9 + z * 5 + 2)) / 0.05) ** 2));
  const syll = 0.55 + 0.45 * Math.sin(z * 14 - t * 1.6) * Math.sin(z * 5 + t * 0.4);
  const tex = 0.08 * Math.sin(c * 1.7 + t * 2 + r) * Math.sin(r * 0.9 - t);
  const tilt = 1 - x * 0.55;
  return Math.max(0, (f1 + f2 + f3) * syll * tilt + tex * tilt);
}

/** Spectrogram height: 3-tap smoothing across bands, then a curve that keeps
 *  speech formants readable without turning every frame into a spike. */
function smooth(d: Float32Array, r: number, c: number): number {
  const row = r * SPEC_COLS;
  const a = d[row + Math.max(0, c - 1)];
  const b = d[row + c];
  const e = d[row + Math.min(SPEC_COLS - 1, c + 1)];
  const v = (a + 2 * b + e) / 4;
  return v ** 1.9 * 0.85;
}

export default function SpectralTerrain({
  data = null,
  accent = "#E4572E",
  background = "#15191D",
  progress = null,
  className,
  label = "Spectral field",
}: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ data, accent, progress });
  stateRef.current = { data, accent, progress };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
    } catch {
      mount.dataset.fallback = "true";
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(background);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(background, 8, 16);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 5.4, 8.2);
    camera.lookAt(0, 0.1, -0.9);

    const group = new THREE.Group();
    scene.add(group);

    const low = new THREE.Color("#5C6875");
    const accentColor = new THREE.Color(accent);
    const tmp = new THREE.Color();

    const rows: { line: THREE.Line; fill: THREE.Mesh; pos: Float32Array; fillPos: Float32Array; col: Float32Array }[] = [];
    const fillMat = new THREE.MeshBasicMaterial({ color: background, side: THREE.DoubleSide });
    const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true });

    for (let r = 0; r < SPEC_ROWS; r++) {
      const z = DEPTH / 2 - (r / (SPEC_ROWS - 1)) * DEPTH;
      const pos = new Float32Array(SPEC_COLS * 3);
      const col = new Float32Array(SPEC_COLS * 3);
      const fillPos = new Float32Array(SPEC_COLS * 2 * 3);
      for (let c = 0; c < SPEC_COLS; c++) {
        const x = -WIDTH / 2 + (c / (SPEC_COLS - 1)) * WIDTH;
        pos.set([x, 0, z], c * 3);
        fillPos.set([x, -0.05, z + 0.001, x, 0, z + 0.001], c * 6);
      }
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      lg.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const line = new THREE.Line(lg, lineMat);
      line.renderOrder = 2 * (SPEC_ROWS - r) + 1;

      const fg = new THREE.BufferGeometry();
      fg.setAttribute("position", new THREE.BufferAttribute(fillPos, 3));
      const idx: number[] = [];
      for (let c = 0; c < SPEC_COLS - 1; c++) {
        const a = c * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      fg.setIndex(idx);
      const fill = new THREE.Mesh(fg, fillMat);
      fill.renderOrder = 2 * (SPEC_ROWS - r);
      group.add(fill, line);
      rows.push({ line, fill, pos, fillPos, col });
    }

    // Current heights ease toward their target every frame.
    const current = new Float32Array(SPEC_ROWS * SPEC_COLS);
    let pointerX = 0;
    let pointerY = 0;
    const onPointer = (e: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    mount.addEventListener("pointermove", onPointer);

    // Click or tap sends a ripple through the field (grid coordinates, start time).
    const ripples: { c: number; r: number; t0: number }[] = [];
    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      const rect = mount.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      ripples.push({ c: px * (SPEC_COLS - 1), r: (1 - Math.min(1, py * 1.25)) * (SPEC_ROWS - 1), t0: timer.getElapsed() });
      if (ripples.length > 3) ripples.shift();
    };
    mount.addEventListener("pointerdown", onDown);

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.position.z = camera.aspect < 0.9 ? 12 : camera.aspect < 1.2 ? 9.6 : 8.2;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(mount);

    const timer = new THREE.Timer();
    let frame = 0;
    let lastAccent = "";

    const draw = () => {
      timer.update();
      const t = timer.getElapsed();
      const { data: d, accent: a, progress: prog } = stateRef.current;
      if (a !== lastAccent) {
        accentColor.set(a);
        lastAccent = a;
      }
      const ease = reduced ? 1 : 0.08;
      const highlightRow = prog == null ? -1 : prog * (SPEC_ROWS - 1);

      for (let r = 0; r < SPEC_ROWS; r++) {
        const row = rows[r];
        for (let c = 0; c < SPEC_COLS; c++) {
          const i = r * SPEC_COLS + c;
          const target = d ? smooth(d, r, c) : idleHeight(r, c, reduced ? 2 : t) * 0.95;
          current[i] += (target - current[i]) * ease;
          let wave = 0;
          for (const rp of ripples) {
            const dt = t - rp.t0;
            if (dt > 2.6) continue;
            const dx = ((c - rp.c) / (SPEC_COLS - 1)) * WIDTH;
            const dz = ((r - rp.r) / (SPEC_ROWS - 1)) * DEPTH;
            const ring = Math.hypot(dx, dz) - dt * 4.2;
            wave += 0.42 * Math.exp(-dt * 1.3) * Math.exp(-(ring * ring) / 0.3);
          }
          const y = (current[i] + wave) * HEIGHT;
          row.pos[c * 3 + 1] = y;
          row.fillPos[c * 6 + 4] = y;
          const glow = highlightRow >= 0 ? Math.max(0, 1 - Math.abs(r - highlightRow) / 2.2) : 0;
          const mixAmount = Math.min(1, current[i] * (d ? 2.1 : 1.25) + glow * 0.6 + wave * 2.2);
          tmp.copy(low).lerp(accentColor, mixAmount);
          row.col.set([tmp.r, tmp.g, tmp.b], c * 3);
        }
        row.line.geometry.attributes.position.needsUpdate = true;
        row.line.geometry.attributes.color.needsUpdate = true;
        row.fill.geometry.attributes.position.needsUpdate = true;
      }

      if (!reduced) {
        group.rotation.y += (pointerX * 0.16 + Math.sin(t * 0.15) * 0.05 - group.rotation.y) * 0.05;
        group.rotation.x += (pointerY * 0.05 - group.rotation.x) * 0.05;
      }
      renderer.render(scene, camera);
    };

    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (visible && !document.hidden) draw();
    };
    if (reduced) {
      // Settle once (or whenever data changes) without continuous animation.
      draw();
      const id = window.setInterval(draw, 400);
      return () => {
        window.clearInterval(id);
        cleanup();
      };
    }
    loop();

    function cleanup() {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      mount!.removeEventListener("pointermove", onPointer);
      mount!.removeEventListener("pointerdown", onDown);
      rows.forEach((row) => {
        row.line.geometry.dispose();
        row.fill.geometry.dispose();
      });
      fillMat.dispose();
      lineMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    }
    return cleanup;
  }, [background]);

  return <div ref={mountRef} className={`terrain ${className ?? ""}`} role="img" aria-label={label} />;
}
