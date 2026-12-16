// What a jar asks for, what a guess is worth, and the pace of the count (src/rules.ts).
import { describe, expect, it } from 'vitest';
import { countSchedule, pickTarget, scoreOf, verdict } from '../../src/rules.ts';
import { RANGES } from '../../src/tuning.ts';
import { seeded } from '../support/random.ts';

/** The seconds between each bean's count and the one before. */
const gaps = (times: Float32Array): Array<number> =>
  Array.from(times.slice(1), (time, i) => time - (times[i] ?? Number.NaN));

describe('the score', () => {
  it.each([
    { poured: 200, score: 100, why: 'exact' },
    { poured: 190, score: 90, why: '5% too few' },
    { poured: 210, score: 90, why: '5% too many' },
    { poured: 150, score: 50, why: 'a quarter off' },
    { poured: 100, score: 0, why: 'off by half' },
    { poured: 1, score: 0, why: 'far too few, never below 0' },
    { poured: 600, score: 0, why: 'far too many, never below 0' },
  ])('is $score for $poured of 200: $why', ({ poured, score }) => {
    expect(scoreOf(poured, 200)).toBe(score);
  });

  it('is a whole number', () => {
    expect(scoreOf(40, 37)).toBe(84); // 83.78
  });
});

it('says how far off the guess was', () => {
  expect(verdict(47, 47)).toBe('Exactly right!');
  expect(verdict(50, 47)).toBe('3 too many');
  expect(verdict(46, 47)).toBe('1 missing');
});

describe('the targets', () => {
  it.each(RANGES)('from %i to %i stay in range, and are never multiples of 5', (low, high) => {
    const random = seeded(7);
    const targets = Array.from({ length: 2000 }, () => pickTarget([low, high], random));

    expect(Math.min(...targets)).toBe(low + 1); // both ends of every range are multiples of 5
    expect(Math.max(...targets)).toBe(high - 1);
    expect(targets.filter((target) => target % 5 === 0)).toEqual([]);
  });
});

describe('the count', () => {
  it.each([1, 2, 6, 7, 47, 180, 380, 620])('of %i beans goes forward, and is over in 4 s', (n) => {
    const times = countSchedule(n, false);

    expect(times).toHaveLength(n);
    expect(Math.min(...gaps(times), 0)).toBe(0);
    expect(times[0]).toBeGreaterThan(0.2);
    expect(times.at(-1)).toBeGreaterThan(1.5);
    expect(times.at(-1)).toBeLessThan(4);
  });

  it('calls out the last six one at a time, each slower than the one before', () => {
    const last = gaps(countSchedule(180, false)).slice(-6);

    expect(last).toEqual(last.toSorted((a, b) => a - b));
    expect(last[0]).toBeGreaterThan(0.08);
    expect(last[5]).toBeGreaterThan(0.25);
  });

  it('is short and even for someone who prefers less motion', () => {
    const times = countSchedule(180, true);

    expect(times.at(-1)).toBeCloseTo(1.45);
    expect(Math.max(...gaps(times))).toBeLessThan(0.02);
  });
});
