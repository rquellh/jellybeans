/**
 * The daily game: three jars that are the same for everyone, new at midnight where the player is. Each can be played
 * once. The number of the day is all that decides the jars, so there is no server.
 */
import { seeded } from './math.ts';
import type { Random } from './math.ts';
import { totalOf } from './rules.ts';
import type { Result } from './rules.ts';
import { addTotal, NO_GAMES } from './statistics.ts';
import type { Tally } from './statistics.ts';
import { RANGES } from './tuning.ts';

/** The day of daily number 1. */
const FIRST_DAY = Date.UTC(2026, 11, 22);
const DAY = 86_400_000;

export interface Daily {
  readonly number: number;
  /** The jars counted so far. */
  readonly results: ReadonlyArray<Result>;
  /** How many days in a row were finished: up to this one if it is finished, else up to the day before. */
  readonly streak: number;
  /** Every daily finished so far. */
  readonly tally: Tally;
}

/** The number of the daily on this date, by the player's own calendar. */
export const dayNumber = (now: Date): number =>
  Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / DAY) + 1;

export const isFinished = (daily: Daily): boolean => daily.results.length === RANGES.length;

/** Today's daily: the last one played if it is still that day, else a new one. */
export function dailyOn(today: number, last: Daily | null): Daily {
  // A flight west can bring the day before back. The daily played already still counts then.
  if (last && (last.number === today || last.number === today + 1)) {
    return last;
  }
  const goesOn = last !== null && last.number === today - 1 && isFinished(last);
  return {
    number: today,
    results: [],
    streak: goesOn ? last.streak : 0,
    tally: last?.tally ?? NO_GAMES,
  };
}

export function addResult(daily: Daily, result: Result): Daily {
  const added = { ...daily, results: [...daily.results, result] };
  if (!isFinished(added)) {
    return added;
  }
  const tally = addTotal(daily.tally, totalOf(added.results));
  return { ...added, streak: daily.streak + 1, tally };
}

/** The chance that deals the daily's jars, and the chance within each jar, which so does not depend on the jar before. */
export const dealRandom = (number: number): Random => seeded(number * 4);
export const jarRandom = (number: number, index: number): Random => seeded(number * 4 + 1 + index);
