// The size of the jars (src/jar.ts).
import { describe, expect, it } from 'vitest';
import { shapeWidth, sizeJar } from '../../src/jar.ts';
import { must } from '../../src/must.ts';
import { PACKING, RADII, RANGES, SHAPES, WORLD_WIDTH } from '../../src/tuning.ts';
import { seeded } from '../support/random.ts';

const cases = SHAPES.flatMap((shape, shapeIndex) =>
  RANGES.flatMap((range, round) => range.map((target) => ({ shape, shapeIndex, round, target }))),
);

describe.each(cases)('jar $shapeIndex in round $round, for $target beans', (jar) => {
  const { shape, target, round } = jar;
  const sizes = Array.from({ length: 20 }, (_, seed) =>
    sizeJar(shape, target, must(RADII[round]), seeded(seed)),
  );
  const depths = Array.from({ length: 1000 }, (_, i) => (i + 0.5) / 1000);
  const widths = depths.map((depth) => 2 * shapeWidth(shape, depth));

  it('fits in the picture', () => {
    for (const { height, radius } of sizes) {
      expect(height).toBeLessThanOrEqual(312.001);
      expect(height * Math.max(...widths)).toBeLessThan(WORLD_WIDTH - 30);
      expect(radius).toBeLessThanOrEqual(must(RADII[round]));
    }
  });

  it('has room for 1.4 to 1.8 times the target, and not always the same', () => {
    const area = widths.reduce((sum, width) => sum + width, 0) / widths.length;
    const room = sizes.map(
      ({ height, radius }) => (area * height ** 2 * PACKING) / (Math.PI * radius ** 2) / target,
    );

    expect(Math.min(...room)).toBeGreaterThan(1.39);
    expect(Math.max(...room)).toBeLessThan(1.81);
    expect(Math.max(...room) - Math.min(...room)).toBeGreaterThan(0.1);
  });
});
