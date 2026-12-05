export type Size = 'S' | 'M' | 'L' | 'XL';
export type Placed = { id: string; size: Size; x: number; y: number };
export type Grid = { cols: 6 | 8 | 12; rows: number; cell: number; gap: number; pad: number };

const BASE: Record<Size, { w: number; h: number }> = { S: { w: 3, h: 2 }, M: { w: 6, h: 2 }, L: { w: 6, h: 4 }, XL: { w: 12, h: 4 } };
export const SIZES: Size[] = ['S', 'M', 'L', 'XL'];

/** Columns: 12 on a landscape tablet, 8 in portrait (or a small landscape window), 6 on phones. */
export function fitGrid(w: number, h: number): Grid {
  const cols: Grid['cols'] = w < 600 ? 6 : w >= 900 && w >= h ? 12 : 8;
  const gap = cols === 12 ? 16 : 12;
  const pad = cols === 6 ? 16 : 24;
  const cell = Math.max(24, Math.floor((w - 2 * pad - gap * (cols - 1)) / cols));
  const rows = Math.max(1, Math.floor((h - 2 * pad + gap) / (cell + gap)));
  return { cols, rows, cell, gap, pad };
}

export function sizeToUnits(size: Size, cols: number): { w: number; h: number } {
  const b = BASE[size];
  return { w: Math.min(b.w, cols), h: b.h };
}

type Item = { id: string; size: Size; x?: number; y?: number };

/**
 * First-fit packing. Items whose saved x/y still fit (inside the columns, not overlapping) keep them; the rest are
 * placed in the first free spot, row by row. Nothing is ever dropped: the grid grows downwards.
 */
export function placeWidgets(items: Item[], cols: number): Placed[] {
  const taken = new Set<string>();
  const free = (x: number, y: number, w: number, h: number) => {
    if (x < 0 || y < 0 || x + w > cols) return false;
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (taken.has(`${xx},${yy}`)) return false;
    return true;
  };
  const take = (x: number, y: number, w: number, h: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) taken.add(`${xx},${yy}`);
  };
  const out = new Map<string, Placed>();
  const later: Item[] = [];
  for (const it of items) {
    const u = sizeToUnits(it.size, cols);
    if (it.x !== undefined && it.y !== undefined && Number.isInteger(it.x) && Number.isInteger(it.y) && free(it.x, it.y, u.w, u.h)) {
      take(it.x, it.y, u.w, u.h);
      out.set(it.id, { id: it.id, size: it.size, x: it.x, y: it.y });
    } else later.push(it);
  }
  for (const it of later) {
    const u = sizeToUnits(it.size, cols);
    for (let y = 0; ; y++) {
      let done = false;
      for (let x = 0; x + u.w <= cols; x++) {
        if (free(x, y, u.w, u.h)) {
          take(x, y, u.w, u.h);
          out.set(it.id, { id: it.id, size: it.size, x, y });
          done = true;
          break;
        }
      }
      if (done) break;
    }
  }
  return items.map((it) => out.get(it.id)!);
}

/** Height of a placed layout in rows. */
export function layoutRows(ps: Placed[], cols: number): number {
  return ps.reduce((m, p) => Math.max(m, p.y + sizeToUnits(p.size, cols).h), 0);
}
