import { placeWidgets, sizeToUnits, type Size } from '@tabdeck/ui';
import { useLayout, type WidgetInst, type WidgetType } from '../state/layout';
import { WIDGET_SIZES } from '../state/widgetSizes';

export type EditState = { editing: boolean; cols: number; pages: WidgetInst[][]; saved: WidgetInst[][] };

export type EditAction =
  | { t: 'enter' }
  | { t: 'done' }
  | { t: 'cancel' }
  | { t: 'cols'; cols: number }
  | { t: 'sync'; pages: WidgetInst[][] }
  | { t: 'remove'; page: number; id: string }
  | { t: 'add'; page: number; type: WidgetType; size: Size; id?: string }
  | { t: 'resize'; page: number; id: string; size?: Size }
  | { t: 'move'; page: number; id: string; x: number; y: number }
  | { t: 'addPage' }
  | { t: 'deletePage'; page: number };

export const initEdit = (pages: WidgetInst[][], cols: number): EditState => ({ editing: false, cols, pages, saved: pages });

/**
 * Re-flows one page for the current column count and stores the result as that count's positions.
 * Other column counts' positions are dropped so they re-flow from the new reading order.
 */
function normalize(items: WidgetInst[], cols: number): WidgetInst[] {
  const placed = placeWidgets(items.map((w) => ({ id: w.id, size: w.size, ...(w.at?.[cols] ?? {}) })), cols);
  const out = items.map((w, i) => ({ ...w, at: { [cols]: { x: placed[i].x, y: placed[i].y } } }));
  return out.sort((a, b) => a.at[cols].y - b.at[cols].y || a.at[cols].x - b.at[cols].x);
}

const uid = (type: string) => `${type}-${Math.random().toString(36).slice(2, 8)}`;

function onPage(s: EditState, page: number, f: (items: WidgetInst[]) => WidgetInst[]): EditState {
  const pages = s.pages.map((p, i) => (i === page ? normalize(f(p), s.cols) : p));
  return { ...s, pages };
}

export function editReducer(s: EditState, a: EditAction): EditState {
  switch (a.t) {
    case 'enter':
      return s.editing ? s : { ...s, editing: true, saved: s.pages };
    case 'done': {
      const pages = s.pages.filter((p, i) => p.length > 0 || i === 0);
      useLayout.getState().setPages(pages);
      return { ...s, editing: false, pages, saved: pages };
    }
    case 'cancel':
      return { ...s, editing: false, pages: s.saved };
    case 'cols':
      return { ...s, cols: a.cols };
    case 'sync':
      return s.editing ? s : { ...s, pages: a.pages, saved: a.pages };
    case 'remove':
      return onPage(s, a.page, (items) => items.filter((w) => w.id !== a.id));
    case 'add': {
      const inst: WidgetInst = { id: a.id ?? uid(a.type), type: a.type, size: a.size };
      return onPage(s, a.page, (items) => [...items, inst]);
    }
    case 'resize':
      return onPage(s, a.page, (items) => {
        const w = items.find((x) => x.id === a.id);
        if (!w) return items;
        const order = WIDGET_SIZES[w.type];
        const next = a.size ?? order[(order.indexOf(w.size) + 1) % order.length];
        // The resized widget keeps its corner; everything else re-flows around it.
        const resized = { ...w, size: next };
        return [resized, ...items.filter((x) => x.id !== a.id)];
      });
    case 'move':
      return onPage(s, a.page, (items) => {
        const me = items.find((x) => x.id === a.id);
        if (!me) return items;
        const u = sizeToUnits(me.size, s.cols);
        const x = Math.max(0, Math.min(a.x, s.cols - u.w));
        const y = Math.max(0, a.y);
        const from = me.at?.[s.cols] ?? { x: 0, y: 0 };
        const other = items.find((o) => {
          if (o.id === me.id) return false;
          const p = o.at?.[s.cols];
          if (!p) return false;
          const ou = sizeToUnits(o.size, s.cols);
          return x >= p.x && x < p.x + ou.w && y >= p.y && y < p.y + ou.h;
        });
        const moved = { ...me, at: { [s.cols]: { x, y } } };
        if (!other) return [moved, ...items.filter((o) => o.id !== me.id)];
        const swapped = { ...other, at: { [s.cols]: from } };
        return [moved, swapped, ...items.filter((o) => o.id !== me.id && o.id !== other.id)];
      });
    case 'addPage':
      return { ...s, pages: [...s.pages, []] };
    case 'deletePage':
      if (s.pages.length <= 1) return s;
      return { ...s, pages: s.pages.filter((_, i) => i !== a.page) };
  }
}
