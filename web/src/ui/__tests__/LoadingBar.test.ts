import { describe, expect, it } from 'vitest';
import { LoadProgress } from '../LoadingBar.ts';

describe('LoadProgress', () => {
  it('weights each part by its share', () => {
    const p = new LoadProgress();
    p.add('bitmaps', 4);
    p.add('sounds', 1);
    expect(p.fraction).toBe(0);
    p.update('sounds', 10, 10);
    expect(p.fraction).toBeCloseTo(0.2);
    p.update('bitmaps', 50, 100);
    expect(p.fraction).toBeCloseTo(0.6);
    p.update('bitmaps', 100, 100);
    expect(p.fraction).toBe(1);
  });

  it('treats an empty part as finished and ignores unknown parts', () => {
    const p = new LoadProgress();
    p.add('hd', 6);
    p.update('hd', 0, 0);
    p.update('other', 1, 2);
    expect(p.fraction).toBe(1);
  });
});
