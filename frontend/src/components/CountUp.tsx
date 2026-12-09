import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * Counts the first number in `value` up from zero the first time it scrolls into view,
 * keeping its decimals and any text around it ("16.0 kHz", "-3.7 dBFS", "99.7").
 */
export default function CountUp({ value, duration = 1.1 }: { value: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = useReducedMotion();
  const match = value.match(/-?\d+(?:\.\d+)?/);

  useEffect(() => {
    const el = ref.current;
    if (!el || !match || !inView || reduced) return;
    const target = parseFloat(match[0]);
    const decimals = match[0].split(".")[1]?.length ?? 0;
    const [before, after] = [value.slice(0, match.index), value.slice((match.index ?? 0) + match[0].length)];
    const controls = animate(0, target, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = `${before}${v.toFixed(decimals)}${after}`;
      },
    });
    return () => controls.stop();
  }, [inView, value, reduced]);

  // Start at zero so the number does not flash its final value before counting.
  const start =
    match && !reduced ? value.replace(match[0], (0).toFixed(match[0].split(".")[1]?.length ?? 0)) : value;
  return (
    <span ref={ref} aria-label={value}>
      {start}
    </span>
  );
}
