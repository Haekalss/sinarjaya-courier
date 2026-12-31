import { describe, expect, it } from 'vitest';
import { ObjectPool } from '../objectPool';

describe('ObjectPool zero-GC recycling', () => {
  it('acquires, releases, and recycles oldest slots cleanly on capacity overflow', () => {
    const pool = new ObjectPool(3, (i) => ({ id: i, life: 0 }));

    const a = pool.acquire();
    const b = pool.acquire();
    const c = pool.acquire();
    expect(a.recycled).toBe(false);
    expect(b.recycled).toBe(false);
    expect(c.recycled).toBe(false);
    expect(pool.getActiveCount()).toBe(3);

    // Overflow recycles oldest slot cleanly without throwing or growing capacity.
    const d = pool.acquire();
    expect(d.recycled).toBe(true);
    expect(d.index).toBe(0);
    expect(pool.getActiveCount()).toBe(3);

    pool.release(b.index);
    expect(pool.getActiveCount()).toBe(2);
    expect(pool.isActive(b.index)).toBe(false);

    const e = pool.acquire();
    expect(e.recycled).toBe(false);
    expect(e.index).toBe(b.index);

    const visited: number[] = [];
    pool.forEachActive((_item, idx) => visited.push(idx));
    expect(visited.length).toBe(3);

    pool.releaseAll((item) => {
      item.life = -1;
    });
    expect(pool.getActiveCount()).toBe(0);
  });
});
