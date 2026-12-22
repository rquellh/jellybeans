// The fakes at the page's edges: the sound, the screen's clock, and the few things jsdom lacks (drawing, layout).
import { vi } from 'vitest';
import type { Sound } from '../../src/sound.ts';

/** The sound: it only keeps what it was asked to play. */
export class FakeSound implements Sound {
  muted = false;
  /** How many beans were heard landing. */
  landed = 0;
  /** Every number the count called out. */
  counted: Array<number> = [];
  lastSecondsHeard = 0;
  timesUp = 0;
  /** The score of every chime. */
  chimes: Array<number> = [];

  unlock(): void {}

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  land(): void {
    this.landed++;
  }

  count(shown: number): void {
    this.counted.push(shown);
  }

  lastSeconds(): void {
    this.lastSecondsHeard++;
  }

  timeUp(): void {
    this.timesUp++;
  }

  chime(score: number): void {
    this.chimes.push(score);
  }
}

/** The screen and its clock: time moves only when a test says. */
export class FakeFrames {
  #now = 0;
  #waiting: Array<FrameRequestCallback> = [];

  install(): void {
    vi.stubGlobal('performance', { now: () => this.#now });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      this.#waiting.push(callback),
    );
  }

  /** Draw a frame every 50 ms for this many seconds. (The page counts at most 50 ms a frame.) */
  advance(seconds: number): void {
    for (let i = 0; i < Math.round(seconds * 20); i++) {
      this.#now += 50;
      for (const callback of this.#waiting.splice(0)) {
        callback(this.#now);
      }
    }
  }
}

/** Puts a stand-in on a prototype jsdom left without one. */
function fill(proto: Element, name: string, value: unknown): void {
  Object.defineProperty(proto, name, { value, configurable: true, writable: true });
}

const nothing = (): void => {};

/** Takes every drawing call the page makes, and draws nothing: the picture belongs to the browser tests. */
function fakeContext(this: HTMLCanvasElement) {
  return {
    canvas: this,
    setTransform: nothing,
    translate: nothing,
    scale: nothing,
    save: nothing,
    restore: nothing,
    beginPath: nothing,
    closePath: nothing,
    moveTo: nothing,
    lineTo: nothing,
    quadraticCurveTo: nothing,
    roundRect: nothing,
    clip: nothing,
    fill: nothing,
    stroke: nothing,
    fillRect: nothing,
    fillText: nothing,
    drawImage: nothing,
  };
}

/** What jsdom does not do: draw on a canvas, lay out the page, and capture a pointer. Once a file. */
export function fillGaps(): void {
  fill(HTMLCanvasElement.prototype, 'getContext', fakeContext);
  fill(HTMLCanvasElement.prototype, 'toBlob', (use: BlobCallback, type: string) =>
    use(new Blob(['a picture'], { type })),
  );
  fill(Element.prototype, 'getBoundingClientRect', () => new DOMRect(0, 0, 390, 600));
  fill(Element.prototype, 'setPointerCapture', () => {});
  fill(HTMLDialogElement.prototype, 'showModal', function showModal(this: HTMLDialogElement) {
    this.open = true;
  });
  fill(HTMLDialogElement.prototype, 'close', function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  });
}
