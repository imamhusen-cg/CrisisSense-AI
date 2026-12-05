/**
 * Memory-bounded Least-Recently-Used (LRU) cache supporting Stale-While-Revalidate (SWR)
 * metadata for server-side query and evaluation responses.
 */
interface CacheEntry<V> {
  value: V;
  storedAtMs: number;
  staleAtMs: number;
  expiresAtMs: number;
}

export interface CacheLookupResult<V> {
  hit: boolean;
  stale: boolean;
  value: V | null;
}

export class BoundedLruCache<V> {
  private readonly store = new Map<string, CacheEntry<V>>();
  private readonly maxEntries: number;
  private readonly staleTtlMs: number;
  private readonly hardTtlMs: number;

  /**
   * Constructs a bounded SWR LRU cache.
   * @param maxEntries - Maximum number of keys retained before LRU eviction.
   * @param staleTtlMs - Milliseconds before a cached entry becomes stale-while-revalidate.
   * @param hardTtlMs - Milliseconds before a cached entry expires completely.
   * @throws {RangeError} When maxEntries is not positive.
   */
  constructor(maxEntries = 128, staleTtlMs = 5000, hardTtlMs = 60000) {
    if (maxEntries <= 0) {
      throw new RangeError("maxEntries must be greater than 0");
    }
    this.maxEntries = maxEntries;
    this.staleTtlMs = staleTtlMs;
    this.hardTtlMs = hardTtlMs;
  }

  /**
   * Retrieves an entry and updates LRU recency if valid.
   * @param key - Cache lookup key.
   * @returns Lookup descriptor indicating hit, staleness, and value.
   */
  get(key: string): CacheLookupResult<V> {
    const entry = this.store.get(key);
    if (!entry) {
      return { hit: false, stale: false, value: null };
    }
    const now = Date.now();
    if (now > entry.expiresAtMs) {
      this.store.delete(key);
      return { hit: false, stale: false, value: null };
    }
    // Refresh recency in Map insertion order
    this.store.delete(key);
    this.store.set(key, entry);
    return {
      hit: true,
      stale: now > entry.staleAtMs,
      value: entry.value,
    };
  }

  /**
   * Stores or updates a value, evicting the oldest entry if capacity is reached.
   * @param key - Cache lookup key.
   * @param value - Value to cache.
   */
  set(key: string, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    const now = Date.now();
    this.store.set(key, {
      value,
      storedAtMs: now,
      staleAtMs: now + this.staleTtlMs,
      expiresAtMs: now + this.hardTtlMs,
    });
  }

  /** Clears all cached entries. */
  clear(): void {
    this.store.clear();
  }

  /** @returns Current entry count in cache. */
  size(): number {
    return this.store.size;
  }
}
