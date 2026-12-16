/** The picture of a finished game, for sharing: the total, and the three jars as they were poured. */
import { Picture } from './draw.ts';
import { must } from './must.ts';
import type { Reveal } from './reveal.ts';
import type { Round } from './round.ts';
import { scoreOf, verdict } from './rules.ts';
import { WORLD_WIDTH } from './tuning.ts';

/** A jar that has been counted, with its beans. */
export interface CountedJar {
  readonly round: Round;
  readonly reveal: Reveal;
}

const WIDTH = 1200;
const HEIGHT = 900;
/** Where the jars stand. */
const COUNTER_TOP = 690;
const JAR_SCALE = 1.08;
const FONT = "Fredoka, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
const INK = '#4a1030';

/** `address`: printed at the bottom, as apps may leave out the text that comes with a picture. */
export function drawCard(jars: ReadonlyArray<CountedJar>, address: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = must(canvas.getContext('2d'));
  const write = (words: string, x: number, y: number, size: number, weight: number): void => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillText(words, x, y);
  };

  ctx.fillStyle = '#f6b7cd';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#7d1f4d';
  ctx.fillRect(0, COUNTER_TOP, WIDTH, HEIGHT - COUNTER_TOP);
  ctx.fillStyle = '#a53a6c';
  ctx.fillRect(0, COUNTER_TOP, WIDTH, 7);

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  const total = jars.reduce((sum, { round }) => sum + scoreOf(round.world.count, round.target), 0);
  write('How many jellybeans', WIDTH / 2, 96, 52, 600);
  write(`${total} / 300`, WIDTH / 2, 252, 160, 700);

  ctx.fillStyle = '#ffffff';
  const column = WORLD_WIDTH * JAR_SCALE;
  const middleOf = (i: number): number => WIDTH / 2 + (i - 1) * column;
  for (const [i, { round }] of jars.entries()) {
    const poured = round.world.count;
    write(verdict(poured, round.target), middleOf(i), 762, 42, 600);
    write(`Poured ${poured}, target ${round.target}`, middleOf(i), 804, 27, 500);
  }
  write(address.replaceAll(/^https:\/\/|\/$/g, ''), WIDTH / 2, 866, 27, 500);

  for (const [i, jar] of jars.entries()) {
    Picture.drawStill(canvas, jar, { x: middleOf(i), counter: COUNTER_TOP, scale: JAR_SCALE });
  }
  return canvas;
}
