/**
 * The statistics of the daily and of practice. They are kept as running counts, never as a list of games, so what is
 * stored stays as small after thousands of games as after one.
 */

/** The totals are counted in bands, the best first. Each reaches from its lowest total up to the band before. */
export const BANDS = [
  { name: '250 to 300', lowest: 250 },
  { name: '200 to 249', lowest: 200 },
  { name: '150 to 199', lowest: 150 },
  { name: 'Under 150', lowest: 0 },
] as const;

export interface Tally {
  readonly played: number;
  /** All the totals added up. */
  readonly sum: number;
  readonly best: number;
  /** How many totals fell in each of the BANDS. */
  readonly bands: ReadonlyArray<number>;
}

export const NO_GAMES: Tally = { played: 0, sum: 0, best: 0, bands: BANDS.map(() => 0) };

export function addTotal({ played, sum, best, bands }: Tally, total: number): Tally {
  const band = BANDS.findIndex(({ lowest }) => total >= lowest);
  return {
    played: played + 1,
    sum: sum + total,
    best: Math.max(best, total),
    bands: bands.map((count, i) => (i === band ? count + 1 : count)),
  };
}

export const averageOf = ({ played, sum }: Tally): number =>
  played ? Math.round(sum / played) : 0;
