import { useNow } from '../lib/useNow';
import type { WidgetProps } from './types';

export function CalendarWidget({ size }: WidgetProps) {
  const now = useNow('minute');
  const y = now.getFullYear();
  const m = now.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells = Array.from({ length: first + days }, (_, i) => (i < first ? null : i - first + 1));
  if (size === 'S') {
    return (
      <div className="w-cal s">
        <div className="cal-dow">{now.toLocaleDateString('en-GB', { weekday: 'long' })}</div>
        <div className="cal-day">{now.getDate()}</div>
        <div className="w-sub">{now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div>
      </div>
    );
  }
  return (
    <div className={`w-cal ${size}`}>
      <div className="w-head"><span className="cal-month">{now.toLocaleDateString('en-GB', { month: 'long' })}</span><span className="w-sub">{y}</span></div>
      <div className="cal-grid" role="grid" aria-label="This month">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={`h${i}`} className="cal-h">{d}</span>)}
        {cells.map((d, i) => <span key={i} className={`cal-c ${d === now.getDate() ? 'today' : ''}`}>{d ?? ''}</span>)}
      </div>
    </div>
  );
}
