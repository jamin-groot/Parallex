"use client";

import { useId, useRef, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Icon, type IconName } from "../icons";

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

/* ---------- Panel ---------- */
export interface PanelProps {
  title?: string;
  icon?: IconName;
  action?: ReactNode;
  glow?: "alert" | "success";
  className?: string;
  children: ReactNode;
  /** Use "section" with a heading for landmarks; defaults to section. */
  as?: "section" | "div";
}

export function Panel({ title, icon, action, glow, className, children, as = "section" }: PanelProps) {
  const id = useId();
  const Tag = as;
  return (
    <Tag className={cx("px-panel", glow && `px-panel--glow-${glow}`, className)} aria-labelledby={title ? id : undefined}>
      {title && (
        <header className="px-panel__header">
          <h2 id={id} className="px-label">
            {icon && <Icon name={icon} size={18} />}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </Tag>
  );
}

/* ---------- Section label (outside panels, video B) ---------- */
export function SectionLabel({ icon, children, as: Tag = "h2" }: { icon?: IconName; children: ReactNode; as?: "h2" | "h3" }) {
  return (
    <Tag className="px-label px-label--bare">
      {icon && <Icon name={icon} size={18} />}
      {children}
    </Tag>
  );
}

/* ---------- Status ---------- */
export type Tone = "success" | "alert" | "info" | "neutral" | "caution";

export function StatusDot({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span className="px-status">
      <span className={cx("px-dot", `px-dot--${tone}`)} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function Chip({ tone = "neutral", icon, children, variant = "outline" }: { tone?: Tone; icon?: IconName; children: ReactNode; variant?: "outline" | "soft" }) {
  return (
    <span className={cx("px-chip", `px-chip--${tone}`, `px-chip--${variant}`)}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

export function Badge({ count, label }: { count: number; label: string }) {
  return (
    <span className="px-badge" aria-label={label}>
      {count}
    </span>
  );
}

/* ---------- Buttons ---------- */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "quiet" | "danger" | "tile";
  icon?: IconName;
  iconOnly?: boolean;
  /** Required for icon-only buttons. */
  label?: string;
}

export function Button({ variant = "secondary", icon, iconOnly, label, children, className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx("px-btn", `px-btn--${variant}`, iconOnly && "px-btn--icon", className)}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      {...rest}
    >
      {icon && <Icon name={icon} size={iconOnly ? 20 : 16} />}
      {!iconOnly && children}
    </button>
  );
}

/* ---------- Segmented tabs / toggle ---------- */
export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  badge?: number;
  badgeLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  variant = "neutral",
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** neutral = grey pill (event log); accent = orange fill (2D/3D); outline = orange outline (view modes) */
  variant?: "neutral" | "accent" | "outline";
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + options.length) % options.length;
    const next = options[n];
    if (next) onChange(next.value);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={cx("px-seg", `px-seg--${variant}`)}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            className={cx("px-seg__item", on && "is-on")}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {o.icon && <Icon name={o.icon} size={16} />}
            {o.label}
            {o.badge ? <Badge count={o.badge} label={o.badgeLabel ?? `${o.badge} new`} /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Key/value rows (video B list rows) ---------- */
export function KeyValueRow({ icon, label, value, tone, children }: { icon?: IconName; label: string; value?: ReactNode; tone?: Tone; children?: ReactNode }) {
  return (
    <div className="px-kv">
      <dt>
        {icon && <Icon name={icon} size={18} />}
        {label}
      </dt>
      <dd className={tone ? `px-tone--${tone}` : undefined}>{children ?? value}</dd>
    </div>
  );
}

/* ---------- Progress bar (battery-style) ---------- */
export function MeterBar({ value, tone = "alert", label }: { value: number; tone?: Tone; label: string }) {
  return (
    <span className="px-meterbar" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span className={`px-meterbar__fill px-meterbar__fill--${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}

/* ---------- Signal bars ---------- */
export function SignalBars({ level, max = 4, tone = "success", label }: { level: number; max?: number; tone?: Tone; label: string }) {
  return (
    <span className={`px-signal px-tone--${tone}`} role="img" aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < level ? "is-on" : undefined} style={{ height: 4 + i * 3 }} />
      ))}
    </span>
  );
}

/* ---------- Segmented readiness meter (video B "System readiness") ---------- */
export function SegmentMeter({ value, segments = 10, label }: { value: number; segments?: number; label: string }) {
  const lit = Math.round((value / 100) * segments);
  return (
    <div className="px-segmeter" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="px-segmeter__track">
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={i < lit ? "is-on" : undefined} />
        ))}
      </div>
      <span className="px-segmeter__value">{value}%</span>
    </div>
  );
}

/* ---------- Status list (video B) ---------- */
export function StatusList({ items }: { items: Array<{ id: string; label: string; status: string; tone: Tone }> }) {
  return (
    <ul className="px-statuslist">
      {items.map((it) => (
        <li key={it.id}>
          <span className={cx("px-dot", "px-dot--halo", `px-dot--${it.tone}`)} aria-hidden="true" />
          <span className="px-statuslist__label">{it.label}</span>
          <span className={`px-statuslist__status px-tone--${it.tone}`}>{it.status}</span>
        </li>
      ))}
    </ul>
  );
}
