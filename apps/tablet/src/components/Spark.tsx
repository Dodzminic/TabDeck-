/** A smooth area sparkline over the last samples. Null samples break the line. */
export function Spark({ values, max = 100, color, height = 60, fill = true, label }: { values: (number | null)[]; max?: number; color: string; height?: number; fill?: boolean; label: string }) {
  const w = 300;
  const n = Math.max(values.length, 2);
  const pts = values.map((v, i) => (v === null ? null : [(i / (n - 1)) * w, height - (Math.min(v, max) / max) * (height - 4) - 2] as const));
  let d = '';
  let area = '';
  let seg: (readonly [number, number])[] = [];
  const flush = () => {
    if (seg.length < 2) { seg = []; return; }
    let p = `M${seg[0][0].toFixed(1)},${seg[0][1].toFixed(1)}`;
    for (let i = 1; i < seg.length; i++) {
      const [x0, y0] = seg[i - 1];
      const [x1, y1] = seg[i];
      const cxp = (x0 + x1) / 2;
      p += ` C${cxp.toFixed(1)},${y0.toFixed(1)} ${cxp.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
    }
    d += p;
    area += `${p} L${seg.at(-1)![0].toFixed(1)},${height} L${seg[0][0].toFixed(1)},${height} Z`;
    seg = [];
  };
  for (const p of pts) (p ? seg.push(p) : flush());
  flush();
  const gid = `g${label.replace(/\W/g, '')}`;
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label={label} style={{ height }}>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.45" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && area && <path d={area} fill={`url(#${gid})`} />}
      {d && <path d={d} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
    </svg>
  );
}
