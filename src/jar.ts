/** The shape and size of a jar. */
import { between, clamp } from './math.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import { PACKING, WORLD_WIDTH } from './tuning.ts';
import type { Shape } from './tuning.ts';

/** The tallest a jar may be, and the space kept free beside it. */
const MAX_HEIGHT = 312;
const SIDE_SPACE = 34;

/** Half the jar's width at a depth from 0 (rim) to 1 (base): a smooth curve through the shape's profile. */
export function shapeWidth({ profile, corner }: Shape, depth: number): number {
  const t = clamp(depth, 0, 1);
  let k = 0;
  while (k < profile.length - 2 && t > must(profile[k + 1])[0]) {
    k++;
  }
  // The points on both sides of the depth, and one more each way to give the curve its slope.
  const before = must(profile[Math.max(0, k - 1)]);
  const from = must(profile[k]);
  const to = must(profile[k + 1]);
  const after = must(profile[Math.min(profile.length - 1, k + 2)]);
  const span = to[0] - from[0];
  const u = (t - from[0]) / span;
  const slopeFrom = ((to[1] - before[1]) / (to[0] - before[0])) * span;
  const slopeTo = ((after[1] - from[1]) / (after[0] - from[0])) * span;
  const u2 = u * u;
  const u3 = u2 * u;
  let width =
    (2 * u3 - 3 * u2 + 1) * from[1] +
    (u3 - 2 * u2 + u) * slopeFrom +
    (3 * u2 - 2 * u3) * to[1] +
    (u3 - u2) * slopeTo;

  const intoCorner = t - (1 - corner);
  if (intoCorner > 0) {
    width -= corner - Math.sqrt(Math.max(0, corner ** 2 - intoCorner * intoCorner));
  }
  return width;
}

/** The area inside a jar that is 1 high. */
function shapeArea(shape: Shape): number {
  const slices = 200;
  let area = 0;
  for (let i = 0; i < slices; i++) {
    area += (2 * shapeWidth(shape, (i + 0.5) / slices)) / slices;
  }
  return area;
}

export interface JarSize {
  height: number;
  /** The radius of a bean. */
  radius: number;
}

/**
 * Sizes a jar to hold 1.4 to 1.8 times its target, so that filling every jar to the same height does not work. If that
 * jar would be too big for the picture, it shrinks along with its beans.
 */
export function sizeJar(shape: Shape, target: number, beanRadius: number, random: Random): JarSize {
  const holds = target * between(random, 1.4, Math.min(1.8, 620 / target));
  const height = Math.sqrt(
    (holds * Math.PI * beanRadius * beanRadius) / PACKING / shapeArea(shape),
  );
  const width = 2 * height * Math.max(...shape.profile.map(([, halfWidth]) => halfWidth));
  const fit = Math.min(1, MAX_HEIGHT / height, (WORLD_WIDTH - SIDE_SPACE) / width);
  return { height: height * fit, radius: beanRadius * fit };
}

/**
 * How far from the middle a bean's center may be, for each whole unit of depth: the glass, moved inward by the bean's
 * radius.
 */
export function wallLimits(shape: Shape, { height, radius }: JarSize): Float32Array {
  const limits = new Float32Array(Math.ceil(height) + 2);
  for (let y = 0; y < limits.length; y++) {
    let nearest = 1e9;
    for (let d = -radius; d <= radius; d += 0.25) {
      if (y + d >= 0 && y + d <= height) {
        const glass = shapeWidth(shape, (y + d) / height) * height;
        nearest = Math.min(nearest, glass - Math.sqrt(radius * radius - d * d));
      }
    }
    limits[y] = Math.max(1, nearest);
  }
  return limits;
}
