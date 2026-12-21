// Seeded random numbers. The same seed always gives the same sequence, so a test paper can be
// rebuilt exactly from its seed, which makes a student's problem easy to reproduce.

export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // a number from 0 up to (not including) 1
  };
}

// Make a new seed. Call this only when a student clicks Start, never while a page is being drawn.
export const newSeed = (): number => Math.floor(Math.random() * 2 ** 31);

// Returns a shuffled copy (Fisher-Yates). The original list is not changed.
export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Splits `total` seats between the keys of `shares`, in proportion to the shares, as whole numbers
// that always add up to exactly `total`. Each key gets the whole part of its exact share; the
// leftover seats go to keys at random, with each key's chance equal to its fractional part. So over many tests the
// average mix matches the shares, even for tiny groups (3 questions cannot hold a 15 percent share,
// but about 15 percent of the 3-question groups will get one).
export function apportion<K extends string>(total: number, shares: Record<K, number>, rng: () => number): Record<K, number> {
  const keys = Object.keys(shares) as K[];
  const out = {} as Record<K, number>;
  const sum = keys.reduce((s, k) => s + Math.max(0, shares[k]), 0);
  for (const k of keys) out[k] = 0;
  if (total <= 0 || sum <= 0) return out;

  const rest = {} as Record<K, number>;
  let given = 0;
  for (const k of keys) {
    const exact = (Math.max(0, shares[k]) / sum) * total;
    const whole = Math.floor(exact + 1e-9);
    out[k] = whole;
    rest[k] = Math.max(0, exact - whole);
    given += whole;
  }

  // Hand out the leftover seats by systematic sampling: lay the fractional parts end to end,
  // pick a random starting point, then take one seat at every whole-number step along the line.
  // This makes the chance of a key getting an extra seat exactly equal to its fractional part.
  const left = total - given;
  if (left > 0) {
    const order = shuffle(keys.filter((k) => rest[k] > 1e-12), rng);
    const start = rng();
    let end = 0;
    let handed = 0;
    for (const k of order) {
      const from = end;
      end += rest[k];
      if (handed < left && start + handed >= from && start + handed < end) {
        out[k] += 1;
        handed++;
      }
    }
    // Safety net for rounding error at the very end of the line
    for (let i = order.length - 1; handed < left && i >= 0; i--) {
      if (out[order[i]] === Math.floor(((Math.max(0, shares[order[i]]) / sum) * total) + 1e-9)) {
        out[order[i]] += 1;
        handed++;
      }
    }
    for (const k of keys) {
      if (handed >= left) break;
      if (shares[k] > 0) {
        out[k] += 1;
        handed++;
      }
    }
  }
  return out;
}
