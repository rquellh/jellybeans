// Pouring into every jar in every round, with the real physics and seeded chance (src/round.ts, src/physics.ts).
import { describe, expect, it } from 'vitest';
import { shapeWidth } from '../../src/jar.ts';
import { must } from '../../src/must.ts';
import type { World } from '../../src/physics.ts';
import { findGaps } from '../../src/reveal.ts';
import { Round } from '../../src/round.ts';
import { RANGES, SHAPES, STEP, TIME } from '../../src/tuning.ts';
import { seeded } from '../support/random.ts';

const nothing = (): void => {};
const events = {
  onLand: nothing,
  onFull: nothing,
  onTimeUp: nothing,
  onLastSeconds: nothing,
};

/** With seed 10, beans are left above the rim of the last jar in the last round, and have to hop in. */
const SEEDS = [1, 2, 10];
const cases = SHAPES.flatMap((shape, shapeIndex) =>
  RANGES.flatMap(([, high], index) =>
    SEEDS.map((seed) => ({ shape, shapeIndex, index, seed, target: high - 1 })),
  ),
);

/** Let time pass until `done`, or fail after `limit` seconds. */
function advanceUntil(round: Round, done: () => boolean, limit: number): void {
  for (let steps = 0; !done(); steps++) {
    expect(steps * STEP, 'seconds waited').toBeLessThan(limit);
    round.advance();
  }
}

/** Where each bean's center is. */
const beansIn = (w: World) =>
  Array.from({ length: w.count }, (_, i) => ({ x: must(w.x[i]), y: must(w.y[i]) }));

/** How far the bean's edge is outside the inner face of the glass, at most (below 0: inside). */
function outside({ shape, height, radius }: World, bean: { x: number; y: number }): number {
  const around = Array.from({ length: 24 }, (_, i) => (i / 24) * 2 * Math.PI);
  return Math.max(
    ...around.map((angle) => {
      const x = bean.x + Math.cos(angle) * radius;
      const y = bean.y + Math.sin(angle) * radius;
      return Math.max(Math.abs(x) - shapeWidth(shape, y / height) * height, y - height);
    }),
  );
}

describe.each(cases)('jar $shapeIndex in round $index, seed $seed', (jar) => {
  const { shape, index, seed, target } = jar;
  const newRound = () => new Round(index, target, shape, { random: seeded(seed), events });

  it('poured full: every bean comes to rest inside the glass, with none above the rim', () => {
    const round = newRound();
    round.press();
    advanceUntil(round, () => round.full, 30);
    const { world } = round;
    const poured = world.count;
    advanceUntil(round, () => round.ready, 5);
    for (let i = 0; i < 5 / STEP; i++) {
      round.advance(); // beans left above the rim hop in
    }

    const beans = beansIn(world);
    const glass = 2 + 0.16 * world.radius; // its thickness, as drawn
    expect(world.count).toBe(poured);
    expect(poured).toBeGreaterThan(target);
    expect(round.ready).toBe(true);
    expect(Math.min(...beans.map((bean) => bean.y))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...beans.map((bean) => outside(world, bean)))).toBeLessThan(glass);
  });

  it('at the slowest flow, the highest target is reached with 2 seconds left', () => {
    // A round first draws the jar's room and then its flow: 0 gives the least of both.
    const draws = [0, 0];
    const after = seeded(seed);
    const round = new Round(index, target, shape, {
      random: () => draws.shift() ?? after(),
      events,
    });
    round.press();
    while (round.world.count < target && !round.finished) {
      round.advance();
      round.tick(STEP);
    }

    expect(round.world.count).toBe(target);
    expect(round.timeLeft).toBeGreaterThanOrEqual(2);
    expect(round.timeLeft).toBeLessThan(must(TIME[index]) / 2); // the flow was slow, and the clock ran
  });

  it('poured short: there is a free place for the outline of every missing bean', () => {
    const round = newRound();
    round.press();
    advanceUntil(round, () => round.world.count > target / 2, 20);
    round.release();
    advanceUntil(round, () => round.ready, 5);
    const { world } = round;
    const missing = target - world.count;

    const gaps = findGaps(world, missing);

    expect(gaps).toHaveLength(missing);
    const beans = beansIn(world);
    const overlapping = gaps.filter((gap) =>
      beans.some((bean) => Math.hypot(bean.x - gap.x, bean.y - gap.y) < 1.7 * world.radius),
    );
    expect(overlapping).toEqual([]);
  });
});
