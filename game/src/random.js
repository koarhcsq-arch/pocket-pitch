// A tiny seeded random number generator (mulberry32), so a staged screenshot scene or a test
// run with a fixed seed always plays out the same way, while a real match seeds from the clock.

/** Make a generator from a seed; the same seed always gives the same stream of numbers. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number between low and high from the generator. */
export function between(rng, low, high) {
  return low + rng() * (high - low);
}
