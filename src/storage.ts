/**
 * The last daily and the statistics, kept between visits. Storage can be missing, blocked or full: then they only last for
 * this visit.
 */
import type { Daily } from './daily.ts';
import { BANDS, NO_GAMES } from './statistics.ts';
import type { Tally } from './statistics.ts';

const BEST = 'how-many-jellybeans-best';
const DAILY = 'jellybeans-daily';
const PRACTICE = 'jellybeans-practice';

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It is still there for the rest of this visit.
  }
}

const loadBest = (): number => Number(load(BEST)) || 0;

const isTally = (value: unknown): value is Tally =>
  typeof value === 'object' &&
  value !== null &&
  'played' in value &&
  typeof value.played === 'number' &&
  'sum' in value &&
  typeof value.sum === 'number' &&
  'best' in value &&
  typeof value.best === 'number' &&
  'bands' in value &&
  Array.isArray(value.bands) &&
  value.bands.length === BANDS.length;

const isDaily = (value: unknown): value is Daily =>
  typeof value === 'object' &&
  value !== null &&
  'number' in value &&
  typeof value.number === 'number' &&
  'streak' in value &&
  typeof value.streak === 'number' &&
  'results' in value &&
  Array.isArray(value.results) &&
  'tally' in value &&
  isTally(value.tally);

/** What was saved, or null if there is nothing there that can be read. */
function parse<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  try {
    const value: unknown = JSON.parse(load(key) ?? 'null');
    return isValid(value) ? value : null;
  } catch {
    return null;
  }
}

export const loadDaily = (): Daily | null => parse(DAILY, isDaily);
export const saveDaily = (daily: Daily): void => save(DAILY, JSON.stringify(daily));

/** The practice games so far. The best total is older than the tally, and has its own key. */
export function loadPractice(): Tally {
  const tally = parse(PRACTICE, isTally) ?? NO_GAMES;
  return { ...tally, best: Math.max(tally.best, loadBest()) };
}

export function savePractice(tally: Tally): void {
  save(PRACTICE, JSON.stringify(tally));
  save(BEST, String(tally.best));
}
