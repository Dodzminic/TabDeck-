/** A gauge ring. `value` 0–100 or null (shows "—" and an empty track). */
export function Ring({ value, label, color, size = 96, stroke = 9, text }: { value: number | null; label: string; color: string; size?: number; stroke?: number; text?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label} ${value === null ? 'not available' : Math.round(v) + '%'}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="ring-track" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - v / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="ring-value" style={{ filter: `drop-shadow(0 0 6px ${color}55)` }} />
      </svg>
      <div className="ring-text" style={{ fontSize: size * 0.22 }}>{text ?? (value === null ? '—' : `${Math.round(v)}`)}<small>{value === null || text ? '' : '%'}</small></div>
    </div>
  );
}
