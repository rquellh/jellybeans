// The sound of a bean landing on bare glass (src/physics.ts).
import { describe, expect, it } from 'vitest';
import { sizeJar } from '../../src/jar.ts';
import { must } from '../../src/must.ts';
import { addBean, makeWorld, step } from '../../src/physics.ts';
import { RADII, SHAPES } from '../../src/tuning.ts';
import { seeded } from '../support/random.ts';

/** Drops one bean down the middle of an empty jar. Returns the steps at which it was heard, and when it hit the base. */
function dropOne(shapeIndex: number, seed: number) {
  const random = seeded(seed);
  const shape = must(SHAPES[shapeIndex]);
  const world = makeWorld(shape, sizeJar(shape, 60, must(RADII[0]), random), random);
  addBean(world, 0, -20, 340);
  world.velocityX[0] = 0;

  const heard: Array<number> = [];
  let hit = -1;
  for (let i = 0; world.awake; i++) {
    step(world, () => heard.push(i));
    if (hit < 0 && must(world.y[0]) > world.height - world.radius - 0.001) {
      hit = i;
    }
  }
  return { heard, hit };
}

describe.each([0, 1, 2])('one bean in empty jar %i', (shapeIndex) => {
  // The size of the jar decides how its base is rounded, so try many.
  it.each(Array.from({ length: 20 }, (_, seed) => seed))(
    'is heard once, as it lands (seed %i)',
    (seed) => {
      const { heard, hit } = dropOne(shapeIndex, seed);

      expect(hit).toBeGreaterThan(0);
      expect(heard).toEqual([hit]);
    },
  );
});
