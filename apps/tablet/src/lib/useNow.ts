import { useEffect, useState } from 'react';
/** The current time, updated on each new second (or minute). */
export function useNow(every: 'second' | 'minute' = 'second') {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const step = every === 'second' ? 1000 : 60000;
    const schedule = () => {
      const d = new Date();
      t = setTimeout(() => { setNow(new Date()); schedule(); }, step - (d.getTime() % step) + 5);
    };
    schedule();
    return () => clearTimeout(t);
  }, [every]);
  return now;
}
