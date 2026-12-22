/** A source of random numbers from 0 up to (never quite) 1, like `Math.random`. Tests pass a seeded one. */
export type Random = () => number;

/** A random number between `low` and `high`. */
export const between = (random: Random, low: number, high: number): number =>
  low + random() * (high - low);

export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));

/** The same random numbers for the same seed, every time (mulberry32). */
export function seeded(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
