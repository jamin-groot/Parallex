"use client";

import { useId, type ReactNode } from "react";
import { Icon, type IconName } from "../icons";
import { Chip, SignalBars, StatusDot, type Tone } from "./primitives";

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

/* ---------- Top bar item (A/B header) ---------- */
export function TopBarItem({ icon, label, value, children }: { icon?: IconName; label: string; value?: ReactNode; children?: ReactNode }) {
  return (
    <div className="px-topitem">
      {icon && <Icon name={icon} size={22} />}
      <dl>
        <dt>{label}</dt>
        <dd>{children ?? value}</dd>
      </dl>
    </div>
  );
}

/* ---------- KPI tile (A overview) ---------- */
export function KpiTile({ label, value, chart, href }: { label: string; value: ReactNode; chart?: ReactNode; href?: string }) {
  const body = (
    <>
      <span className="px-kpi__label">{label}</span>
      <span className="px-kpi__value">{value}</span>
      {chart && <span className="px-kpi__chart">{chart}</span>}
    </>
  );
  return href ? <a className="px-kpi" href={href}>{body}</a> : <div className="px-kpi">{body}</div>;
}

/* ---------- Health tile (A platform health) ---------- */
export function HealthTile({ label, value, tone, onSelect }: { label: string; value: string; tone: Tone; onSelect?: () => void }) {
  return (
    <button type="button" className="px-health" onClick={onSelect} aria-label={`${label} ${value}, ${tone === "success" ? "nominal" : "needs attention"}`}>
      <span className={cx("px-dot", "px-dot--halo", `px-dot--${tone}`)} aria-hidden="true" />
      <span className="px-health__label">{label}</span>
      <span className="px-health__value">{value}</span>
    </button>
  );
}

/* ---------- Data row tile (A fleet list / event log) ---------- */
export function RowTile({
  cells, selected, alert, faded, onSelect, label,
}: { cells: ReactNode[]; selected?: boolean; alert?: boolean; faded?: boolean; onSelect?: () => void; label: string }) {
  return (
    <tr
      className={cx("px-row", selected && "is-selected", alert && "px-row--alert", faded && "px-row--faded")}
      aria-selected={onSelect ? !!selected : undefined}
    >
      {cells.map((c, i) =>
        i === 0 && onSelect ? (
          <th key={i} scope="row">
            <button type="button" className="px-row__btn" onClick={onSelect} aria-label={label}>
              {c}
            </button>
          </th>
        ) : (
          <td key={i}>{c}</td>
        ),
      )}
    </tr>
  );
}

/* ---------- Asset card (A bottom-right) ---------- */
export function AssetCard({
  id, status, statusTone, statusIcon = "play", image, metric, metricLabel, signal, signalTone, href, selected,
}: {
  id: string; status: string; statusTone: Tone; statusIcon?: IconName; image: ReactNode; metric: string; metricLabel: string;
  signal: number; signalTone: Tone; href: string; selected?: boolean;
}) {
  return (
    <a className={cx("px-asset", selected && "is-selected")} href={href} aria-current={selected ? "true" : undefined}>
      <span className="px-asset__id">{id}</span>
      <Chip tone={statusTone} icon={statusIcon} variant="soft">{status}</Chip>
      <span className="px-asset__img">{image}</span>
      <span className="px-asset__foot">
        <span aria-label={metricLabel}>{metric}</span>
        <SignalBars level={signal} tone={signalTone} label={`Document coverage ${signal} of 4`} />
      </span>
    </a>
  );
}

/* ---------- Legend toggle (A bottom legend) ---------- */
export function LegendToggle({ icon, label, checked, onChange, swatch }: { icon: IconName; label: string; checked: boolean; onChange: (v: boolean) => void; swatch?: string }) {
  return (
    <label className={cx("px-legend__item", !checked && "is-off")}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="px-sr-only" />
      <span style={swatch ? { color: swatch } : undefined}><Icon name={icon} size={18} /></span>
      {label}
      <span className="px-sr-only">{checked ? " (shown)" : " (hidden)"}</span>
    </label>
  );
}

/* ---------- Ring annotation (A map overlay) ---------- */
export type RingTone = "orange" | "green" | "teal";

export interface RingAnnotationProps {
  x: number;
  y: number;
  radius: number;
  tone: RingTone;
  title: string;
  bandLabel: string;
  chip?: string;
  count?: number;
  selected?: boolean;
  outerRing?: boolean;
  onSelect: () => void;
  onOpen: () => void;
}

const ringColor: Record<RingTone, string> = { orange: "var(--ring-orange)", green: "var(--ring-green)", teal: "var(--ring-teal)" };
const pt = (c: number, r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [c + r * Math.sin(a), c - r * Math.cos(a)];
};

export function RingAnnotation({ x, y, radius: R, tone, title, bandLabel, chip, count, selected, outerRing, onSelect, onOpen }: RingAnnotationProps) {
  const id = useId().replace(/:/g, "");
  const pad = outerRing ? R * 0.5 + 10 : 34;
  const S = (R + pad) * 2;
  const c = S / 2;
  const col = ringColor[tone];
  const bandR = R + 1;
  const [bx1, by1] = pt(c, bandR, -78);
  const [bx2, by2] = pt(c, bandR, -8);
  const [tx1, ty1] = pt(c, bandR - 4, -76);
  const [tx2, ty2] = pt(c, bandR - 4, -10);
  const arrow = (deg: number) => {
    const [ax, ay] = pt(c, R, deg);
    return <path key={deg} d="M-5 -5 L6 0 L-5 5 Z" fill={col} transform={`translate(${ax} ${ay}) rotate(${deg})`} />;
  };
  const [badgeX, badgeY] = pt(c, R, 38);
  const [countX, countY] = pt(c, R, -112);

  return (
    <div className={cx("px-ring", `px-ring--${tone}`, selected && "is-selected")} style={{ left: x - c, top: y - c, width: S, height: S }}>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} aria-hidden="true" className="px-ring__svg">
        <defs>
          <radialGradient id={`f${id}`}>
            <stop offset="0.55" stopColor={col} stopOpacity={0.03} />
            <stop offset="1" stopColor={col} stopOpacity={0.32} />
          </radialGradient>
          <path id={`p${id}`} d={`M${tx1} ${ty1} A${bandR - 4} ${bandR - 4} 0 0 1 ${tx2} ${ty2}`} />
        </defs>
        {outerRing && <circle cx={c} cy={c} r={R * 1.45} fill="none" stroke={col} strokeOpacity={0.6} strokeDasharray="1.5 4" />}
        {outerRing && <circle cx={c} cy={c} r={R * 1.18} fill="none" stroke={col} strokeOpacity={0.45} strokeDasharray="1.5 4" />}
        <circle cx={c} cy={c} r={R} fill={`url(#f${id})`} />
        <circle cx={c} cy={c} r={R} fill="none" stroke={col} strokeWidth={2} className="px-ring__stroke" />
        <path d={`M${bx1} ${by1} A${bandR} ${bandR} 0 0 1 ${bx2} ${by2}`} fill="none" stroke={col} strokeWidth={19} strokeLinecap="butt" opacity={0.92} />
        <text className="px-ring__band" dy={4}>
          <textPath href={`#p${id}`} startOffset="50%" textAnchor="middle">{bandLabel}</textPath>
        </text>
        {[64, 160, 248].map(arrow)}
      </svg>

      <button type="button" className="px-ring__badge" style={{ left: badgeX - 22, top: badgeY - 22 }} onClick={onSelect} aria-pressed={!!selected} aria-label={`Select ${title}`}>
        <Icon name="fleet" size={22} />
      </button>
      <span className="px-ring__title" style={{ left: badgeX + 28, top: badgeY - 13 }} aria-hidden="true">{title}</span>

      <button type="button" className="px-ring__center" style={{ left: c - 19, top: c - 19 }} onClick={onOpen} aria-label={`Open comparison for ${title}`}>
        <Icon name="refresh" size={18} />
      </button>
      {chip && (
        <span className="px-ring__chip" style={{ left: c + 6, top: c + 14 }}>
          <span aria-hidden="true" />{chip}
        </span>
      )}
      {count ? <span className="px-ring__count" style={{ left: countX - 10, top: countY - 10 }} aria-label={`${count} open findings`}>{count}</span> : null}
    </div>
  );
}

/* ---------- Module card (B bottom row) ---------- */
export function ModuleCard({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <article className={cx("px-module", className)} aria-label={label}>
      {children}
    </article>
  );
}

export function StatGrid({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <dl className="px-statgrid">
      {items.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export { StatusDot };
