/** The beans' pictures, drawn once for each jar and then copied for every bean. */
import { must } from './must.ts';
import { COLORS } from './tuning.ts';

const INK = '#4a1030';
const WHITE = '#ffffff';

/** A picture is this many bean radii wide and high. */
export const SPRITE_SIZE = 3;

export interface Sprites {
  /** In the order of `COLORS`. */
  beans: Array<HTMLCanvasElement>;
  /** A bean past the target. */
  extra: HTMLCanvasElement;
  /** The outline of a missing bean. */
  ghost: HTMLCanvasElement;
}

interface Stroke {
  width: number;
  color: string;
  x?: number;
  y?: number;
  /** Half the length of the bend. */
  reach?: number;
}

/** A `#rrggbb` color, darkened by a share from 0 to 1. */
function darken(color: string, amount: number): string {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(color.slice(start, start + 2), 16);
    return Math.round(value * (1 - amount))
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

/** Draws with one unit to a bean's radius, from the middle of a square `scale` pixels to the unit. */
function drawSprite(scale: number, strokes: Array<Stroke>): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  const size = Math.ceil(scale * SPRITE_SIZE);
  canvas.width = size;
  canvas.height = size;
  const g = must(canvas.getContext('2d'));
  g.translate(size / 2, size / 2);
  g.scale(scale, scale);
  g.lineCap = 'round';
  for (const stroke of strokes) {
    bend(g, stroke);
  }
  return g;
}

/** A bean is a thick, slightly bent line with round ends. */
function bend(
  g: CanvasRenderingContext2D,
  { width, color, x = 0, y = 0, reach = 0.4 }: Stroke,
): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(-reach + x, 0.07 + y);
  g.quadraticCurveTo(x, -0.13 + y, reach + x, 0.07 + y);
  g.stroke();
}

function drawBean(scale: number, color: string): HTMLCanvasElement {
  const white = color === WHITE;
  return drawSprite(scale, [
    { width: 1.74, color: white ? '#c98aa6' : darken(color, 0.32) },
    { width: 1.56, color: white ? '#f3dbe5' : darken(color, 0.1) },
    { width: 1.2, color, y: -0.12 },
    { width: 0.3, color: 'rgba(255,255,255,.8)', x: -0.12, y: -0.42, reach: 0.26 }, // the shine
  ]).canvas;
}

function drawGhost(scale: number): HTMLCanvasElement {
  const g = drawSprite(scale, [{ width: 1.62, color: INK }]);
  g.globalCompositeOperation = 'destination-out'; // cut out the middle
  bend(g, { width: 1.4, color: '#000' });
  return g.canvas;
}

/** `scale`: how many pixels a bean's radius takes. */
export function makeSprites(scale: number): Sprites {
  return {
    beans: COLORS.map((color) => drawBean(scale, color)),
    extra: drawBean(scale, INK),
    ghost: drawGhost(scale),
  };
}
