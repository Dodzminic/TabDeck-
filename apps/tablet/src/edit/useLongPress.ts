import { useEffect, useMemo, useRef } from 'react';

type Pt = { clientX: number; clientY: number };

/** Long-press detector: fires after `ms` unless the finger lifts or moves more than `slop` px. */
export function createLongPress({ ms = 500, slop = 10, onLong }: { ms?: number; slop?: number; onLong: () => void }) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let origin: Pt | null = null;
  const cancel = () => { if (timer) clearTimeout(timer); timer = null; origin = null; };
  return {
    down(e: Pt) {
      cancel();
      origin = { clientX: e.clientX, clientY: e.clientY };
      timer = setTimeout(() => { timer = null; origin = null; onLong(); }, ms);
    },
    move(e: Pt) {
      if (!origin) return;
      if (Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > slop) cancel();
    },
    up: cancel,
    cancel,
  };
}

export function useLongPress(onLong: () => void, ms = 500) {
  // Keep the latest callback in a ref so re-renders (e.g. a ticking clock) never cancel a press in progress.
  const cb = useRef(onLong);
  cb.current = onLong;
  const lp = useMemo(() => createLongPress({ ms, onLong: () => cb.current() }), [ms]);
  useEffect(() => () => lp.cancel(), [lp]);
  return {
    onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) lp.down(e); },
    onPointerMove: (e: React.PointerEvent) => lp.move(e),
    onPointerUp: () => lp.up(),
    onPointerCancel: () => lp.cancel(),
    onPointerLeave: () => lp.cancel(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
