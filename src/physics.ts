/**
 * The beans: circles that fall into a jar, push each other apart, and go to sleep once they lie still. Positions are
 * measured from the middle of the jar's rim, with y pointing down, so the rim is at 0 and the base at `height`.
 *
 * The numbers here were tuned together over many pours. The order of the sums and of the random numbers matters too.
 */
import { wallLimits } from './jar.ts';
import type { JarSize } from './jar.ts';
import { between, clamp } from './math.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import { COLORS, GRAVITY, ITERATIONS, MAX_BEANS, STEP } from './tuning.ts';
import type { Shape } from './tuning.ts';

/** What a bean has touched so far (`World.touched`). */
const NOTHING = 0;
const SOMETHING = 1;
/** It touched something, and has been asleep since. */
const SLEPT = 2;

/** What a bean leans on (`World.lean`), added together. */
const ON_WALL = 1;
const ON_BEAN = 2;

/** How far above the rim the grid that finds neighbors begins. */
const GRID_ABOVE = 100;

/** A jar and its beans. Each list holds one value a bean, and only the first `count` are in use. */
export interface World {
  readonly shape: Shape;
  readonly height: number;
  /** The radius of a bean. */
  readonly radius: number;
  readonly random: Random;
  /** See `wallLimits`. */
  readonly wall: Float32Array;

  count: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly previousX: Float32Array;
  readonly previousY: Float32Array;
  readonly velocityX: Float32Array;
  readonly velocityY: Float32Array;
  readonly angle: Float32Array;
  /** How fast the bean turns until it first lands. */
  readonly spin: Float32Array;
  /** Where the bean was when last woken. */
  readonly wokenX: Float32Array;
  readonly wokenY: Float32Array;
  /** Steps in a row the bean has hardly moved. */
  readonly still: Float32Array;
  readonly lean: Uint8Array;
  /** An index in `COLORS`. */
  readonly color: Uint8Array;
  readonly asleep: Uint8Array;
  readonly touched: Uint8Array;
  /** Whether the bean's landing was heard. Only for the sound: `touched` misses some landings on bare glass. */
  readonly heard: Uint8Array;

  /** How many beans are awake. */
  awake: number;
  /** Seconds since a bean was added or the jar was knocked. */
  undisturbed: number;
  /** The hopper's opening: its height (above the rim, so below 0) and half its width. */
  hopperMouth: number;
  hopperHalfWidth: number;

  /** The grid that finds neighbors: the first bean in each cell, then each bean's next one in the same cell. */
  readonly cellSize: number;
  readonly gridColumns: number;
  readonly gridRows: number;
  readonly firstInCell: Int32Array;
  readonly nextInCell: Int32Array;
  /** The beans close enough to touch, two by two, as found in this step. */
  readonly pairs: Int32Array;
}

/** One value for every bean a jar can hold. */
const numbers = () => new Float32Array(MAX_BEANS);
const flags = () => new Uint8Array(MAX_BEANS);

export function makeWorld(shape: Shape, size: JarSize, random: Random): World {
  const { height, radius } = size;
  const cellSize = 2.2 * radius;
  const gridColumns = Math.ceil((2 * height) / cellSize) + 2;
  const gridRows = Math.ceil((height + GRID_ABOVE) / cellSize) + 2;
  return {
    shape,
    height,
    radius,
    random,
    wall: wallLimits(shape, size),
    count: 0,
    x: numbers(),
    y: numbers(),
    previousX: numbers(),
    previousY: numbers(),
    velocityX: numbers(),
    velocityY: numbers(),
    angle: numbers(),
    spin: numbers(),
    wokenX: numbers(),
    wokenY: numbers(),
    still: numbers(),
    lean: flags(),
    color: flags(),
    asleep: flags(),
    touched: flags(),
    heard: flags(),
    awake: 0,
    undisturbed: 0,
    hopperMouth: -1e9,
    hopperHalfWidth: 0,
    cellSize,
    gridColumns,
    gridRows,
    firstInCell: new Int32Array(gridColumns * gridRows),
    nextInCell: new Int32Array(MAX_BEANS),
    pairs: new Int32Array(MAX_BEANS * 24),
  };
}

export function addBean(w: World, x: number, y: number, velocityY: number): void {
  const i = w.count++;
  w.x[i] = x;
  w.y[i] = y;
  w.velocityX[i] = between(w.random, -45, 45);
  w.velocityY[i] = velocityY;
  w.angle[i] = between(w.random, 0, 6.28);
  w.spin[i] = between(w.random, -9, 9);
  w.color[i] = Math.floor(w.random() * COLORS.length);
  w.asleep[i] = 0;
  w.touched[i] = NOTHING;
  w.heard[i] = 0;
  w.still[i] = 0;
  w.undisturbed = 0;
  w.awake++;
}

function wake(w: World, i: number): void {
  if (w.asleep[i]) {
    w.asleep[i] = 0;
    w.still[i] = 0;
    w.awake++;
    w.wokenX[i] = must(w.x[i]);
    w.wokenY[i] = must(w.y[i]);
  }
}

/** Keeps a bean inside the glass. Returns whether it touched it. */
function keepInside(w: World, i: number): boolean {
  const { radius, height, wall, x, y } = w;
  let touched = false;
  // Once in, a bean cannot climb back out over the rim.
  if (must(y[i]) < radius && must(w.previousY[i]) >= radius) {
    y[i] = radius;
  }
  // Still inside the hopper.
  if (must(y[i]) < w.hopperMouth) {
    x[i] = clamp(must(x[i]), radius - w.hopperHalfWidth, w.hopperHalfWidth - radius);
  }
  if (must(y[i]) > height - radius) {
    y[i] = height - radius;
    touched = true;
  }

  // Above the rim the wall goes straight up, so nothing can escape there either.
  const depth = clamp(must(y[i]), 0, height);
  const row = Math.min(wall.length - 2, Math.trunc(depth));
  const slope = must(y[i]) > 0 ? must(wall[row + 1]) - must(wall[row]) : 0;
  const limit = must(wall[row]) + slope * (depth - row);
  const over = Math.abs(must(x[i])) - limit;
  if (over > 0) {
    // Push straight away from the wall.
    const side = Math.sign(must(x[i]));
    const push = over / (1 + slope * slope);
    x[i] = must(x[i]) - side * push;
    y[i] = Math.min(height - radius, must(y[i]) + slope * push);
    touched = true;

    // Then a hard limit at the new depth, so that no bean gets through the glass.
    const newDepth = clamp(must(y[i]), 0, height);
    const newRow = Math.min(wall.length - 2, Math.trunc(newDepth));
    const newLimit =
      must(wall[newRow]) + (must(wall[newRow + 1]) - must(wall[newRow])) * (newDepth - newRow);
    x[i] = clamp(must(x[i]), -newLimit, newLimit);
  }
  return touched;
}

const columnOf = (w: World, i: number): number =>
  clamp(Math.trunc((must(w.x[i]) + w.height) / w.cellSize), 0, w.gridColumns - 1);

const rowOf = (w: World, i: number): number =>
  clamp(Math.trunc((must(w.y[i]) + GRID_ABOVE) / w.cellSize), 0, w.gridRows - 1);

/** Is the bean beside a wall, and not on the base? */
const besideWall = (w: World, i: number): boolean =>
  Math.abs(must(w.x[i])) >
    must(w.wall[Math.trunc(clamp(must(w.y[i]), 0, w.height))]) - 0.5 * w.radius &&
  must(w.y[i]) < w.height - 2 * w.radius;

/** Lets the beans that are awake fall, and puts every bean in the grid. */
function fall(w: World, onLand: () => void): void {
  const { x, y, velocityX, velocityY, firstInCell, nextInCell } = w;
  const maxSpeed = (0.85 * w.radius) / STEP;
  firstInCell.fill(-1);
  for (let i = 0; i < w.count; i++) {
    w.previousX[i] = must(x[i]);
    w.previousY[i] = must(y[i]);
    w.lean[i] = 0;
    if (!w.asleep[i]) {
      velocityY[i] = Math.min(maxSpeed, must(velocityY[i]) + GRAVITY * STEP);
      x[i] = must(x[i]) + must(velocityX[i]) * STEP;
      y[i] = must(y[i]) + must(velocityY[i]) * STEP;
      if (keepInside(w, i) && !w.heard[i]) {
        w.heard[i] = 1;
        onLand();
      }
    }
    const cell = columnOf(w, i) + w.gridColumns * rowOf(w, i);
    nextInCell[i] = must(firstInCell[cell]);
    firstInCell[cell] = i;
  }
}

/** Adds the pairs that bean `i` makes with the beans in one cell. Returns the new length of `pairs`. */
function pairWithCell(w: World, i: number, cell: number, length: number): number {
  const { x, y, pairs } = w;
  const reach = (2 * w.radius + 0.2 * w.radius) ** 2;
  let end = length;
  for (let j = must(w.firstInCell[cell]); j >= 0; j = must(w.nextInCell[j])) {
    // Two beans that are both awake would be found twice: keep one. A sleeping bean never looks for others.
    if (j === i || !(w.asleep[j] || j > i)) {
      continue;
    }
    // Beans inside the hopper ignore each other, which keeps the flow even.
    if (must(y[i]) < w.hopperMouth && must(y[j]) < w.hopperMouth) {
      continue;
    }
    const dx = must(x[j]) - must(x[i]);
    const dy = must(y[j]) - must(y[i]);
    if (dx * dx + dy * dy < reach && end < pairs.length - 2) {
      pairs[end++] = i;
      pairs[end++] = j;
    }
  }
  return end;
}

/** Fills `pairs` with the beans close enough to touch. The first of each pair is always awake. Returns its length. */
function findPairs(w: World): number {
  let length = 0;
  for (let i = 0; i < w.count; i++) {
    if (w.asleep[i]) {
      continue;
    }
    const column = columnOf(w, i);
    const row = rowOf(w, i);
    for (let r = Math.max(0, row - 1); r <= Math.min(w.gridRows - 1, row + 1); r++) {
      for (let c = Math.max(0, column - 1); c <= Math.min(w.gridColumns - 1, column + 1); c++) {
        length = pairWithCell(w, i, c + r * w.gridColumns, length);
      }
    }
  }
  return length;
}

/** Pushes overlapping beans apart, once. */
function separate(w: World, pairsLength: number): void {
  const { x, y, asleep, pairs } = w;
  const diameter = 2 * w.radius;
  for (let p = 0; p < pairsLength; p += 2) {
    const i = must(pairs[p]);
    const j = must(pairs[p + 1]);
    let dx = must(x[j]) - must(x[i]);
    let dy = must(y[j]) - must(y[i]);
    let squared = dx * dx + dy * dy;
    if (squared >= diameter * diameter) {
      continue;
    }
    if (squared < 1e-4) {
      // In the same place: pick a direction.
      dx = 0.01 * (i % 2 === 1 ? 1 : -1);
      dy = 0.01;
      squared = 2e-4;
    }
    const distance = Math.sqrt(squared);
    const overlap = (diameter - distance) / distance;
    // The upper bean yields more, which keeps tall stacks stiff. A sleeping bean does not move.
    const upper = dy > 0 ? 0.7 : 0.3;
    const share = asleep[j] ? 1 : upper;
    x[i] = must(x[i]) - dx * overlap * share;
    y[i] = must(y[i]) - dy * overlap * share;
    if (!asleep[j]) {
      x[j] = must(x[j]) + dx * overlap * (1 - share);
      y[j] = must(y[j]) + dy * overlap * (1 - share);
    }
  }
}

/** Works out each bean's velocity from how far it moved, without letting it gain much speed, and turns it. */
function updateVelocities(w: World): void {
  const { x, y, velocityX, velocityY, angle, radius } = w;
  for (let i = 0; i < w.count; i++) {
    if (w.asleep[i]) {
      continue;
    }
    const speedBefore = Math.hypot(must(velocityX[i]), must(velocityY[i]));
    let vx = (must(x[i]) - must(w.previousX[i])) / STEP;
    const vy = (must(y[i]) - must(w.previousY[i])) / STEP;
    const speed = Math.hypot(vx, vy);
    const slowing = speed > speedBefore + 40 ? (speedBefore + 40) / speed : 1;
    angle[i] = must(angle[i]) + (w.touched[i] ? (vx / radius) * 0.6 : must(w.spin[i])) * STEP;
    if (must(y[i]) > w.height - radius - 0.1) {
      // On the base: some friction, and the bean comes to lie flat.
      vx *= 0.94;
      angle[i] = must(angle[i]) + 0.12 * Math.sin(2 * (must(angle[i]) - Math.PI / 2));
    }
    velocityX[i] = vx * slowing;
    velocityY[i] = vy * slowing;
    if (besideWall(w, i)) {
      angle[i] = must(angle[i]) + 0.1 * Math.sin(2 * must(angle[i]));
    }
  }
}

function markBeansOnWalls(w: World): void {
  for (let i = 0; i < w.count; i++) {
    if (!w.asleep[i] && besideWall(w, i)) {
      w.lean[i] = ON_WALL;
    }
  }
}

/** What touching does: damping, a hop on the first landing, rolling, and waking sleepers. */
function applyContacts(w: World, pairsLength: number, onLand: () => void): void {
  const { x, y, velocityX, velocityY, angle, asleep, touched, heard, lean, pairs, radius } = w;
  for (let p = 0; p < pairsLength; p += 2) {
    const i = must(pairs[p]);
    const j = must(pairs[p + 1]);
    const dx = must(x[j]) - must(x[i]);
    const dy = must(y[j]) - must(y[i]);
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > 2 * radius * 1.02) {
      continue;
    }
    // A bean held up from the side nearer the middle will not topple.
    if (must(x[i]) * dx < 0 && Math.abs(dx) > 0.8 * radius) {
      lean[i] = must(lean[i]) | ON_BEAN;
    }
    if (must(x[j]) * -dx < 0 && Math.abs(dx) > 0.8 * radius) {
      lean[j] = must(lean[j]) | ON_BEAN;
    }

    if (!touched[i] || !touched[j]) {
      // A first landing: the bean that landed makes a small hop.
      const side = touched[i] ? 1 : -1;
      const lander = touched[i] ? j : i;
      if (!heard[i] || !heard[j]) {
        heard[i] = 1;
        heard[j] = 1;
        onLand();
      }
      touched[i] = SOMETHING;
      touched[j] = SOMETHING;
      velocityX[lander] =
        must(velocityX[lander]) + (((side * dx) / distance) * 70 + between(w.random, -30, 30));
      velocityY[lander] = must(velocityY[lander]) + ((side * dy) / distance) * 70;
      if (asleep[j]) {
        wake(w, j);
      }
      velocityY[j] = must(velocityY[j]) + 25;
    } else {
      const differenceX = must(velocityX[i]) - must(velocityX[j]);
      const differenceY = must(velocityY[i]) - must(velocityY[j]);
      const damping = asleep[j] ? 0.05 : 0.04;
      velocityX[i] = must(velocityX[i]) - differenceX * damping;
      velocityY[i] = must(velocityY[i]) - differenceY * damping;
      if (!asleep[j]) {
        velocityX[j] = must(velocityX[j]) + differenceX * damping;
        velocityY[j] = must(velocityY[j]) + differenceY * damping;
      }
    }

    // The long side turns towards the other bean.
    const direction = Math.atan2(dy, dx);
    angle[i] = must(angle[i]) + 0.05 * Math.sin(2 * (must(angle[i]) - direction));
    if (!asleep[j]) {
      angle[j] = must(angle[j]) + 0.05 * Math.sin(2 * (must(angle[j]) - direction));
    }

    // A woken bean that has moved away no longer supports the sleeper above it.
    if (
      asleep[j] &&
      must(y[j]) < must(y[i]) &&
      Math.hypot(must(x[i]) - must(w.wokenX[i]), must(y[i]) - must(w.wokenY[i])) > 0.3 * radius &&
      w.still[i] === 0 &&
      touched[i] === SLEPT
    ) {
      wake(w, j);
    }
  }
}

/** Puts beans that lie still to sleep, and everything once the jar has been left alone for long enough. */
function settle(w: World): void {
  const { x, y, velocityX, velocityY, touched, still } = w;
  w.undisturbed += STEP;
  let awake = 0;
  for (let i = 0; i < w.count; i++) {
    if (w.asleep[i]) {
      continue;
    }
    const speed =
      Math.hypot(must(x[i]) - must(w.previousX[i]), must(y[i]) - must(w.previousY[i])) / STEP;
    // Beans stacked up a wall with nothing beside them topple inward.
    const toppling = w.lean[i] === ON_WALL && w.undisturbed < 1.1;
    if (toppling && touched[i]) {
      velocityX[i] = must(velocityX[i]) - Math.sign(must(x[i])) * 9;
    }
    still[i] = touched[i] && speed < 14 && !toppling ? must(still[i]) + 1 : 0;
    if (must(still[i]) > 16 || w.undisturbed > 1.9) {
      w.asleep[i] = 1;
      touched[i] = SLEPT;
      velocityX[i] = 0;
      velocityY[i] = 0;
    } else {
      awake++;
    }
  }
  w.awake = awake;
}

/** Moves the beans on by one step. `onLand` is called each time a bean first touches something. */
export function step(w: World, onLand: () => void): void {
  if (!w.awake) {
    return;
  }
  fall(w, onLand);
  const pairsLength = findPairs(w);
  for (let round = 0; round < ITERATIONS; round++) {
    separate(w, pairsLength);
    for (let i = 0; i < w.count; i++) {
      if (!w.asleep[i] && keepInside(w, i) && !w.touched[i]) {
        w.touched[i] = SOMETHING;
        if (!w.heard[i]) {
          w.heard[i] = 1;
          onLand();
        }
      }
    }
  }
  updateVelocities(w);
  markBeansOnWalls(w);
  applyContacts(w, pairsLength, onLand);
  settle(w);
}

/** Knocks the jar, so that the top half of the heap spreads out. */
export function knock(w: World): void {
  for (let i = 0; i < w.count; i++) {
    if (must(w.y[i]) < w.height * 0.5) {
      wake(w, i);
      w.velocityX[i] = must(w.velocityX[i]) + Math.sign(must(w.x[i])) * between(w.random, 40, 130);
    }
  }
  w.undisturbed = 0;
}

/** Is any bean above the rim? */
export function anyAboveRim(w: World): boolean {
  for (let i = 0; i < w.count; i++) {
    if (must(w.y[i]) < 0) {
      return true;
    }
  }
  return false;
}

/**
 * Makes the beans left on the heap above the rim hop to the deepest hollow. With `place`, for when hopping keeps
 * failing, it sets them down there instead.
 */
export function hopIn(w: World, place: boolean): void {
  const { x, y, radius } = w;
  const reach = must(w.wall[0]);
  const columns = Math.max(2, Math.floor(reach / radius));
  const columnX = (k: number): number => -reach + (2 * reach * k) / (columns - 1);

  // The top of the heap in each column.
  const top = new Float32Array(columns).fill(w.height);
  for (let i = 0; i < w.count; i++) {
    for (let k = 0; k < columns; k++) {
      if (Math.abs(must(x[i]) - columnX(k)) < 1.6 * radius) {
        top[k] = Math.min(must(top[k]), must(y[i]));
      }
    }
  }

  for (let i = 0; i < w.count; i++) {
    if (must(y[i]) >= 0) {
      continue;
    }
    const deepest = top.indexOf(Math.max(...top));
    const toX = columnX(deepest);
    top[deepest] = must(top[deepest]) - 2 * radius;
    wake(w, i);
    y[i] = must(y[i]) - 0.3 * radius;
    w.velocityY[i] = -260;
    w.velocityX[i] = (toX - must(x[i])) / 0.37;
    if (place) {
      x[i] = toX;
      y[i] = must(top[deepest]) - 0.1 * radius;
      w.velocityX[i] = 0;
      w.velocityY[i] = 0;
    }
  }
  w.undisturbed = 0;
}
