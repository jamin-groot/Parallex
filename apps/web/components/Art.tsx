/* Original illustrations of the fictional PARALLAX fixture aircraft and components. Decorative: hidden from AT. */

export function AircraftArt({ category, width = 120 }: { category: "fixed-wing" | "multirotor" | "vtol"; width?: number }) {
  const h = Math.round(width * 0.6);
  const body = "url(#ac-body)";
  return (
    <svg width={width} height={h} viewBox="0 0 120 72" aria-hidden="true">
      <defs>
        <linearGradient id="ac-body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f4f5f5" />
          <stop offset="1" stopColor="#9da2a3" />
        </linearGradient>
        <radialGradient id="ac-shadow">
          <stop offset="0" stopColor="#000" stopOpacity=".45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="62" rx="44" ry="7" fill="url(#ac-shadow)" />
      {category === "fixed-wing" && (
        <g transform="rotate(-14 60 36)">
          <path d="M6 33 L112 30 L112 34 L8 38 Z" fill={body} />
          <path d="M30 36 C40 31 80 31 96 34 C80 38 44 40 30 36 Z" fill="#e7e9e9" stroke="#7b8081" strokeWidth=".6" />
          <path d="M28 36 L18 26 L22 26 L34 35 Z" fill={body} />
          <path d="M28 36 L18 46 L22 46 L34 37 Z" fill={body} />
          <rect x="96" y="31" width="3" height="6" rx="1" fill="#3a3d3e" />
          <ellipse cx="101" cy="34" rx="1.4" ry="8" fill="#6b7071" opacity=".7" />
          <circle cx="7" cy="35" r="1.3" fill="#7fd36e" />
          <circle cx="111" cy="32" r="1.3" fill="#7fd36e" />
        </g>
      )}
      {category === "multirotor" && (
        <g>
          {[[22, 22], [98, 22], [22, 50], [98, 50]].map(([x, y]) => (
            <g key={`${x}${y}`}>
              <line x1="60" y1="36" x2={x} y2={y} stroke="#b8bcbd" strokeWidth="3.5" />
              <ellipse cx={x} cy={y} rx="16" ry="3" fill="#cfd3d4" opacity=".55" />
              <circle cx={x} cy={y} r="3.2" fill="#3a3d3e" />
            </g>
          ))}
          <rect x="44" y="27" width="32" height="18" rx="5" fill={body} stroke="#7b8081" strokeWidth=".6" />
          <rect x="54" y="45" width="12" height="8" rx="2" fill="#2d3031" />
        </g>
      )}
      {category === "vtol" && (
        <g transform="rotate(10 60 36)">
          <path d="M10 36 L110 34 L110 38 L10 40 Z" fill={body} />
          <path d="M22 37 C34 32 80 32 98 36 C80 40 36 42 22 37 Z" fill="#e7e9e9" stroke="#7b8081" strokeWidth=".6" />
          {[30, 90].map((x) => (
            <g key={x}>
              <rect x={x - 2} y="20" width="4" height="34" rx="2" fill="#a8adae" />
              <ellipse cx={x} cy="20" rx="12" ry="2.4" fill="#cfd3d4" opacity=".6" />
              <ellipse cx={x} cy="54" rx="12" ry="2.4" fill="#cfd3d4" opacity=".6" />
            </g>
          ))}
          <path d="M22 37 L14 30 L18 30 L28 36 Z" fill={body} />
        </g>
      )}
    </svg>
  );
}

export function BatteryArt() {
  const cells = Array.from({ length: 7 }, (_, i) => i);
  return (
    <svg viewBox="0 0 240 150" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id="cell" x1="0" x2="1">
          <stop offset="0" stopColor="#3df08a" stopOpacity=".95" />
          <stop offset="1" stopColor="#1e8f4c" stopOpacity=".7" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g stroke="rgba(235,240,238,.75)" strokeWidth="1" fill="rgba(255,255,255,.04)">
        <path d="M30 70 L150 20 L225 50 L105 100 Z" />
        <path d="M30 70 L30 105 L105 135 L105 100" />
        <path d="M105 135 L225 85 L225 50" />
      </g>
      <g filter="url(#glow)">
        {cells.map((i) => (
          <path key={i} d={`M${92 + i * 0} ${86 - i * 7} L${190} ${46 - i * 7} L${205} ${52 - i * 7} L${107} ${92 - i * 7} Z`} fill="url(#cell)" opacity={0.55 + i * 0.06} />
        ))}
      </g>
      <g stroke="rgba(235,240,238,.55)" fill="none">
        <rect x="40" y="78" width="22" height="14" rx="2" transform="skewY(22) translate(0 -18)" />
        <rect x="68" y="86" width="16" height="16" rx="2" transform="skewY(22) translate(0 -28)" />
        {Array.from({ length: 6 }, (_, i) => (
          <line key={i} x1={128 + i * 6} y1={30 - i * 2.4} x2={150 + i * 6} y2={39 - i * 2.4} />
        ))}
      </g>
      <circle cx="44" cy="84" r="5" fill="#bfe3ff" opacity=".85" filter="url(#glow)" />
    </svg>
  );
}

export function PropulsionArt() {
  return (
    <svg viewBox="0 0 220 170" width="100%" height="100%" aria-hidden="true">
      <defs>
        <radialGradient id="hub" cx=".4" cy=".35">
          <stop offset="0" stopColor="#e9ecec" />
          <stop offset="1" stopColor="#4b4f50" />
        </radialGradient>
        <linearGradient id="blade" x1="0" x2="1">
          <stop offset="0" stopColor="#5e6364" />
          <stop offset=".5" stopColor="#cfd3d4" />
          <stop offset="1" stopColor="#4a4e4f" />
        </linearGradient>
      </defs>
      <path d="M0 30 L120 96 L120 120 L0 70 Z" fill="#2d3031" stroke="#5c6162" />
      {[0, 120, 240].map((a) => (
        <path key={a} d="M150 100 C160 60 175 20 168 4 C150 20 140 60 146 100 Z" fill="url(#blade)" transform={`rotate(${a} 148 102)`} opacity=".92" />
      ))}
      <circle cx="148" cy="102" r="17" fill="url(#hub)" />
      <path d="M148 102 L196 112 L150 120 Z" fill="#b8bcbd" />
    </svg>
  );
}
