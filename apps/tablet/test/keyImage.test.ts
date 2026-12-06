import { describe, expect, it } from 'vitest';
import { centerSquare } from '../src/lib/keyImage';

describe('centerSquare', () => {
  it('crops the middle square of a wide picture', () => {
    expect(centerSquare(400, 200)).toEqual({ sx: 100, sy: 0, side: 200 });
  });
  it('crops the middle square of a tall picture', () => {
    expect(centerSquare(300, 900)).toEqual({ sx: 0, sy: 300, side: 300 });
  });
  it('keeps a square picture whole', () => {
    expect(centerSquare(512, 512)).toEqual({ sx: 0, sy: 0, side: 512 });
  });
});
