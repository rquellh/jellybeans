/** The rules of the game: what to ask for, what a guess is worth, and when each bean is counted. */
import { between, clamp } from './math.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import { RANGES, SHAPES } from './tuning.ts';
import type { Shape, TargetRange } from './tuning.ts';

/** A jar that has been counted. */
export interface Result {
  target: number;
  poured: number;
  score: number;
}

/** A target within the range. Never a multiple of 5, as round numbers are easier to judge. */
export function pickTarget([low, high]: TargetRange, random: Random): number {
  let target: number;
  do {
    target = Math.floor(between(random, low, high + 1));
  } while (target % 5 === 0);
  return target;
}

/** The jars of one game, in the order they are played. */
export interface Deal {
  shapes: Array<Shape>;
  targets: Array<number>;
}

/** The same numbers deal the same jars in every browser. Sorting at random would not: each sorts in its own way. */
export function deal(random: Random): Deal {
  const shapes = [...SHAPES];
  for (let last = shapes.length - 1; last > 0; last--) {
    const pick = Math.floor(random() * (last + 1));
    const shape = must(shapes[pick]);
    shapes[pick] = must(shapes[last]);
    shapes[last] = shape;
  }
  return { shapes, targets: RANGES.map((range) => pickTarget(range, random)) };
}

/** 100 for the exact number, 2 points less for each 1% off, and never below 0. */
export const scoreOf = (poured: number, target: number): number =>
  Math.round(clamp(100 - (200 * Math.abs(poured - target)) / target, 0, 100));

export const totalOf = (results: ReadonlyArray<Result>): number =>
  results.reduce((sum, result) => sum + result.score, 0);

/** How the guess went, in words. */
export function verdict(poured: number, target: number): string {
  const off = poured - target;
  if (off === 0) {
    return 'Exactly right!';
  }
  return off > 0 ? `${off} too many` : `${-off} missing`;
}

/** This many beans are called out one at a time at the end of a count. */
export const CALLED_OUT = 6;

/** How many points the count's speed curve is measured at. */
const CURVE_POINTS = 500;

/**
 * When each bean is counted, in seconds from the start of the count. Most follow a slow-fast-slow curve, then the last
 * six are called out one at a time. A calm count (for reduced motion) is short and even throughout.
 */
export function countSchedule(beans: number, calm: boolean): Float32Array {
  const times = new Float32Array(beans);
  const tail = calm ? 0 : Math.min(CALLED_OUT, beans - 1);
  const main = beans - tail;
  const duration = calm ? 1.2 : 1.3 + Math.min(1, beans / 350);

  // How much of the count is done at each point of the curve.
  const progress = [0];
  let done = 0;
  for (let i = 1; i <= CURVE_POINTS; i++) {
    const u = i / CURVE_POINTS;
    done += calm ? 1 : 0.12 + Math.sin(Math.PI * Math.pow(u, 0.85)) ** 1.5;
    progress.push(done);
  }
  let point = 0;
  for (let i = 0; i < main; i++) {
    while (must(progress[point]) < ((i + 1) / main) * done) {
      point++;
    }
    times[i] = 0.25 + (duration * point) / CURVE_POINTS;
  }

  let time = 0.25 + duration;
  for (let i = main; i < beans; i++) {
    time += 0.085 + 0.043 * (i - main);
    times[i] = time;
  }
  return times;
}
