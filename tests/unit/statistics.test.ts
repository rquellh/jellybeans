// The numbers on the statistics card (src/statistics.ts).
import { expect, it } from 'vitest';
import { addTotal, averageOf, NO_GAMES } from '../../src/statistics.ts';

const tallyOf = (totals: ReadonlyArray<number>) => totals.reduce(addTotal, NO_GAMES);

it('adds up the games that were finished', () => {
  const tally = tallyOf([300, 250, 249, 150, 149, 0]);
  expect(tally).toEqual({ played: 6, sum: 1098, best: 300, bands: [2, 1, 1, 2] });
  expect(averageOf(tally)).toBe(183);
  expect(averageOf(NO_GAMES)).toBe(0);
});

it('stays small, however many games are played', () => {
  const tally = tallyOf(Array.from({ length: 100_000 }, (_, i) => i % 301));
  expect(tally.played).toBe(100_000);
  expect(JSON.stringify(tally).length).toBeLessThan(120);
});
