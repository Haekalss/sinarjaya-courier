// Generic zero-GC object pool for fixed-capacity recycling of effects, particles, and DOM nodes.
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly activeFlags: Uint8Array;
  private cursor = 0;
  private activeCount = 0;
  public readonly capacity: number;

  constructor(capacity: number, factory: (index: number) => T) {
    this.capacity = Math.max(1, capacity);
    this.activeFlags = new Uint8Array(this.capacity);
    for (let i = 0; i < this.capacity; i++) {
      this.items.push(factory(i));
    }
  }

  // Acquires an idle slot, or recycles the oldest slot on overflow without allocating.
  public acquire(): { index: number; item: T; recycled: boolean } {
    for (let probe = 0; probe < this.capacity; probe++) {
      const idx = (this.cursor + probe) % this.capacity;
      if (this.activeFlags[idx] === 0) {
        this.activeFlags[idx] = 1;
        this.activeCount++;
        this.cursor = (idx + 1) % this.capacity;
        return { index: idx, item: this.items[idx], recycled: false };
      }
    }
    const idx = this.cursor;
    this.cursor = (idx + 1) % this.capacity;
    return { index: idx, item: this.items[idx], recycled: true };
  }

  public release(index: number): void {
    if (index < 0 || index >= this.capacity) return;
    if (this.activeFlags[index] === 1) {
      this.activeFlags[index] = 0;
      this.activeCount = Math.max(0, this.activeCount - 1);
    }
  }

  public releaseAll(onRelease?: (item: T) => void): void {
    for (let i = 0; i < this.capacity; i++) {
      if (this.activeFlags[i] === 1) {
        this.activeFlags[i] = 0;
        onRelease?.(this.items[i]);
      }
    }
    this.activeCount = 0;
    this.cursor = 0;
  }

  public forEachActive(visitor: (item: T, index: number) => void): void {
    if (this.activeCount === 0) return;
    for (let i = 0; i < this.capacity; i++) {
      if (this.activeFlags[i] === 1) {
        visitor(this.items[i], i);
      }
    }
  }

  public getActiveCount(): number {
    return this.activeCount;
  }

  public isActive(index: number): boolean {
    return index >= 0 && index < this.capacity && this.activeFlags[index] === 1;
  }
}
