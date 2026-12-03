// V06/V08: verify foreground/background pairs for the dark theme (evidence-based) and light theme.
// Translucent surfaces are composited over the darkest and lightest map backdrops they can sit on.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const blend = ([r, g, b, a], bg) => bg.map((c, i) => Math.round([r, g, b][i] * a + c * (1 - a)));
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const backdrops = { darkMap: hex("#0b0c0c"), brightMap: hex("#8a8a80") };
const panel = [42, 42, 44, 0.86];
const raised = [79, 76, 77, 0.5];
const surfaces = {};
for (const [k, bd] of Object.entries(backdrops)) {
  surfaces[`panel/${k}`] = blend(panel, bd);
  surfaces[`raised/${k}`] = blend(raised, blend(panel, bd));
}
const fg = {
  "text-primary": ["#ededed", 4.5], "text-secondary": ["#bcbcbc", 4.5], "text-muted": ["#b0b0b1", 4.5],
  accent: ["#9fe3a2", 4.5], "accent-alert": ["#ff9255", 4.5], "status-success": ["#9fe3a2", 4.5],
  "status-dot (non-text)": ["#a9ca69", 3], focus: ["#a5d3ff", 3],
};
const light = [
  ["#15221a", "#ffffff", 4.5], ["#455850", "#ffffff", 4.5], ["#17633f", "#ffffff", 4.5], ["#a2431a", "#ffffff", 4.5],
  ["#095aa1", "#f1f4f2", 3], ["#455850", "#e7eee9", 4.5],
];
let fail = 0;
for (const [s, bg] of Object.entries(surfaces)) for (const [name, [c, min]] of Object.entries(fg)) {
  const r = ratio(hex(c), bg); const ok = r >= min; if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"} dark  ${name.padEnd(22)} on ${s.padEnd(18)} ${r.toFixed(2)} (min ${min})`);
}
for (const [c, b, min] of light) { const r = ratio(hex(c), hex(b)); const ok = r >= min; if (!ok) fail++; console.log(`${ok ? "PASS" : "FAIL"} light ${c} on ${b} ${r.toFixed(2)} (min ${min})`); }
if (fail) { console.error(`${fail} contrast pair(s) below minimum`); process.exit(1); }
