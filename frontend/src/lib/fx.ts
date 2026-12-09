import { useEffect } from "react";

/**
 * Page-wide pointer effects, delegated from one listener:
 *  - [data-tilt]: the element leans towards the pointer in 3D and a soft light follows it.
 *  - [data-magnetic]: the element is pulled a few pixels towards the pointer.
 * Skipped for touch-only devices and when the user prefers reduced motion.
 */
export function usePointerFx() {
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return;

    let tilted: HTMLElement | null = null;
    let pulled: HTMLElement | null = null;

    const release = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.transform = "";
      el.classList.remove("fx-on");
    };

    const onMove = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const tilt = target?.closest<HTMLElement>("[data-tilt]") ?? null;
      if (tilt !== tilted) {
        release(tilted);
        tilted = tilt;
      }
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        const max = Number(tilt.dataset.tilt) || 6;
        tilt.style.transform = `perspective(900px) rotateX(${((0.5 - y) * max).toFixed(2)}deg) rotateY(${((x - 0.5) * max).toFixed(2)}deg) translateY(-4px)`;
        tilt.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        tilt.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        tilt.classList.add("fx-on");
      }

      const mag = target?.closest<HTMLElement>("[data-magnetic]") ?? null;
      if (mag !== pulled) {
        if (pulled) pulled.style.transform = "";
        pulled = mag;
      }
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        mag.style.transform = `translate(${(dx * 0.18).toFixed(1)}px, ${(dy * 0.28).toFixed(1)}px)`;
      }
    };

    const onLeave = () => {
      release(tilted);
      tilted = null;
      if (pulled) pulled.style.transform = "";
      pulled = null;
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      onLeave();
    };
  }, []);
}
