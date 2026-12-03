import type { ReactNode, SVGProps } from "react";

/** Outline icon family: 24 px grid, 1.75 px stroke (Visual PRD §3 Icons). Decorative by default. */
export type IconName =
  | "map" | "aircraft" | "fleet" | "survey" | "engineering" | "maintenance" | "safety"
  | "analytics" | "reports" | "admin" | "logs" | "sparkle" | "jobs" | "gear" | "undo"
  | "chevron-down" | "chevron-right" | "chevrons-right" | "battery" | "signal" | "clock" | "warning"
  | "health" | "eye" | "zoom-in" | "zoom-out" | "locate" | "layers" | "refresh" | "camera"
  | "shield" | "cube" | "schematic" | "cursor" | "menu" | "play" | "pin" | "wind" | "calendar"
  | "doc" | "ring" | "square" | "dash" | "motor" | "close" | "search" | "check" | "pause" | "radar";

const paths: Record<IconName, ReactNode> = {
  map: <><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" /><path d="M9 4v13.5M15 6.5V20" /></>,
  aircraft: <><path d="M12 2.5c.9 0 1.4.9 1.4 2v5l7.1 4.2v2l-7.1-2.1v4.2l2.3 1.8v1.6L12 20.4l-3.7.8v-1.6l2.3-1.8v-4.2l-7.1 2.1v-2l7.1-4.2v-5c0-1.1.5-2 1.4-2Z" /></>,
  fleet: <><circle cx="6" cy="6" r="2.6" /><circle cx="18" cy="6" r="2.6" /><circle cx="6" cy="18" r="2.6" /><circle cx="18" cy="18" r="2.6" /><path d="m8 8 2.6 2.6M16 8l-2.6 2.6M8 16l2.6-2.6M16 16l-2.6-2.6" /><rect x="10" y="10" width="4" height="4" rx="1" /></>,
  survey: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12.5 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
  engineering: <><path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z" /><path d="M4 7.4 12 12l8-4.6M12 12v9.2" /></>,
  maintenance: <><path d="M14.7 6.3a4 4 0 0 0 5.2 5.2l-8.6 8.6a2.1 2.1 0 0 1-3-3l8.6-8.6a4 4 0 0 0-5.2-5.2l2.6 2.6-.7 2.4-2.4.7z" transform="translate(-2 0)" /></>,
  safety: <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6z" /><path d="m8.8 12 2.2 2.2 4.3-4.4" /></>,
  analytics: <><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></>,
  reports: <><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3v5h5M8.5 13h7M8.5 17h5" /></>,
  admin: <><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" /></>,
  logs: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" strokeWidth="2.6" /></>,
  sparkle: <><path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z" /></>,
  jobs: <><rect x="4" y="6" width="13" height="14" rx="1.5" /><path d="M8 3h10.5A1.5 1.5 0 0 1 20 4.5V15" /><circle cx="19.5" cy="4.5" r="1.6" fill="currentColor" stroke="none" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  "chevron-right": <path d="m9 6 6 6-6 6" />,
  "chevrons-right": <><path d="m6 7 5 5-5 5" /><path d="m13 7 5 5-5 5" /></>,
  battery: <><rect x="2.5" y="7" width="17" height="10" rx="2" /><path d="M22 10.5v3" /><path d="M6 10.5v3" strokeWidth="2.4" /></>,
  signal: <path d="M4 20v-2M9 20v-5M14 20v-8M19 20V8" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  warning: <><path d="M10.3 4.2 2.6 17.6A2 2 0 0 0 4.3 20.6h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" /><path d="M12 9.5v4.2M12 17h.01" /></>,
  health: <><path d="M9 3.5h6v5.5h5.5v6H15v5.5H9V15H3.5V9H9z" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  "zoom-in": <path d="M12 5v14M5 12h14" />,
  "zoom-out": <path d="M5 12h14" />,
  locate: <><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" /></>,
  layers: <><rect x="3.5" y="12" width="8" height="8" rx="1" /><rect x="12.5" y="4" width="8" height="8" rx="1" /><path d="M7.5 12V8.5a1 1 0 0 1 1-1h4M16.5 12v3.5a1 1 0 0 1-1 1h-4" /></>,
  refresh: <><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4.5h-4.5" /></>,
  camera: <><path d="M4 7.5h3.2L9 5h6l1.8 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.4" /></>,
  shield: <><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6z" /></>,
  cube: <><path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z" /><path d="M4 7.4 12 12l8-4.6M12 12v9.2" /></>,
  schematic: <><path d="M4 20 20 4" /><path d="M4 14l6 6M8 10l6 6M12 6l6 6" /></>,
  cursor: <><path d="m4 4 6.5 16 2.3-6.7L19.5 11z" /><path d="m13 13 6 6" /></>,
  menu: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  play: <path d="M7 5v14l11-7z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6.5" y="5" width="3.6" height="14" rx="1" fill="currentColor" stroke="none" /><rect x="13.9" y="5" width="3.6" height="14" rx="1" fill="currentColor" stroke="none" /></>,
  radar: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12 18 6" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  wind: <><path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h7" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="1.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  doc: <><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3v5h5" /><path d="m9 15 2 2 4-4" /></>,
  ring: <circle cx="12" cy="12" r="8" strokeDasharray="2.5 2.5" />,
  square: <rect x="5" y="5" width="14" height="14" rx="1" />,
  dash: <path d="M3 12h3M9 12h3M15 12h3M21 12h1" />,
  motor: <><circle cx="12" cy="12" r="2.2" /><path d="M12 9.8C11 6 12 3 14.5 3.5c1.8.4 1.3 3.7-2.5 6.3M14.2 12.6c3.4 1.9 5.3 4.4 3.6 6.2-1.3 1.4-3.9-.8-5.6-4.6M9.8 12.6c-2.9 2.7-6 3.5-6.7 1.1-.5-1.8 2.6-3 6.7-3.3" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.4-4.4" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
};

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: 16 | 20 | 24 | number;
  /** Provide only when the icon carries meaning on its own; otherwise it is hidden from AT. */
  label?: string;
}

export function Icon({ name, size = 20, label, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
