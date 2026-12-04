// Seeded random numbers, so a reach and every roll on it are reproducible: mulberry32, plus the
// small helpers the map and the survey rolls are built from. Nothing in the simulation calls
// Math.random().

/** mulberry32: a 32-bit seed in, a function out that returns 0 <= x < 1, the same sequence every run. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed of a run's seed and a name, so a site's rolls never depend on the order it is surveyed. */
export function seedOf(seed, name, salt) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let index = 0; index < name.length; index += 1) {
    h = Math.imul(h ^ name.charCodeAt(index), 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  h = Math.imul(h ^ (salt + 0x27d4eb2d), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function range(random, low, high) {
  return low + random() * (high - low);
}

export function pick(random, items) {
  return items[Math.floor(random() * items.length) % items.length];
}

/** A shuffled copy, Fisher-Yates on the same seed. */
export function shuffled(random, items) {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const j = Math.floor(random() * (index + 1));
    const swap = copy[index];
    copy[index] = copy[j];
    copy[j] = swap;
  }
  return copy;
}
