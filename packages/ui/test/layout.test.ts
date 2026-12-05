import { describe, expect, it } from 'vitest';
import { fitGrid, placeWidgets, sizeToUnits, springEasing, type Placed } from '../src/index';

const overlaps = (ps: Placed[], cols: number) => {
  const cells = new Set<string>();
  for (const p of ps) {
    const u = sizeToUnits(p.size, cols);
    for (let y = p.y; y < p.y + u.h; y++)
      for (let x = p.x; x < p.x + u.w; x++) {
        const k = `${x},${y}`;
        if (cells.has(k)) return true;
        cells.add(k);
      }
  }
  return false;
};

describe('layout', () => {
  it('fitGridLandscapeTablet', () => {
    const g = fitGrid(1280, 800);
    expect(g.cols).toBe(12);
    expect(g.cell).toBeGreaterThan(40);
    expect(g.rows).toBeGreaterThanOrEqual(4);
  });
  it('fitGridPortrait', () => expect(fitGrid(800, 1280).cols).toBe(8));
  it('fitGridPhone', () => expect(fitGrid(390, 844).cols).toBe(6));
  it('fitGridSmallLandscapeIsEight', () => expect(fitGrid(700, 500).cols).toBe(8));
  it('gridFillsTheWidth', () => {
    const g = fitGrid(1280, 800);
    expect(g.cols * g.cell + (g.cols - 1) * g.gap).toBeLessThanOrEqual(1280);
    expect(g.cols * g.cell + (g.cols - 1) * g.gap).toBeGreaterThan(1280 - 2 * 40);
  });

  it('sizeToUnitsClampsWidth', () => {
    expect(sizeToUnits('S', 12)).toEqual({ w: 3, h: 2 });
    expect(sizeToUnits('M', 12)).toEqual({ w: 6, h: 2 });
    expect(sizeToUnits('L', 12)).toEqual({ w: 6, h: 4 });
    expect(sizeToUnits('XL', 12)).toEqual({ w: 12, h: 4 });
    expect(sizeToUnits('XL', 8)).toEqual({ w: 8, h: 4 });
    expect(sizeToUnits('XL', 6)).toEqual({ w: 6, h: 4 });
  });

  it('placeWidgetsNoOverlap', () => {
    const ps = placeWidgets(
      [{ id: 'a', size: 'L' }, { id: 'b', size: 'S' }, { id: 'c', size: 'M' }, { id: 'd', size: 'S' }, { id: 'e', size: 'XL' }],
      12,
    );
    expect(ps.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(overlaps(ps, 12)).toBe(false);
    expect(ps[0]).toMatchObject({ x: 0, y: 0 });
    expect(ps[1]).toMatchObject({ x: 6, y: 0 });
  });

  it('keepsPositionsThatFit', () => {
    const ps = placeWidgets([{ id: 'a', size: 'S', x: 9, y: 2 }, { id: 'b', size: 'S' }], 12);
    expect(ps[0]).toMatchObject({ x: 9, y: 2 });
    expect(ps[1]).toMatchObject({ x: 0, y: 0 });
  });

  it('movesItemsThatCollide', () => {
    const ps = placeWidgets([{ id: 'a', size: 'M', x: 0, y: 0 }, { id: 'b', size: 'M', x: 3, y: 0 }], 12);
    expect(overlaps(ps, 12)).toBe(false);
    expect(ps[0]).toMatchObject({ x: 0, y: 0 });
  });

  it('rotationKeepsAllWidgetsVisible', () => {
    const items = [
      { id: 'clock', size: 'M' as const }, { id: 'stats', size: 'M' as const }, { id: 'claude', size: 'L' as const },
      { id: 'music', size: 'S' as const }, { id: 'deck', size: 'XL' as const }, { id: 'bat', size: 'S' as const },
    ];
    const on12 = placeWidgets(items, 12);
    const on8 = placeWidgets(on12, 8);
    expect(on8.map((p) => p.id).sort()).toEqual(items.map((i) => i.id).sort());
    for (const p of on8) expect(p.x + sizeToUnits(p.size, 8).w).toBeLessThanOrEqual(8);
    expect(overlaps(on8, 8)).toBe(false);
    const back = placeWidgets(on8, 12);
    expect(overlaps(back, 12)).toBe(false);
  });

  it('springEasingSettlesAtOne', () => {
    const e = springEasing({ stiffness: 380, damping: 30 });
    expect(e.easing.startsWith('linear(0')).toBe(true);
    expect(e.easing.endsWith(' 1)')).toBe(true);
    expect(e.duration).toBeGreaterThan(150);
    expect(e.duration).toBeLessThan(1500);
  });
});
