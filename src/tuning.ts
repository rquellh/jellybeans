/** The settings that decide how the game feels. Lengths are in world units: the picture is WORLD_WIDTH units wide. */

/** One value for each of the three jars, in the order they are played. */
export type PerJar<T> = readonly [T, T, T];

/** The lowest and highest number a jar can ask for. */
export type TargetRange = readonly [low: number, high: number];

// ---------- the rounds ----------

/** Seconds to fill each jar, counted from the first bean: enough to reach any target at the slowest flow, with 2 to spare. */
export const TIME: PerJar<number> = [6, 9, 13];
export const RANGES: PerJar<TargetRange> = [
  [35, 70],
  [120, 190],
  [260, 380],
];

// ---------- the pour ----------

/** Beans a second at full pour. Each round varies it by up to 20%. */
export const FLOW: PerJar<number> = [30, 40, 47];
/** Seconds of holding before the pour reaches full speed. */
export const RAMP = 1.5;
/** A press shorter than this, in seconds, only drops its first 1 to 3 beans. */
export const TAP = 0.2;
/** Beans resting within this many radii of the rim count towards the jar being full. */
export const FILL = 4.8;

// ---------- the beans and the jars ----------

export const RADII: PerJar<number> = [11, 8.2, 5.8];
export const COLORS = [
  '#d3123a',
  '#ea2f86',
  '#62bd2e',
  '#7fe3c0',
  '#45aef0',
  '#8146bd',
  '#ffffff',
] as const;
/** The share of a jar's area that its beans' circles cover. Used to size the jar. */
export const PACKING = 0.74;
/** How much closer each jar is seen than when the whole world fits the page. Only as far as there is room. */
export const ZOOM: PerJar<number> = [1.45, 1.3, 1.3];

/** A jar's outline, relative to its height. */
export interface Shape {
  /** Half the width at each depth, from 0 (the rim) to 1 (the base). */
  profile: ReadonlyArray<readonly [depth: number, halfWidth: number]>;
  /** The radius of the rounded corners at the base. */
  corner: number;
}

const TUMBLER: Shape = {
  profile: [
    [0, 0.36],
    [1, 0.31],
  ],
  corner: 0.07,
};
const ROUND_JAR: Shape = {
  profile: [
    [0, 0.27],
    [0.1, 0.265],
    [0.3, 0.37],
    [0.58, 0.415],
    [0.82, 0.36],
    [1, 0.25],
  ],
  corner: 0.06,
};
const TAPERED_VASE: Shape = {
  profile: [
    [0, 0.39],
    [0.4, 0.335],
    [0.75, 0.23],
    [1, 0.19],
  ],
  corner: 0.05,
};
export const SHAPES: PerJar<Shape> = [TUMBLER, ROUND_JAR, TAPERED_VASE];

// ---------- the world ----------

export const WORLD_WIDTH = 360;
export const WORLD_HEIGHT = 408;
/** Where the top of the counter is. */
export const COUNTER = 372;

// ---------- the physics ----------

/** Seconds in one step of the physics. */
export const STEP = 1 / 120;
/** How many times each step pushes overlapping beans apart. */
export const ITERATIONS = 6;
export const GRAVITY = 1500;
/** The most beans a jar can be given. */
export const MAX_BEANS = 720;
