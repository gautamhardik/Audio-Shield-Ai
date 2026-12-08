interface Props {
  size?: number;
  withWord?: boolean;
  tone?: "ink" | "paper";
}

/** Shield outline holding a five-bar level meter; the centre bar carries the accent. */
export function LogoMark({ size = 30, tone = "ink" }: { size?: number; tone?: "ink" | "paper" }) {
  const body = tone === "ink" ? "var(--ink)" : "var(--paper)";
  const bars = tone === "ink" ? "var(--paper)" : "var(--ink)";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <path d="M16 2.2 27.4 6.4V15c0 7.1-4.8 12.4-11.4 14.8C9.4 27.4 4.6 22.1 4.6 15V6.4Z" style={{ fill: body }} />
      <rect className="bar b1" x="8.6" y="13" width="2.4" height="5.4" rx="1.2" style={{ fill: bars }} />
      <rect className="bar b2" x="12" y="10.6" width="2.4" height="10.2" rx="1.2" style={{ fill: bars }} />
      <rect className="bar b3" x="15.4" y="7.8" width="2.4" height="15.8" rx="1.2" style={{ fill: "var(--fake)" }} />
      <rect className="bar b4" x="18.8" y="10.6" width="2.4" height="10.2" rx="1.2" style={{ fill: bars }} />
      <rect className="bar b5" x="22.2" y="13" width="2.4" height="5.4" rx="1.2" style={{ fill: bars }} />
    </svg>
  );
}

export default function Logo({ size = 30, withWord = true, tone = "ink" }: Props) {
  return (
    <span className={`logo logo-${tone}`}>
      <LogoMark size={size} tone={tone} />
      {withWord && (
        <span className="logo-word">
          Audio<span>Shield</span>
        </span>
      )}
    </span>
  );
}
