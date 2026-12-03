"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { Button, Icon, TopBarItem, type IconName } from "@parallax/ui";

interface NavItem { key: string; label: string; icon: IconName; href?: string; pending?: string }

/** Primary navigation (Visual PRD §4). Every module is routed; pending items render disabled if a module is withheld (V07). */
export function Rail({ org }: { org: string }) {
  const path = usePathname();
  const items: NavItem[] = [
    { key: "workspace", label: "Map", icon: "map", href: `/org/${org}/workspace` },
    { key: "operations", label: "Operations", icon: "radar", href: `/org/${org}/operations` },
    { key: "aircraft", label: "Aircraft", icon: "fleet", href: `/org/${org}/aircraft` },
    { key: "surveys", label: "Surveys", icon: "survey", href: `/org/${org}/surveys` },
    { key: "engineering", label: "Engineering", icon: "doc", href: `/org/${org}/engineering` },
    { key: "maintenance", label: "Maintenance", icon: "maintenance", href: `/org/${org}/maintenance` },
    { key: "safety", label: "Safety", icon: "safety", href: `/org/${org}/safety` },
    { key: "analytics", label: "Analytics", icon: "analytics", href: `/org/${org}/analytics` },
    { key: "reports", label: "Reports", icon: "logs", href: `/org/${org}/reports` },
    { key: "assistant", label: "Assistant", icon: "sparkle", href: `/org/${org}/assistant` },
    { key: "admin", label: "Admin", icon: "gear", href: `/org/${org}/admin` },
  ];
  return (
    <nav className="rail" aria-label="Primary">
      <Link href={`/org/${org}/workspace`} className="rail__logo" aria-label="PARALLAX home">
        <ParallaxMark />
      </Link>
      <ul>
        {items.map((it) => {
          const active = it.href ? path.startsWith(it.href) : false;
          return (
            <li key={it.key}>
              {it.href ? (
                <Link href={it.href} className={`rail__item${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined}>
                  <Icon name={it.icon} size={22} />
                  <span>{it.label}</span>
                </Link>
              ) : (
                <span className="rail__item is-pending" aria-disabled="true" title={it.pending} tabIndex={0} aria-describedby={`rail-${it.key}`}>
                  <Icon name={it.icon} size={22} />
                  <span>{it.label}</span>
                  <span id={`rail-${it.key}`} className="px-sr-only">{it.pending}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Original PARALLAX mark: two offset parallelograms (parallax shift). */
export function ParallaxMark() {
  return (
    <svg width="54" height="26" viewBox="0 0 54 26" aria-hidden="true">
      <path d="M8 2h22l-6 10H2z" fill="#fff" />
      <path d="M22 14h22l-6 10H16z" fill="#fff" opacity=".55" />
      <path d="M36 2h16l-6 10H30z" fill="var(--accent-alert-strong)" />
    </svg>
  );
}

const subscribeSecond = (cb: () => void) => {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
};
const nowSecond = () => Math.floor(Date.now() / 1000);

/** UTC clock; renders a placeholder on the server to avoid hydration drift. */
export function UtcClock() {
  const sec = useSyncExternalStore(subscribeSecond, nowSecond, () => null);
  const iso = sec === null ? null : new Date(sec * 1000).toISOString();
  return <time dateTime={iso ?? undefined}>{iso ? iso.slice(11, 19) : "--:--:--"}</time>;
}

export function TopBar({ children, leading, overlay }: { children: ReactNode; leading?: ReactNode; overlay?: boolean }) {
  const path = usePathname();
  const m = /^\/org\/([^/]+)(?:\/aircraft\/([^/]+))?/.exec(path);
  const askHref = m ? `/org/${m[1]}/assistant${m[2] ? `?asset=${encodeURIComponent(m[2])}` : ""}` : "#";
  return (
    <header className={`topbar${overlay ? " topbar--overlay" : ""}`}>
      {leading}
      <div className="topbar__items">{children}</div>
      <div className="topbar__actions">
        <Link href={askHref} className="px-btn px-btn--icon topbar__assistant" aria-label={m?.[2] ? `Ask the assistant about ${m[2]}` : "Ask the assistant"} title="Ask the assistant">
          <Icon name="sparkle" size={20} />
        </Link>
        <Button iconOnly icon="jobs" label="Background jobs: none running" />
        <Button iconOnly icon="gear" label="Workspace settings (arrives in increment 4)" aria-disabled="true" />
      </div>
    </header>
  );
}

export { TopBarItem };
