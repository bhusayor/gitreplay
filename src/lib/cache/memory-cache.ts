export class MemoryCache<T> {
  private readonly entries = new Map<string, { value: T; expires: number }>();

  constructor(private readonly capacity: number) {}

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    if (entry.expires <= now) return;
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttl: number, now = Date.now()) {
    this.entries.delete(key);
    this.entries.set(key, { value, expires: now + ttl });
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }
}
