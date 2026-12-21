// Small in-memory helpers for /api/explain. On serverless hosting each instance keeps its own copy, so this
// limits accidental bursts; it is not a strict global quota.

export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  return (key: string): boolean => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
    const allowed = recent.length < limit;
    if (allowed) recent.push(t);
    hits.delete(key);
    hits.set(key, recent);
    // keep the map small: drop the keys that have been quiet the longest
    while (hits.size > 5000) hits.delete(hits.keys().next().value!);
    return allowed;
  };
}

export function createCache<T>(max: number) {
  const map = new Map<string, T>();
  return {
    get: (key: string) => map.get(key),
    set: (key: string, value: T) => {
      map.delete(key);
      map.set(key, value);
      if (map.size > max) map.delete(map.keys().next().value!);
    },
  };
}
