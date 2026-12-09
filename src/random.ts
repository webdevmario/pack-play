/**
 * Uniform sample without replacement.
 *
 * Replaces `sort(() => Math.random() - 0.5)`, which is not a shuffle: it feeds
 * an inconsistent comparator to a sort, so the result is biased toward the
 * original order and the bias depends on the engine's sort implementation.
 * This is a partial Fisher-Yates, so it costs O(count) rather than O(n log n).
 */
export function sample<T>(items: readonly T[], count: number): T[] {
  const pool = [...items];
  const n = Math.min(count, pool.length);

  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, n);
}

/** Full Fisher-Yates shuffle, returning a new array. */
export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** One item, uniformly. Throws on an empty list so callers guard length first. */
export function pickOne<T>(items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("pickOne: empty list");
  }
  return items[Math.floor(Math.random() * items.length)];
}
