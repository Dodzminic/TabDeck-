import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fitGrid, placeWidgets, sizeToUnits, type Grid, type Placed } from '@tabdeck/ui';
import type { WidgetInst } from '../state/layout';

export type Cell = { inst: WidgetInst; placed: Placed; style: React.CSSProperties };

/** Measures its box and lays widgets out on the auto-fit grid (12 / 8 / 6 columns). */
export function useGrid() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 1280, h: 640 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  return { ref, grid: fitGrid(box.w, box.h), box };
}

export function layoutCells(items: WidgetInst[], g: Grid): Cell[] {
  const placed = placeWidgets(items.map((i) => ({ id: i.id, size: i.size, ...(i.at?.[g.cols] ?? {}) })), g.cols);
  return placed.map((p, idx) => {
    const u = sizeToUnits(p.size, g.cols);
    return {
      inst: items[idx],
      placed: p,
      style: {
        width: u.w * g.cell + (u.w - 1) * g.gap,
        height: u.h * g.cell + (u.h - 1) * g.gap,
        transform: `translate(${g.pad + p.x * (g.cell + g.gap)}px, ${g.pad + p.y * (g.cell + g.gap)}px)`,
      },
    };
  });
}

export function GridPage({ children, height }: { children: ReactNode; height: number }) {
  return <div className="grid-page" style={{ minHeight: height }}>{children}</div>;
}
