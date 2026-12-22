// Keeping the daily and the statistics between visits (src/storage.ts).
import { afterEach, expect, it, vi } from 'vitest';
import { NO_GAMES } from '../../src/statistics.ts';
import { loadDaily, loadPractice, saveDaily, savePractice } from '../../src/storage.ts';

const KEY = 'how-many-jellybeans-best';

function stubStorage(kept: Map<string, string>): void {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
}

function refuse(): never {
  throw new Error('Storage is blocked');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const TALLY = { played: 2, sum: 400, best: 212, bands: [0, 1, 1, 0] };
const DAILY = { number: 4, results: [], streak: 2, tally: TALLY };

it('finds what an earlier visit kept', () => {
  stubStorage(new Map());

  savePractice(TALLY);
  saveDaily(DAILY);

  expect(loadPractice()).toEqual(TALLY);
  expect(loadDaily()).toEqual(DAILY);
});

it('finds the best total from before there were statistics', () => {
  stubStorage(new Map([[KEY, '241']]));

  expect(loadPractice()).toEqual({ ...NO_GAMES, best: 241 });
});

it.each(['lots', '3', '{}', '{"number":4,"streak":2,"results":[],"tally":{}}'])(
  'starts afresh if what was kept is %s',
  (kept) => {
    stubStorage(
      new Map([KEY, 'jellybeans-daily', 'jellybeans-practice'].map((key) => [key, kept])),
    );

    expect(loadDaily()).toBeNull();
    expect(loadPractice()).toMatchObject({ played: 0, bands: [0, 0, 0, 0] });
  },
);

it('plays on when storage is blocked', () => {
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });

  expect(loadPractice()).toEqual(NO_GAMES);
  expect(loadDaily()).toBeNull();
  expect(() => savePractice(TALLY)).not.toThrow();
  expect(() => saveDaily(DAILY)).not.toThrow();
});
