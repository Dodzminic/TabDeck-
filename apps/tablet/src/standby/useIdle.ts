import { useEffect, useState } from 'react';

const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

/** True after `ms` without touches, keys or wheel. Any input makes it false again. */
export function useIdle(ms: number, enabled = true): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) { setIdle(false); return; }
    let t: ReturnType<typeof setTimeout>;
    const arm = () => { clearTimeout(t); t = setTimeout(() => setIdle(true), ms); };
    const poke = () => { setIdle(false); arm(); };
    for (const e of EVENTS) window.addEventListener(e, poke, { passive: true });
    arm();
    return () => { clearTimeout(t); for (const e of EVENTS) window.removeEventListener(e, poke); };
  }, [ms, enabled]);
  return idle;
}
