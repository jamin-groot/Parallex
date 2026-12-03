import { useId, type ReactNode } from "react";

/**
 * Charts follow Visual PRD §7: units, data time, accessible table alternative.
 * Each chart renders a visually hidden <table> with the same series.
 */

function SrTable({ caption, head, rows }: { caption: string; head: string[]; rows: Array<Array<string | number>> }) {
  return (
    // Wrapped: a table ignores width: 1px, so hiding the table itself still widens the page.
    <div className="px-sr-only">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

const pathFrom = (pts: Array<[number, number]>) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/* ---------- Sparkline: orange line (A) or green area with dots (A secure link) ---------- */
export function Sparkline({
  data, tone = "alert", area = false, dots = false, width = 110, height = 40, label,
}: { data: number[]; tone?: "alert" | "success"; area?: boolean; dots?: boolean; width?: number; height?: number; label: string }) {
  const gid = useId();
  const min = Math.min(...data), max = Math.max(...data);
  const pts = data.map((v, i): [number, number] => [
    (i / Math.max(1, data.length - 1)) * width,
    height - 4 - ((v - min) / Math.max(1e-9, max - min)) * (height - 10),
  ]);
  const color = tone === "alert" ? "var(--accent-alert-strong)" : "var(--chart-green)";
  return (
    <>
      <svg className="px-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity={0.55} />
            <stop offset="1" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {(area || tone === "alert") && <path d={`${pathFrom(pts)} L${width} ${height} L0 ${height} Z`} fill={`url(#${gid})`} opacity={area ? 1 : 0.6} />}
        <path d={pathFrom(pts)} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
        {dots && pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4} fill={color} />)}
      </svg>
      <SrTable caption={label} head={["Point", "Value"]} rows={data.map((v, i) => [i + 1, v])} />
    </>
  );
}

/* ---------- Spark bars: green bars with orange tail (A "Drones online") ---------- */
export function SparkBars({ data, alertTail = 2, width = 120, height = 44, label }: { data: number[]; alertTail?: number; width?: number; height?: number; label: string }) {
  const max = Math.max(...data);
  const bw = width / data.length;
  return (
    <>
      <svg className="px-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        {data.map((v, i) => {
          const h = Math.max(2, (v / max) * (height - 2));
          const alert = i >= data.length - alertTail;
          return <rect key={i} x={i * bw + 1} y={height - h} width={bw - 3} height={h} rx={1} fill={alert ? "var(--accent-alert-strong)" : "var(--p-green-500)"} opacity={0.6 + 0.4 * (i / data.length)} />;
        })}
      </svg>
      <SrTable caption={label} head={["Period", "Value"]} rows={data.map((v, i) => [i + 1, v])} />
    </>
  );
}

/* ---------- Striped bar chart (B "Payload status") ---------- */
export function StripedBarChart({
  data, yLabel, unit = "%", caption,
}: { data: Array<{ label: string; value: number }>; yLabel: string; unit?: string; caption: string }) {
  const W = 400, H = 120, L = 52, B = 22;
  const ticks = [0, 25, 50, 75, 100];
  const cw = (W - L) / (data.length + 0.6);
  const y = (v: number) => H - B - (v / 100) * (H - B - 6);
  const pid = useId();
  return (
    <figure className="px-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true">
        <defs>
          <pattern id={pid} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="rgba(127,211,110,.28)" />
            <rect y="0" width="6" height="1" fill="rgba(178,237,176,.55)" />
          </pattern>
        </defs>
        <rect x={L} y={6} width={W - L} height={H - B - 6} fill="rgba(0,0,0,.35)" />
        <text x={10} y={(H - B) / 2} transform={`rotate(-90 10 ${(H - B) / 2})`} className="px-chart__axis" textAnchor="middle">{yLabel}</text>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L - 6} x2={W} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeDasharray="1.5 3" />
            <text x={L - 12} y={y(t) + 3.5} className="px-chart__tick" textAnchor="end">{t}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + cw * 0.3 + i * cw;
          return (
            <g key={d.label}>
              <line x1={x + cw / 2} x2={x + cw / 2} y1={6} y2={H - B} stroke="var(--chart-grid)" strokeDasharray="1.5 3" />
              <rect x={x} y={y(d.value)} width={cw - 2} height={H - B - y(d.value)} fill={`url(#${pid})`} />
              <rect x={x} y={y(d.value)} width={cw - 2} height={1.6} fill="var(--chart-green)" />
              <text x={x + cw / 2} y={H - B - 6} className="px-chart__value" textAnchor="middle">{d.value}{unit}</text>
              <text x={x + cw / 2} y={H - 5} className="px-chart__tick" textAnchor="middle">{d.label}</text>
            </g>
          );
        })}
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="var(--text-muted)" />
      </svg>
      <SrTable caption={caption} head={["Category", `Value (${unit})`]} rows={data.map((d) => [d.label, d.value])} />
    </figure>
  );
}

/* ---------- Area line chart with axes (B "Telemetry bandwidth") ---------- */
export function AreaLineChart({
  data, xLabels, yTicks, yLabel, caption, aside,
}: { data: number[]; xLabels: string[]; yTicks: number[]; yLabel: string; caption: string; aside?: ReactNode }) {
  const W = 280, H = 120, L = 34, B = 20;
  const max = Math.max(...yTicks);
  const x = (i: number) => L + (i / (data.length - 1)) * (W - L - 4);
  const y = (v: number) => H - B - (v / max) * (H - B - 6);
  const pts = data.map((v, i): [number, number] => [x(i), y(v)]);
  const gid = useId();
  return (
    <figure className="px-chart px-chart--aside">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.28} />
            <stop offset="1" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
        </defs>
        <text x={8} y={(H - B) / 2} transform={`rotate(-90 8 ${(H - B) / 2})`} className="px-chart__axis" textAnchor="middle">{yLabel}</text>
        {yTicks.map((t) => (
          <text key={t} x={L - 8} y={y(t) + 3.5} className="px-chart__tick" textAnchor="end">{t}</text>
        ))}
        <path d={`${pathFrom(pts)} L${x(data.length - 1)} ${H - B} L${L} ${H - B} Z`} fill={`url(#${gid})`} />
        <path d={pathFrom(pts)} fill="none" stroke="var(--text-secondary)" strokeWidth={1.3} />
        <line x1={L} x2={W} y1={H - B} y2={H - B} stroke="var(--chart-grid)" />
        {xLabels.map((l, i) => (
          <text key={l} x={L + 14 + (i / (xLabels.length - 1)) * (W - L - 34)} y={H - 4} className="px-chart__tick" textAnchor="middle">{l}</text>
        ))}
      </svg>
      {aside && <div className="px-chart__aside">{aside}</div>}
      <SrTable caption={caption} head={["Sample", yLabel]} rows={data.map((v, i) => [i + 1, v])} />
    </figure>
  );
}

/* ---------- Heat bars (B "Engine status") ---------- */
export function HeatBars({ data, xLabels, yLabel, caption }: { data: number[]; xLabels: string[]; yLabel: string; caption: string }) {
  const W = 480, H = 140, L = 44, B = 22;
  const bw = (W - L) / data.length;
  const color = (v: number) => (v > 85 ? "#d8604a" : v > 72 ? "#e58f4a" : v > 60 ? "#d7b545" : "#7fd36e");
  const y = (v: number) => H - B - (v / 100) * (H - B - 6);
  return (
    <figure className="px-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true">
        <text x={10} y={(H - B) / 2} transform={`rotate(-90 10 ${(H - B) / 2})`} className="px-chart__axis" textAnchor="middle">{yLabel}</text>
        {[0, 25, 50, 75, 100].map((t) => (
          <text key={t} x={L - 10} y={y(t) + 3.5} className="px-chart__tick" textAnchor="end">{t}</text>
        ))}
        {data.map((_, i) => (
          <line key={`g${i}`} x1={L + i * bw + bw / 2} x2={L + i * bw + bw / 2} y1={6} y2={H - B} stroke="rgba(255,255,255,.06)" />
        ))}
        {data.map((v, i) => (
          <rect key={i} x={L + i * bw + 1} y={y(v)} width={bw - 2.5} height={H - B - y(v)} rx={1} fill={color(v)} opacity={0.88} />
        ))}
        {xLabels.map((l, i) => (
          <text key={l} x={L + 14 + (i / (xLabels.length - 1)) * (W - L - 30)} y={H - 5} className="px-chart__tick" textAnchor="middle">{l}</text>
        ))}
      </svg>
      <SrTable caption={caption} head={["Sample", yLabel]} rows={data.map((v, i) => [xLabels[Math.floor((i / data.length) * xLabels.length)] ?? i, v])} />
    </figure>
  );
}

/* ---------- Compass (A map controls, B flight environment) ---------- */
const r2 = (n: number) => Math.round(n * 100) / 100;

export function Compass({ bearing, size = 96, onReset, label = "Reset bearing to north" }: { bearing: number; size?: number; onReset?: () => void; label?: string }) {
  const r = size / 2;
  const svg = (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={r} cy={r} r={r - 2} fill="rgba(0,0,0,.35)" stroke="rgba(255,255,255,.35)" />
      <circle cx={r} cy={r} r={r - 12} fill="none" stroke="rgba(255,255,255,.18)" strokeDasharray="1 4" />
      {Array.from({ length: 36 }, (_, i) => {
        const a = (i * 10 * Math.PI) / 180;
        const l = i % 9 === 0 ? 6 : 3;
        return <line key={i} x1={r2(r + Math.sin(a) * (r - 3))} y1={r2(r - Math.cos(a) * (r - 3))} x2={r2(r + Math.sin(a) * (r - 3 - l))} y2={r2(r - Math.cos(a) * (r - 3 - l))} stroke="rgba(255,255,255,.45)" />;
      })}
      {(["N", "E", "S", "W"] as const).map((d, i) => {
        const a = (i * 90 * Math.PI) / 180;
        return <text key={d} x={r2(r + Math.sin(a) * (r - 16))} y={r2(r - Math.cos(a) * (r - 16) + 4)} textAnchor="middle" className="px-compass__dir">{d}</text>;
      })}
      <g transform={`rotate(${-bearing} ${r} ${r})`}>
        <path d={`M${r} ${r - (r - 22)} L${r + 5} ${r} L${r} ${r - 3} L${r - 5} ${r} Z`} fill="var(--accent-alert-strong)" />
        <circle cx={r} cy={r} r={2.2} fill="var(--text-primary)" />
      </g>
    </svg>
  );
  if (!onReset) return <span role="img" aria-label={`Bearing ${Math.round(bearing)} degrees`}>{svg}</span>;
  return (
    <button type="button" className="px-compass" onClick={onReset} aria-label={`${label}. Current bearing ${Math.round(bearing)} degrees`} title={label}>
      {svg}
    </button>
  );
}
