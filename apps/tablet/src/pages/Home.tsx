import { useEffect, useRef, useState } from 'react';
import { layoutRows } from '@tabdeck/ui';
import { useLayout } from '../state/layout';
import { useLive } from '../state/live';
import { widgetDef } from '../widgets/registry';
import { layoutCells, useGrid } from './WidgetGrid';

export function Home() {
  const pages = useLayout((s) => s.pages);
  const stale = useLive((s) => s.stale && s.status !== 'offline');
  const { ref, grid, box } = useGrid();
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, []);
  const go = (i: number) => scroller.current?.scrollTo({ left: i * (scroller.current.clientWidth), behavior: 'smooth' });

  return (
    <div className="home" ref={ref}>
      <div className="pages" ref={scroller}>
        {pages.map((items, pi) => {
          const cells = layoutCells(items, grid);
          const rows = layoutRows(cells.map((c) => c.placed), grid.cols);
          const h = grid.pad * 2 + rows * grid.cell + (rows - 1) * grid.gap;
          return (
            <section key={pi} className="page" aria-label={`Home page ${pi + 1}`} style={{ width: box.w }}>
              <div className="grid-canvas" style={{ height: Math.max(h, box.h) }}>
                {cells.map(({ inst, style }, idx) => {
                  const def = widgetDef(inst.type);
                  return (
                    <div key={inst.id} className={`widget td-glass size-${inst.size} type-${inst.type} ${stale ? 'stale' : ''}`}
                      style={{ ...style, ['--i' as string]: idx }} data-widget={inst.type}>
                      <def.Comp size={inst.size} />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      {pages.length > 1 && (
        <div className="page-dots" role="tablist" aria-label="Home pages">
          {pages.map((_, i) => (
            <button key={i} role="tab" aria-selected={i === page} aria-label={`Page ${i + 1}`} className={`pdot ${i === page ? 'on' : ''}`} onClick={() => go(i)} />
          ))}
        </div>
      )}
    </div>
  );
}
