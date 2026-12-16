/** The count: which bean is counted when, how far the count has come, and where the missing beans would have been. */
import { must } from './must.ts';
import type { World } from './physics.ts';
import { CALLED_OUT, countSchedule } from './rules.ts';

/** The outline of a missing bean. */
export interface Ghost {
  x: number;
  y: number;
  angle: number;
}

/** The fewest seconds between two ticks of the counting sound. */
const TICK_GAP = 0.03;

export class Reveal {
  /** Seconds since the count began. */
  time = 0;
  /** How many beans have been counted. */
  shown = 0;
  /** How much the number is swollen, from 1 down to 0. */
  pop = 0;
  /** The time at which the score was given, or null until then. */
  doneAt: number | null = null;
  score = 0;
  ghosts: ReadonlyArray<Ghost> = [];
  /** Reduced motion: no bouncing, shaking or swelling. */
  readonly calm: boolean;
  /** For each bean, its place in the count and the time it is counted. */
  readonly rank: Int32Array;
  readonly countedAt: Float32Array;

  readonly #times: Float32Array;
  #lastTick = 0;

  constructor(world: World, calm: boolean) {
    const beans = world.count;
    this.calm = calm;
    this.#times = countSchedule(beans, calm);
    this.rank = new Int32Array(beans);
    this.countedAt = new Float32Array(beans);
    // From the bottom of the jar up.
    const order = Array.from({ length: beans }, (_, i) => i).toSorted(
      (a, b) => must(world.y[b]) - must(world.y[a]),
    );
    for (const [place, bean] of order.entries()) {
      this.rank[bean] = place;
      this.countedAt[bean] = must(this.#times[place]);
    }
  }

  /** Moves the count on. Returns whether the number changed. */
  advance(seconds: number): boolean {
    this.time += seconds;
    this.pop = Math.max(0, this.pop - seconds * 7);
    const before = this.shown;
    while (this.shown < this.#times.length && must(this.#times[this.shown]) <= this.time) {
      this.shown++;
    }
    if (this.shown === before) {
      return false;
    }
    this.pop = this.nearlyDone ? 1 : 0.35;
    return true;
  }

  /** The last few beans are being called out. */
  get nearlyDone(): boolean {
    return this.#times.length - this.shown < CALLED_OUT;
  }

  /** Every bean has been counted, and the number has stood for a moment. */
  get complete(): boolean {
    return this.time > must(this.#times.at(-1)) + (this.calm ? 0.1 : 0.4);
  }

  /** Whether a change of the number should be heard. Very quick ones share a sound. */
  takeTick(): boolean {
    if (this.time - this.#lastTick <= TICK_GAP) {
      return false;
    }
    this.#lastTick = this.time;
    return true;
  }

  finish(score: number, ghosts: ReadonlyArray<Ghost>): void {
    this.doneAt = this.time;
    this.score = score;
    this.ghosts = ghosts;
  }
}

/** Finds places for this many missing beans, filling the lowest gaps first. */
export function findGaps(w: World, missing: number): Array<Ghost> {
  const { radius, height } = w;
  const ghosts: Array<Ghost> = [];
  const isFree = (x: number, y: number): boolean => {
    for (let i = 0; i < w.count; i++) {
      if (Math.hypot(must(w.x[i]) - x, must(w.y[i]) - y) <= 1.75 * radius) {
        return false;
      }
    }
    return true;
  };

  let row = 0;
  for (let y = height - radius; y > 0 && ghosts.length < missing; y -= 1.8 * radius) {
    const limit = must(w.wall[Math.trunc(y)]);
    const start = -height / 2 + (row % 2) * radius;
    for (let x = start; x < height / 2 && ghosts.length < missing; x += 2.08 * radius) {
      if (Math.abs(x) <= limit && isFree(x, y)) {
        ghosts.push({ x, y, angle: (((row * 7 + ghosts.length * 3) % 5) - 2) * 0.22 });
      }
    }
    row++;
  }
  return ghosts;
}
