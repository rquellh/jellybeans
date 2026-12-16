/** A source of random numbers from 0 up to (never quite) 1, like `Math.random`. Tests pass a seeded one. */
export type Random = () => number;

/** A random number between `low` and `high`. */
export const between = (random: Random, low: number, high: number): number =>
  low + random() * (high - low);

export const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));
