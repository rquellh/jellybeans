// Which daily it is, and what is kept of it (src/daily.ts).
import { describe, expect, it } from 'vitest';
import { addResult, dailyOn, dayNumber, dealRandom, isFinished } from '../../src/daily.ts';
import type { Daily } from '../../src/daily.ts';
import { deal } from '../../src/rules.ts';
import { NO_GAMES } from '../../src/statistics.ts';
import { SHAPES } from '../../src/tuning.ts';

const JAR = { target: 50, poured: 48, score: 92 };
const played = (number: number, jars: number, streak: number): Daily => ({
  number,
  results: Array.from({ length: jars }, () => JAR),
  streak,
  tally: NO_GAMES,
});

it("changes at the player's midnight, one at a time, whatever the clocks do", () => {
  expect(dayNumber(new Date(2026, 11, 22))).toBe(1);
  expect(dayNumber(new Date(2026, 11, 22, 23, 59, 59))).toBe(1);
  expect(dayNumber(new Date(2026, 11, 23))).toBe(2);
  // Two years, with their changes to summer time and back.
  const days = Array.from({ length: 730 }, (_, i) => dayNumber(new Date(2026, 11, 22 + i, 1, 30)));
  expect(days).toEqual(days.map((_, i) => i + 1));
});

describe('today', () => {
  it('goes on with what was played of it, also after a flight west', () => {
    const last = played(10, 2, 4);
    expect(dailyOn(10, last)).toBe(last);
    expect(dailyOn(9, last)).toBe(last);
  });

  it('is new on another day, and after a clock that was far ahead', () => {
    expect(dailyOn(10, null)).toEqual(played(10, 0, 0));
    expect(dailyOn(11, played(10, 1, 0)).results).toEqual([]);
    expect(dailyOn(10, played(4000, 3, 1))).toEqual(played(10, 0, 0));
  });
});

describe('the days in a row', () => {
  it('go up when all three jars are counted', () => {
    const two = addResult(addResult(played(10, 0, 4), JAR), JAR);
    expect(two.streak).toBe(4);
    const three = addResult(two, JAR);
    expect(isFinished(three)).toBe(true);
    expect(three.streak).toBe(5);
    expect(three.tally).toMatchObject({ played: 1, sum: 276 });
    expect(dailyOn(20, three).tally).toBe(three.tally);
  });

  it('go on the day after, and start again after a day missed or left unfinished', () => {
    expect(dailyOn(11, played(10, 3, 5)).streak).toBe(5);
    expect(dailyOn(12, played(10, 3, 5)).streak).toBe(0);
    expect(dailyOn(11, played(10, 2, 4)).streak).toBe(0);
  });
});

// Players on an old and a new version must get the same jars on the same day. If a change to the settings or to the order
// of the random numbers breaks this, let it begin on a day to come.
it('the jars of a day never change', () => {
  const dealt = [1, 2, 3, 100].map((day) => {
    const { shapes, targets } = deal(dealRandom(day));
    return [shapes.map((shape) => SHAPES.indexOf(shape)).join(''), ...targets];
  });

  expect(dealt).toEqual([
    ['102', 42, 136, 321],
    ['210', 56, 151, 359],
    ['120', 68, 169, 337],
    ['201', 37, 158, 362],
  ]);
});
