import { describe, expect, it } from 'vitest';
import { blockProgress, modelName } from '../src/lib/format';

describe('modelName', () => {
  it('turns model ids into short names', () => {
    expect(modelName('claude-opus-5-5')).toBe('Opus 5.5');
    expect(modelName('claude-sonnet-4-5-20250929')).toBe('Sonnet 4.5');
    expect(modelName('claude-haiku-5')).toBe('Haiku 5');
    expect(modelName('some-other-model')).toBe('some-other-model');
    expect(modelName(null)).toBe(null);
  });
});

describe('blockProgress', () => {
  it('is the share of the 5-hour window that has passed', () => {
    const resets = '2026-12-05T15:00:00Z';
    expect(blockProgress(resets, new Date('2026-12-05T10:00:00Z'))).toBe(0);
    expect(blockProgress(resets, new Date('2026-12-05T12:30:00Z'))).toBe(50);
    expect(blockProgress(resets, new Date('2026-12-05T16:00:00Z'))).toBe(100);
    expect(blockProgress(null, new Date())).toBe(0);
  });
});
