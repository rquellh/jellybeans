/**
 * The state report the browser tests read, as `window.jellybeansReport()`: the beans are drawn on a canvas, so the tests
 * ask the page what it is doing instead of reading pixels. Asking changes nothing. Players never see the count in the
 * jar before the reveal.
 */
import type { Game } from './game.ts';
import type { RoundState } from './round.ts';
import type { Result } from './rules.ts';

export interface JellybeansReport {
  state: RoundState;
  /** 1, 2 or 3. */
  round: number;
  target: number;
  /** How many beans have been poured into this jar. */
  inJar: number;
  /** Seconds left on the clock. */
  timeLeft: number;
  /** The jar can take no more. */
  full: boolean;
  /** This jar's score, or null until it has been counted. */
  score: number | null;
  /** The jars counted so far in this game. */
  results: Array<Result>;
}

declare global {
  interface Window {
    /** There once the game has started. */
    jellybeansReport: () => JellybeansReport;
  }
}

export function jellybeansReport({ round, results }: Game): JellybeansReport {
  return {
    state: round.state,
    round: round.index + 1,
    target: round.target,
    inJar: round.world.count,
    timeLeft: Math.max(0, round.timeLeft),
    full: round.full,
    score: results[round.index]?.score ?? null,
    results: results.map((result) => ({ ...result })),
  };
}
