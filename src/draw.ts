/** The picture: the counter, the jar with its beans, and the striped hopper above it. */
import { shapeWidth } from './jar.ts';
import { clamp } from './math.ts';
import { must } from './must.ts';
import type { World } from './physics.ts';
import type { Reveal } from './reveal.ts';
import type { Round } from './round.ts';
import { makeSprites, SPRITE_SIZE } from './sprites.ts';
import type { Sprites } from './sprites.ts';
import { COUNTER, WORLD_HEIGHT, WORLD_WIDTH, ZOOM } from './tuning.ts';

/** The parts of a count that show in the jar. */
type Counted = Pick<Reveal, 'calm' | 'countedAt' | 'doneAt' | 'ghosts' | 'rank' | 'score' | 'time'>;

/** What there is to draw. */
export interface Scene {
  readonly round: Round;
  /** The count, once it has begun. */
  readonly reveal: Reveal | null;
  /** How hard the picture shakes, from 1 down to 0. */
  readonly shake: number;
  /** The player asked for reduced motion. */
  readonly calm: boolean;
}

/** Where the world is on the page: `left` and `top` are its corner, in CSS pixels, and `scale` is pixels to a unit. */
interface View {
  left: number;
  top: number;
  scale: number;
  /** Device pixels to a CSS pixel. */
  density: number;
  pageWidth: number;
  /** The highest point that shows, in world units. */
  highest: number;
}

const MIDDLE = WORLD_WIDTH / 2;
/** How far the jar stands above the counter's edge, for the thickness of the glass. */
const GLASS = 2.5;
/** How much wider the hopper's top is than its opening, on each side. */
const FLARE = 12;

/** What a jar needs beside it, on each side, and above it for the hopper. */
const BESIDE = 12;
const ABOVE = 98;
/** The least of the counter that shows under a jar, in CSS pixels, before the words begin. */
const COUNTER_EDGE = 5;

/** Seconds that a bean hops for when it is counted. */
const HOP = 0.28;

/** Where the jar's rim is. */
const jarTopOf = (world: World): number => COUNTER - GLASS - world.height;

export class Picture {
  readonly #canvas: HTMLCanvasElement;
  readonly #stage: HTMLElement;
  readonly #ctx: CanvasRenderingContext2D;
  #view: View = { left: 0, top: 0, scale: 1, density: 1, pageWidth: 0, highest: 0 };
  /** The jar that the view is made for. */
  #round: Round | null = null;
  /** Made when next needed, as they depend on the size of the beans and of the page. */
  #sprites: Sprites | null = null;

  constructor(canvas: HTMLCanvasElement, stage: HTMLElement) {
    this.#canvas = canvas;
    this.#stage = stage;
    this.#ctx = must(canvas.getContext('2d'));
  }

  /** Looks at another jar. */
  show(round: Round): void {
    this.#round = round;
    this.layout();
  }

  /** Fits the world in the stage, or only the jar if that is closer. Call it when the page changes size. */
  layout(): void {
    const canvas = this.#canvas;
    const page = document.body.getBoundingClientRect();
    const stage = this.#stage.getBoundingClientRect();
    const density = Math.min(3, devicePixelRatio || 1);
    const width = Math.round(page.width * density);
    const height = Math.round(page.height * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const whole = Math.min(stage.width / WORLD_WIDTH, stage.height / WORLD_HEIGHT);
    // The counter goes on below the stage, behind the words there.
    const under = page.bottom - stage.bottom;
    const edge = Math.max(COUNTER_EDGE, (WORLD_HEIGHT - COUNTER) * whole - under);
    const scale = Math.max(whole, this.#closest(stage.width, stage.height - edge, whole));
    this.#view = {
      left: stage.left + (stage.width - WORLD_WIDTH * scale) / 2,
      top: stage.bottom - edge - COUNTER * scale,
      scale,
      density,
      pageWidth: page.width,
      highest: COUNTER - (stage.height - edge) / scale,
    };
    this.#sprites = null;
  }

  /** The scale at which the jar and its hopper fill this room, but no closer than the jar's zoom. */
  #closest(width: number, height: number, whole: number): number {
    if (!this.#round) {
      return whole;
    }
    const { index, world } = this.#round;
    const half = Math.max(...world.shape.profile.map(([, halfWidth]) => halfWidth)) * world.height;
    return Math.min(
      whole * must(ZOOM[index]),
      width / (2 * (half + BESIDE)),
      height / (world.height + ABOVE),
    );
  }

  /** Draws only a counted jar on another canvas, at rest: its middle at `x`, standing on a counter. */
  static drawStill(
    canvas: HTMLCanvasElement,
    { round, reveal }: { round: Round; reveal: Reveal },
    { x, counter, scale }: { x: number; counter: number; scale: number },
  ): void {
    const picture = new Picture(canvas, canvas);
    picture.#view = {
      ...picture.#view,
      left: x - MIDDLE * scale,
      top: counter - COUNTER * scale,
      scale,
    };
    const { countedAt, doneAt, ghosts, rank, score, time } = reveal;
    const still = { calm: true, countedAt, doneAt, ghosts, rank, score, time };
    picture.#useWorldUnits(0);
    picture.#drawJar(round, still, 0);
  }

  draw(scene: Scene): void {
    const ctx = this.#ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#f6b7cd';
    ctx.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
    this.#useWorldUnits(scene.shake);
    this.#drawCounter();
    this.#drawJar(scene.round, scene.reveal, scene.shake);
    this.#drawHopper(scene, jarTopOf(scene.round.world));
  }

  /** The jar and the beans in it. */
  #drawJar(round: Round, reveal: Counted | null, shake: number): void {
    const { world } = round;
    const jarTop = jarTopOf(world);
    this.#traceJar(world, jarTop, true);
    this.#ctx.fillStyle = '#fbdde7';
    this.#ctx.fill();
    this.#drawBeans(round, reveal, jarTop);
    this.#useWorldUnits(shake);
    this.#drawGlass(world, jarTop);
  }

  #useWorldUnits(shake: number): void {
    const { left, top, scale, density } = this.#view;
    const sideways = shake > 0 ? Math.sin(shake * 40) * shake * 4 : 0;
    const k = scale * density;
    this.#ctx.setTransform(k, 0, 0, k, (left + sideways) * density, top * density);
  }

  #drawCounter(): void {
    const ctx = this.#ctx;
    const { left, scale, pageWidth } = this.#view;
    const start = -left / scale - 20;
    const width = pageWidth / scale + 40;
    ctx.fillStyle = '#7d1f4d';
    ctx.fillRect(start, COUNTER, width, 2000);
    ctx.fillStyle = '#a53a6c';
    ctx.fillRect(start, COUNTER, width, 5);
  }

  /** The outside of the glass, from the rim down one side and up the other. `closed`: also across the rim. */
  #traceJar({ shape, height, radius }: World, top: number, closed: boolean): void {
    const ctx = this.#ctx;
    const thickness = 2 + 0.16 * radius;
    const points = 60;
    // Closer together near the base, where the corners are.
    const depthOf = (i: number): number => 1 - (1 - i / points) ** 2;
    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const t = depthOf(i);
      const x = MIDDLE - shapeWidth(shape, t) * height - thickness;
      ctx.lineTo(x, top + t * (height + thickness));
    }
    for (let i = points; i >= 0; i--) {
      const t = depthOf(i);
      const x = MIDDLE + shapeWidth(shape, t) * height + thickness;
      ctx.lineTo(x, top + t * (height + thickness));
    }
    if (closed) {
      ctx.closePath();
    }
  }

  /** The glass in front of the beans: the outline, a highlight and the rim. */
  #drawGlass(world: World, top: number): void {
    const ctx = this.#ctx;
    const { shape, height } = world;
    this.#traceJar(world, top, false);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#c0668c';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.lineWidth = Math.max(3, height * 0.022);
    ctx.beginPath();
    for (let t = 0.12; t < 0.62; t += 0.02) {
      ctx.lineTo(MIDDLE - shapeWidth(shape, t) * height * 0.86, top + t * height);
    }
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff';
    const rim = shapeWidth(shape, 0) * height + 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(MIDDLE + side * rim, top);
      ctx.lineTo(MIDDLE + side * (rim + 3), top);
      ctx.stroke();
    }
  }

  #drawBeans(round: Round, reveal: Counted | null, jarTop: number): void {
    const { world, target } = round;
    const ctx = this.#ctx;
    this.#sprites ??= makeSprites(world.radius * (this.#view.scale * this.#view.density * 1.25));
    const sprites = this.#sprites;
    for (let i = 0; i < world.count; i++) {
      // A bean looks the same turned halfway round, so this keeps its shine on top.
      let angle = must(world.angle[i]) % Math.PI;
      if (angle > Math.PI / 2) {
        angle -= Math.PI;
      } else if (angle < -Math.PI / 2) {
        angle += Math.PI;
      }
      let sprite = must(sprites.beans[must(world.color[i])]);
      let size = 1;
      let lift = 0;
      if (reveal) {
        const age = reveal.time - must(reveal.countedAt[i]);
        const place = must(reveal.rank[i]);
        const counted = age >= 0;
        ctx.globalAlpha = counted ? 1 : 0.3;
        if (counted && place >= target) {
          sprite = sprites.extra;
        }
        if (!reveal.calm && counted && age < HOP) {
          const u = age / HOP;
          lift = Math.sin(Math.PI * u) * world.radius * 0.9;
          size = 1 + 0.35 * (1 - u);
        }
        if (!reveal.calm && reveal.doneAt !== null && reveal.score >= 90) {
          // A good guess: a wave runs up through the jar.
          const u = (reveal.time - reveal.doneAt - (place / world.count) * 0.5) / 0.4;
          if (u > 0 && u < 1) {
            lift = Math.sin(Math.PI * u) * 9;
          }
        }
      }
      const x = must(world.x[i]);
      const y = jarTop + must(world.y[i]) - lift;
      this.#stamp(sprite, x, y, angle, size, world.radius);
    }
    if (reveal) {
      this.#drawGhosts(reveal, sprites.ghost, jarTop, world.radius);
    }
    ctx.globalAlpha = 1;
  }

  /** The outlines of the missing beans, which appear one after another. */
  #drawGhosts(reveal: Counted, sprite: HTMLCanvasElement, jarTop: number, radius: number): void {
    const { ghosts, doneAt } = reveal;
    if (doneAt === null) {
      return;
    }
    for (let i = 0; i < ghosts.length; i++) {
      const ghost = must(ghosts[i]);
      const shown = clamp((reveal.time - doneAt) * 3 - (i / ghosts.length) * 2, 0, 1);
      this.#ctx.globalAlpha = 0.5 * (reveal.calm ? 1 : shown);
      this.#stamp(sprite, ghost.x, jarTop + ghost.y, ghost.angle, 1, radius);
    }
  }

  /** Puts a sprite at a place in the world, with `x` measured from the middle of the jar. */
  #stamp(
    sprite: HTMLCanvasElement,
    x: number,
    y: number,
    angle: number,
    size: number,
    radius: number,
  ): void {
    const ctx = this.#ctx;
    const { left, top, scale, density } = this.#view;
    const k = scale * density;
    const cos = Math.cos(angle) * k * size;
    const sin = Math.sin(angle) * k * size;
    ctx.setTransform(cos, sin, -sin, cos, left * density + (MIDDLE + x) * k, top * density + y * k);
    const width = radius * SPRITE_SIZE;
    ctx.drawImage(sprite, -width / 2, -width / 2, width, width);
  }

  /** The striped candy hopper. It trembles while it pours. */
  #drawHopper({ round, calm }: Scene, jarTop: number): void {
    const ctx = this.#ctx;
    const { world } = round;
    const trembling = round.holding && !round.full && !calm;
    const x = MIDDLE + (trembling ? Math.sin(performance.now() / 22) * 0.7 : 0);
    const mouth = jarTop + world.hopperMouth;
    const half = world.hopperHalfWidth + 2;
    const top = Math.max(mouth - 66, this.#view.highest + 8);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - half, mouth);
    ctx.lineTo(x - half, mouth - 20);
    ctx.lineTo(x - half - FLARE, top);
    ctx.lineTo(x + half + FLARE, top);
    ctx.lineTo(x + half, mouth - 20);
    ctx.lineTo(x + half, mouth);
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - half - FLARE, top, 2 * half + 2 * FLARE, mouth - top);
    ctx.strokeStyle = '#ea5c98';
    ctx.lineWidth = 8;
    for (let y = mouth + 2 * half; y > top - 10; y -= 20) {
      ctx.beginPath();
      ctx.moveTo(x - half - 20, y);
      ctx.lineTo(x + half + 20, y - half);
      ctx.stroke();
    }
    ctx.restore();

    // The bands around its top and its opening.
    ctx.fillStyle = '#4a1030';
    ctx.beginPath();
    ctx.roundRect(x - half - 4, mouth - 5, 2 * half + 8, 8, 4);
    ctx.roundRect(x - half - FLARE - 4, top - 4, 2 * half + 2 * FLARE + 8, 8, 4);
    ctx.fill();
  }
}
