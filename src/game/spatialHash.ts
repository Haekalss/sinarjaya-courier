import type { ColliderBox } from '../types';
import { WORLD_HALF } from './constants';

// Fixed-grid 2D spatial hash with integer stamp deduplication for zero-GC O(1) AABB queries.
export class SpatialHashGrid {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly originOffset: number;
  private readonly cols: number;
  private readonly buckets: number[][];
  private readonly bucketLens: Uint32Array;
  private items: ColliderBox[] = [];
  private seenStamp: Uint32Array = new Uint32Array(0);
  private currentStamp = 0;

  constructor(cellSize = 8.0, worldExtent = WORLD_HALF + 24) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.originOffset = worldExtent;
    this.cols = Math.ceil((worldExtent * 2) / cellSize);
    const total = this.cols * this.cols;
    this.buckets = Array.from({ length: total }, () => []);
    this.bucketLens = new Uint32Array(total);
  }

  private clampCell(coord: number): number {
    const c = Math.floor((coord + this.originOffset) * this.invCellSize);
    if (c < 0) return 0;
    if (c >= this.cols) return this.cols - 1;
    return c;
  }

  public clear(): void {
    this.bucketLens.fill(0);
    this.items.length = 0;
  }

  public insert(box: ColliderBox): void {
    const idx = this.items.length;
    this.items.push(box);
    if (this.seenStamp.length <= idx) {
      const next = new Uint32Array(Math.max(256, this.seenStamp.length * 2));
      next.set(this.seenStamp);
      this.seenStamp = next;
    }

    const x0 = this.clampCell(box.minX);
    const x1 = this.clampCell(box.maxX);
    const z0 = this.clampCell(box.minZ);
    const z1 = this.clampCell(box.maxZ);

    for (let cz = z0; cz <= z1; cz++) {
      const rowOffset = cz * this.cols;
      for (let cx = x0; cx <= x1; cx++) {
        const cellIdx = rowOffset + cx;
        const len = this.bucketLens[cellIdx];
        const bucket = this.buckets[cellIdx];
        if (len < bucket.length) {
          bucket[len] = idx;
        } else {
          bucket.push(idx);
        }
        this.bucketLens[cellIdx] = len + 1;
      }
    }
  }

  public rebuild(boxes: readonly ColliderBox[]): void {
    this.clear();
    for (let i = 0; i < boxes.length; i++) {
      this.insert(boxes[i]);
    }
  }

  public queryBounds(
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    out: ColliderBox[]
  ): ColliderBox[] {
    out.length = 0;
    if (this.items.length === 0) return out;

    this.currentStamp = (this.currentStamp + 1) >>> 0;
    if (this.currentStamp === 0) {
      this.seenStamp.fill(0);
      this.currentStamp = 1;
    }
    const stamp = this.currentStamp;

    const x0 = this.clampCell(minX);
    const x1 = this.clampCell(maxX);
    const z0 = this.clampCell(minZ);
    const z1 = this.clampCell(maxZ);

    for (let cz = z0; cz <= z1; cz++) {
      const rowOffset = cz * this.cols;
      for (let cx = x0; cx <= x1; cx++) {
        const cellIdx = rowOffset + cx;
        const len = this.bucketLens[cellIdx];
        const bucket = this.buckets[cellIdx];
        for (let i = 0; i < len; i++) {
          const itemIdx = bucket[i];
          if (this.seenStamp[itemIdx] === stamp) continue;
          this.seenStamp[itemIdx] = stamp;
          out.push(this.items[itemIdx]);
        }
      }
    }
    return out;
  }

  public queryPoint(x: number, z: number, radius: number, out: ColliderBox[]): ColliderBox[] {
    return this.queryBounds(x - radius, z - radius, x + radius, z + radius, out);
  }

  public getCellSize(): number {
    return this.cellSize;
  }

  public getItemCount(): number {
    return this.items.length;
  }
}

// Frame-rate independent exponential smoothing factor (identical feel across 30/60/120/144Hz).
export function expDampFactor(rate: number, dt: number): number {
  return 1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt));
}
