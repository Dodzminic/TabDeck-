import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { placeWidgets, sizeToUnits } from '@tabdeck/ui';
import { editReducer, initEdit, type EditState } from '../src/edit/reducer';
import { createLongPress } from '../src/edit/useLongPress';
import { useLayout, type WidgetInst } from '../src/state/layout';

const page = (): WidgetInst[] => [
  { id: 'a', type: 'clock', size: 'M', at: { 12: { x: 0, y: 0 } } },
  { id: 'b', type: 'stats', size: 'M', at: { 12: { x: 6, y: 0 } } },
  { id: 'c', type: 'battery', size: 'S', at: { 12: { x: 0, y: 2 } } },
];
const start = (): EditState => editReducer(initEdit([page()], 12), { t: 'enter' });
const pos = (s: EditState, id: string) => s.pages[0].find((w) => w.id === id)!.at![12];
const noOverlap = (s: EditState) => {
  const ps = placeWidgets(s.pages[0].map((w) => ({ id: w.id, size: w.size, ...w.at![12] })), 12);
  const seen = new Set<string>();
  for (const p of ps) {
    const u = sizeToUnits(p.size, 12);
    for (let y = p.y; y < p.y + u.h; y++) for (let x = p.x; x < p.x + u.w; x++) { const k = `${x},${y}`; if (seen.has(k)) return false; seen.add(k); }
  }
  return true;
};

describe('edit mode', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('longPress500msEntersEdit', () => {
    const onLong = vi.fn();
    const lp = createLongPress({ ms: 500, onLong });
    lp.down({ clientX: 10, clientY: 10 });
    vi.advanceTimersByTime(499);
    expect(onLong).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLong).toHaveBeenCalledOnce();
    expect(editReducer(initEdit([page()], 12), { t: 'enter' }).editing).toBe(true);
  });

  it('longPressCancelsWhenFingerMoves', () => {
    const onLong = vi.fn();
    const lp = createLongPress({ ms: 500, onLong });
    lp.down({ clientX: 10, clientY: 10 });
    lp.move({ clientX: 40, clientY: 10 });
    vi.advanceTimersByTime(800);
    expect(onLong).not.toHaveBeenCalled();
    lp.down({ clientX: 10, clientY: 10 });
    lp.up();
    vi.advanceTimersByTime(800);
    expect(onLong).not.toHaveBeenCalled();
  });

  it('removeWidget', () => {
    const s = editReducer(start(), { t: 'remove', page: 0, id: 'b' });
    expect(s.pages[0].map((w) => w.id)).toEqual(['a', 'c']);
  });

  it('addWidgetPlacesWithoutOverlap', () => {
    let s = start();
    s = editReducer(s, { t: 'add', page: 0, type: 'music', size: 'L', id: 'music-x' });
    s = editReducer(s, { t: 'add', page: 0, type: 'timer', size: 'S', id: 'timer-x' });
    expect(s.pages[0].map((w) => w.id)).toContain('music-x');
    expect(noOverlap(s)).toBe(true);
  });

  it('resizeCyclesSMLXL', () => {
    let s = start();
    const sizes: string[] = [];
    for (let i = 0; i < 4; i++) {
      s = editReducer(s, { t: 'resize', page: 0, id: 'a' });
      sizes.push(s.pages[0].find((w) => w.id === 'a')!.size);
      expect(noOverlap(s)).toBe(true);
    }
    expect(sizes).toEqual(['L', 'XL', 'S', 'M']);
  });

  it('resizeSkipsSizesTheWidgetDoesNotSupport', () => {
    let s = start();
    s = editReducer(s, { t: 'resize', page: 0, id: 'c' }); // battery: S, M
    expect(s.pages[0].find((w) => w.id === 'c')!.size).toBe('M');
    s = editReducer(s, { t: 'resize', page: 0, id: 'c' });
    expect(s.pages[0].find((w) => w.id === 'c')!.size).toBe('S');
  });

  it('moveSwapsPositions', () => {
    const s = editReducer(start(), { t: 'move', page: 0, id: 'a', x: 6, y: 0 });
    expect(pos(s, 'a')).toEqual({ x: 6, y: 0 });
    expect(pos(s, 'b')).toEqual({ x: 0, y: 0 });
    expect(noOverlap(s)).toBe(true);
  });

  it('moveToEmptyCellClampsInside', () => {
    const s = editReducer(start(), { t: 'move', page: 0, id: 'c', x: 11, y: 5 });
    expect(pos(s, 'c')).toEqual({ x: 9, y: 5 });
  });

  it('pagesCanBeAddedAndDeleted', () => {
    let s = editReducer(start(), { t: 'addPage' });
    expect(s.pages.length).toBe(2);
    s = editReducer(s, { t: 'deletePage', page: 1 });
    expect(s.pages.length).toBe(1);
    s = editReducer(s, { t: 'deletePage', page: 0 });
    expect(s.pages.length).toBe(1);
  });

  it('doneSavesLayout', () => {
    localStorage.clear();
    let s = editReducer(start(), { t: 'remove', page: 0, id: 'b' });
    s = editReducer(s, { t: 'done' });
    expect(s.editing).toBe(false);
    expect(useLayout.getState().pages[0].map((w) => w.id)).toEqual(['a', 'c']);
  });

  it('cancelRestoresTheOriginal', () => {
    useLayout.getState().setPages([page()]);
    let s = editReducer(initEdit([page()], 12), { t: 'enter' });
    s = editReducer(s, { t: 'remove', page: 0, id: 'a' });
    s = editReducer(s, { t: 'cancel' });
    expect(s.pages[0].map((w) => w.id)).toEqual(['a', 'b', 'c']);
    expect(s.editing).toBe(false);
  });
});
