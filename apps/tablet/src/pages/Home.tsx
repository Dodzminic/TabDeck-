import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Button, Icon, layoutRows, type Size } from '@tabdeck/ui';
import { editReducer, initEdit } from '../edit/reducer';
import { useLongPress } from '../edit/useLongPress';
import { WidgetGallery } from '../edit/WidgetGallery';
import { useLayout, type WidgetType } from '../state/layout';
import { useLive } from '../state/live';
import { widgetDef } from '../widgets/registry';
import { layoutCells, useGrid } from './WidgetGrid';

type Drag = { id: string; page: number; startX: number; startY: number; dx: number; dy: number; active: boolean; pointer: number };

export function Home() {
  const stored = useLayout((s) => s.pages);
  const stale = useLive((s) => s.stale && s.status !== 'offline');
  const { ref, grid, box } = useGrid();
  const [st, dispatch] = useReducer(editReducer, initEdit(stored, grid.cols));
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const editing = st.editing;

  useEffect(() => dispatch({ t: 'sync', pages: stored }), [stored]);
  useEffect(() => dispatch({ t: 'cols', cols: grid.cols }), [grid.cols]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { if (!editing) { setMenu(null); setDrag(null); } }, [editing]);

  const go = (i: number) => scroller.current?.scrollTo({ left: i * scroller.current.clientWidth, behavior: 'smooth' });
  const enter = useCallback(() => { dispatch({ t: 'enter' }); navigator.vibrate?.(12); }, []);
  const lp = useLongPress(enter);

  const step = grid.cell + grid.gap;
  const onDown = (e: React.PointerEvent, id: string, pi: number) => {
    if (!editing || (e.target as HTMLElement).closest('.edit-badge, .size-menu')) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id, page: pi, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, active: false, pointer: e.pointerId });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setDrag({ ...drag, dx, dy, active: drag.active || Math.hypot(dx, dy) > 8 });
  };
  const onUp = (e: React.PointerEvent, from: { x: number; y: number }) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    if (drag.active) {
      dispatch({ t: 'move', page: drag.page, id: drag.id, x: Math.round(from.x + drag.dx / step), y: Math.round(from.y + drag.dy / step) });
      setMenu(null);
    } else setMenu((m) => (m === drag.id ? null : drag.id));
    setDrag(null);
  };

  const addWidget = (type: WidgetType, size: Size) => {
    dispatch({ t: 'add', page, type, size });
  };

  return (
    <div className={`home ${editing ? 'editing' : ''}`} ref={ref}>
      {editing && (
        <div className="edit-bar">
          <Button label="Add widget" icon="plus" onClick={() => setGallery(true)} />
          <div className="edit-bar-mid w-sub">Drag to move · tap to resize</div>
          <div className="edit-bar-right">
            <Button label="Add page" icon="plus" variant="plain" size="sm" onClick={() => { dispatch({ t: 'addPage' }); setTimeout(() => go(st.pages.length), 60); }} />
            {st.pages.length > 1 && <Button label="Delete page" icon="trash" variant="plain" size="sm" onClick={() => { dispatch({ t: 'deletePage', page }); go(Math.max(0, page - 1)); }} />}
            <Button label="Cancel" variant="plain" size="sm" onClick={() => dispatch({ t: 'cancel' })} />
            <Button label="Done" variant="solid" onClick={() => dispatch({ t: 'done' })} />
          </div>
        </div>
      )}
      <div className="pages" ref={scroller} style={{ overflowX: drag?.active ? 'hidden' : undefined }}>
        {st.pages.map((items, pi) => {
          const cells = layoutCells(items, grid);
          const rows = layoutRows(cells.map((c) => c.placed), grid.cols);
          const h = grid.pad * 2 + rows * grid.cell + Math.max(0, rows - 1) * grid.gap;
          return (
            <section key={pi} className="page" aria-label={`Home page ${pi + 1}`} style={{ width: box.w }}
              {...(!editing ? lp : {})}>
              <div className="grid-canvas" style={{ height: Math.max(h + (editing ? step * 2 : 0), box.h) }}
                onClick={(e) => { if (editing && e.target === e.currentTarget) setMenu(null); }}>
                {editing && items.length === 0 && (
                  <button type="button" className="empty-page td-glass td-press" style={{ left: grid.pad, top: grid.pad, width: box.w - grid.pad * 2 }} onClick={() => setGallery(true)}>
                    <Icon name="plus" size={28} /> Add a widget to this page
                  </button>
                )}
                {cells.map(({ inst, style, placed }, idx) => {
                  const def = widgetDef(inst.type);
                  const dragging = drag?.active && drag.id === inst.id;
                  const s = dragging
                    ? { ...style, transform: `${style.transform} translate(${drag.dx}px, ${drag.dy}px)` }
                    : style;
                  return (
                    <div key={inst.id}
                      className={`widget td-glass size-${inst.size} type-${inst.type} ${stale ? 'stale' : ''} ${dragging ? 'dragging' : ''} ${menu === inst.id ? 'menu-open' : ''}`}
                      style={{ ...s, ['--i' as string]: idx, ['--wig' as string]: `${(idx % 3) * -0.13}s` }}
                      data-widget={inst.type}
                      onPointerDown={(e) => onDown(e, inst.id, pi)}
                      onPointerMove={onMove}
                      onPointerUp={(e) => onUp(e, placed)}
                      onPointerCancel={() => setDrag(null)}>
                      <div className="wbody"><def.Comp size={inst.size} editing={editing} /></div>
                      {editing && (
                        <button type="button" className="edit-badge" aria-label={`Remove ${def.name}`}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => { e.stopPropagation(); dispatch({ t: 'remove', page: pi, id: inst.id }); }}>
                          <Icon name="minus" size={16} stroke={3} />
                        </button>
                      )}
                      {editing && menu === inst.id && (
                        <div className="size-menu td-glass" role="group" aria-label={`${def.name} size`} onPointerDown={(e) => e.stopPropagation()}>
                          {def.sizes.map((sz) => (
                            <button key={sz} type="button" aria-pressed={inst.size === sz}
                              onClick={(e) => { e.stopPropagation(); dispatch({ t: 'resize', page: pi, id: inst.id, size: sz }); }}>{sz}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      {st.pages.length > 1 && (
        <div className="page-dots" role="tablist" aria-label="Home pages">
          {st.pages.map((_, i) => (
            <button key={i} role="tab" aria-selected={i === page} aria-label={`Page ${i + 1}`} className={`pdot ${i === page ? 'on' : ''}`} onClick={() => go(i)} />
          ))}
        </div>
      )}
      <WidgetGallery open={gallery} onClose={() => setGallery(false)} onAdd={addWidget} />
    </div>
  );
}
