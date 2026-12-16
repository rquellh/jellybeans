/** One jar: the pour into it, the clock, and how the jar fills up. It knows nothing of the page. */
import { sizeJar } from './jar.ts';
import { between, clamp } from './math.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import { addBean, anyAboveRim, hopIn, knock, makeWorld, step } from './physics.ts';
import type { World } from './physics.ts';
import { FILL, FLOW, MAX_BEANS, RADII, RAMP, STEP, TAP, TIME } from './tuning.ts';
import type { Shape } from './tuning.ts';

/** pour: beans can be added. count: they are being counted. result: the score is shown. over: so is the total. */
export type RoundState = 'pour' | 'count' | 'result' | 'over';

/** What a round tells the game about as it happens. */
export interface RoundEvents {
  /** A bean touched something for the first time. */
  onLand: () => void;
  onFull: () => void;
  onTimeUp: () => void;
  /** One of the last three seconds has begun. */
  onLastSeconds: () => void;
}

/** How fast beans drop from the hopper. */
const DROP_SPEED = 340;
/** Seconds between the beans of a press's first few. */
const BURST_GAP = 0.06;
/** How often the jar may be knocked to spread a heap that reaches the hopper. */
const MAX_KNOCKS = 7;
/** Beans above the rim get this many hops, then are set down inside for up to MAX_TIDIES tries in all. */
const HOPS = 3;
const MAX_TIDIES = 12;

export class Round {
  state: RoundState = 'pour';
  /** 0, 1 or 2. */
  readonly index: number;
  readonly target: number;
  readonly world: World;
  /** The jar can take no more. */
  full = false;
  /** Seconds left on the clock. */
  timeLeft: number;
  /** The clock runs: it starts with the first bean. */
  ticking = false;
  /** The player is holding to pour. */
  holding = false;

  readonly #random: Random;
  readonly #events: RoundEvents;
  /** Beans a second at full pour. */
  readonly #flow: number;
  /** Seconds this press has lasted. */
  #held = 0;
  /** The part of the next bean that has been poured. */
  #poured = 0;
  /** The beans still to come of the 1 to 3 that every press drops, and the seconds until the next. */
  #burst = 0;
  #burstWait = 0;
  /** Which third of the hopper the last bean came from. */
  #lane = 0;
  /** Seconds that beans have been stuck under the hopper. */
  #jammed = 0;
  #knocks = 0;
  #tidies = 0;

  constructor(
    index: number,
    target: number,
    shape: Shape,
    { random, events }: { random: Random; events: RoundEvents },
  ) {
    this.index = index;
    this.target = target;
    this.#random = random;
    this.#events = events;
    this.timeLeft = must(TIME[index]);

    const size = sizeJar(shape, target, must(RADII[index]), random);
    const world = makeWorld(shape, size, random);
    world.hopperHalfWidth = Math.min(Math.max(15, 3.4 * size.radius), must(world.wall[0]) - 2);
    world.hopperMouth = -(12 + size.radius * 0.8);
    this.world = world;
    this.#flow = must(FLOW[index]) * between(random, 0.8, 1.2);
  }

  /** Everything poured has come to rest, so the beans can be counted. */
  get ready(): boolean {
    return (
      this.state === 'pour' &&
      this.world.count > 0 &&
      !this.world.awake &&
      !this.holding &&
      !this.#burst
    );
  }

  /** Nothing more can be poured: the count should start by itself once the beans are at rest. */
  get finished(): boolean {
    return this.full || this.timeLeft <= 0;
  }

  /** Start pouring. Returns false if that is not possible now. */
  press(): boolean {
    if (this.holding || this.state !== 'pour' || this.finished) {
      return false;
    }
    this.ticking = true;
    this.holding = true;
    this.#held = 0;
    this.#poured = 0;
    this.#burst = 1 + Math.floor(this.#random() * 3);
    this.#burstWait = 0;
    return true;
  }

  /** Stop pouring. The first few beans of the press still drop. */
  release(): void {
    this.holding = false;
    this.#held = 0;
  }

  /** Stop pouring at once, for when the jar is full or the time is up. */
  #cutOff(): void {
    this.release();
    this.#burst = 0;
  }

  /** Runs the clock, if it has started. */
  tick(seconds: number): void {
    if (this.state !== 'pour' || !this.ticking || this.finished) {
      return;
    }
    const before = Math.ceil(this.timeLeft);
    this.timeLeft -= seconds;
    if (this.timeLeft <= 0) {
      this.#cutOff();
      this.#events.onTimeUp();
    } else if (Math.ceil(this.timeLeft) < before && this.timeLeft <= 3) {
      this.#events.onLastSeconds();
    }
  }

  /** Moves the pour and the beans on by one step of the physics. */
  advance(): void {
    if (this.state === 'pour') {
      const blocked = !this.full && this.world.count > 0 && this.#checkHeap();
      if (!this.full && !blocked) {
        this.#pour();
      }
    }
    step(this.world, this.#events.onLand);
    if (
      this.full &&
      this.state === 'pour' &&
      !this.world.awake &&
      this.#tidies < MAX_TIDIES &&
      anyAboveRim(this.world)
    ) {
      this.#tidies++;
      hopIn(this.world, this.#tidies > HOPS);
    }
  }

  /**
   * Looks at the beans near the rim. One that is stuck there blocks the flow until the heap levels out, with some knocks
   * to help. The jar is full once it does not. Returns whether the flow is blocked.
   */
  #checkHeap(): boolean {
    const w = this.world;
    let blocked = false;
    let restingHigh = 0;
    for (let i = 0; i < w.count; i++) {
      const y = must(w.y[i]);
      if (!w.touched[i] || y >= FILL * w.radius) {
        continue;
      }
      if (w.asleep[i]) {
        restingHigh++;
      }
      const slow = y > w.hopperMouth ? 120 : 60;
      if (y < 3.2 * w.radius && Math.hypot(must(w.velocityX[i]), must(w.velocityY[i])) < slow) {
        blocked = true;
      }
    }
    this.#jammed = blocked ? this.#jammed + STEP : 0;
    if (this.#jammed > 0.25 && this.#knocks < MAX_KNOCKS) {
      this.#jammed = 0;
      this.#knocks++;
      knock(w);
    }
    if (this.#jammed > 0.5 || restingHigh >= (0.6 * must(w.wall[0])) / w.radius + 1) {
      this.full = true;
      this.#cutOff();
      this.#events.onFull();
    }
    return blocked;
  }

  #pour(): void {
    if (this.#burst > 0) {
      this.#burstWait -= STEP;
      if (this.#burstWait <= 0) {
        this.#dropBean();
        this.#burst--;
        this.#burstWait = BURST_GAP;
      }
    }
    if (this.full || !this.holding) {
      return;
    }
    this.#held += STEP;
    if (this.#held <= TAP) {
      return;
    }
    // The flow eases in from 12% to full speed.
    const u = clamp((this.#held - TAP) / RAMP, 0, 1);
    this.#poured += STEP * this.#flow * (0.12 + 0.88 * u * u * (3 - 2 * u));
    while (this.#poured >= 1 && !this.full) {
      this.#poured--;
      this.#dropBean();
    }
  }

  #dropBean(): void {
    const w = this.world;
    if (w.count >= MAX_BEANS) {
      this.full = true;
      return;
    }
    const space = w.hopperHalfWidth - w.radius - 1;
    this.#lane = (this.#lane + 1) % 3;
    const x = (this.#lane - 1) * space * 0.92 + between(this.#random, -0.08, 0.08) * space;
    addBean(w, x, w.hopperMouth - 1.6 * w.radius, DROP_SPEED);
  }
}
