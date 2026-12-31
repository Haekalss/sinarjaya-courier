import { describe, expect, it } from 'vitest';
import type { ColliderBox } from '../../types';
import { expDampFactor, SpatialHashGrid } from '../spatialHash';

describe('SpatialHashGrid & expDampFactor', () => {
  it('returns exact matching colliders compared to brute-force scan without duplicates', () => {
    const boxes: ColliderBox[] = [
      { minX: -12, maxX: 4, minZ: -10, maxZ: 6, kind: 'building', solid: true, tag: 'LargeSpan' },
      { minX: 20, maxX: 24, minZ: 18, maxZ: 22, kind: 'prop', solid: true, tag: 'FarProp' },
      { minX: -2, maxX: 2, minZ: -2, maxZ: 2, kind: 'vehicle', solid: true, tag: 'CenterCar' },
      { minX: -65, maxX: -58, minZ: 45, maxZ: 55, kind: 'building', solid: true, tag: 'Corner' },
    ];

    const grid = new SpatialHashGrid(8.0);
    grid.rebuild(boxes);
    expect(grid.getItemCount()).toBe(4);

    const out: ColliderBox[] = [];
    grid.queryPoint(0, 0, 1.5, out);
    const tags = out.map((b) => b.tag);

    expect(tags).toContain('LargeSpan');
    expect(tags).toContain('CenterCar');
    expect(tags).not.toContain('FarProp');
    expect(tags).not.toContain('Corner');
    // Multi-cell box must appear only once per query.
    expect(tags.filter((t) => t === 'LargeSpan').length).toBe(1);
  });

  it('clears and rebuilds dynamic colliders cleanly without stale entries', () => {
    const grid = new SpatialHashGrid(8.0);
    const boxA: ColliderBox = { minX: 0, maxX: 2, minZ: 0, maxZ: 2, kind: 'vehicle', solid: true, tag: 'A' };
    const boxB: ColliderBox = { minX: 30, maxX: 32, minZ: 30, maxZ: 32, kind: 'vehicle', solid: true, tag: 'B' };

    grid.rebuild([boxA]);
    const out: ColliderBox[] = [];
    grid.queryPoint(1, 1, 1, out);
    expect(out.map((b) => b.tag)).toEqual(['A']);

    grid.rebuild([boxB]);
    grid.queryPoint(1, 1, 1, out);
    expect(out.length).toBe(0);

    grid.queryPoint(31, 31, 1, out);
    expect(out.map((b) => b.tag)).toEqual(['B']);
  });

  it('computes identical exponential damping across 60Hz and 120Hz frame splits', () => {
    const rate = 8.5;
    let val60 = 0;
    for (let i = 0; i < 60; i++) {
      val60 += (1 - val60) * expDampFactor(rate, 1 / 60);
    }
    let val120 = 0;
    for (let i = 0; i < 120; i++) {
      val120 += (1 - val120) * expDampFactor(rate, 1 / 120);
    }
    expect(Math.abs(val60 - val120)).toBeLessThan(1e-6);
  });
});
