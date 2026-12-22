/** Starts the game: connects the page's controls to it and runs the frame loop. */
import { Picture } from './draw.ts';
import { Game } from './game.ts';
import type { Random } from './math.ts';
import { Page } from './page.ts';
import { jellybeansReport } from './report.ts';
import type { Sound } from './sound.ts';

/** The longest a frame may count for, in seconds, so that the game does not jump after a pause. */
const LONGEST_FRAME = 0.05;

export interface AppOptions {
  sound: Sound;
  random: Random;
  /** The number of today's daily. */
  today: () => number;
}

/** Did the event happen on a button? */
function isOnButton(event: Event): boolean {
  const path = event.composedPath();
  return [...document.querySelectorAll('button')].some((button) => path.includes(button));
}

/** A press anywhere but on a button plays the game. */
function listenToPresses(page: Page, game: Game, sound: Sound): void {
  /** The finger or mouse that pressed last. Lifting another one, as from a button, does not stop the pour. */
  let pressing: number | null = null;
  window.addEventListener('pointerdown', (event) => {
    if (page.statistics.open) {
      if (event.target === page.statistics) {
        page.statistics.close(); // a press beside the card
      }
      return;
    }
    if (isOnButton(event) || event.button) {
      return;
    }
    event.preventDefault();
    page.mute.blur(); // or the space bar would still press it
    pressing = event.pointerId;
    try {
      page.stage.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone. Its pointerup still ends the pour.
    }
    game.press();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    window.addEventListener(type, (event) => {
      sound.unlock();
      if (event.pointerId === pressing) {
        game.release();
      }
    });
  }
  // Without this, lifting the finger would also click a Play again button that has just appeared under it.
  window.addEventListener('touchend', (event) => {
    if (!isOnButton(event)) {
      event.preventDefault();
    }
  });
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    window.addEventListener(type, (event) => event.preventDefault());
  }
}

/** The space bar does what a press does, unless a button has the focus: then it presses the button. */
function listenToSpaceBar(page: Page, game: Game): void {
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || isOnButton(event) || page.statistics.open) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      game.press();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      game.release();
    }
  });
}

function listenToMute(page: Page, sound: Sound): void {
  let muted = false;
  page.mute.addEventListener('click', (event) => {
    muted = !muted;
    page.showMuted(muted);
    sound.setMuted(muted);
    if (event.detail > 0) {
      page.mute.blur(); // Clicked, not pressed with a key: the space bar is for pouring again.
    }
  });
}

function listenToTop(page: Page, game: Game): void {
  for (const mode of ['daily', 'practice'] as const) {
    page[mode].addEventListener('click', (event) => {
      game.switchTo(mode);
      if (event.detail > 0) {
        page[mode].blur(); // as for the sound button
      }
    });
  }
  let byPointer = false;
  page.chart.addEventListener('click', (event) => {
    byPointer = event.detail > 0;
    game.showStatistics();
  });
  page.statistics.addEventListener('close', () => {
    if (byPointer) {
      page.chart.blur(); // the browser puts the focus back there, where the space bar would not pour
    }
  });
}

export function startApp({ sound, random, today }: AppOptions): void {
  const page = new Page();
  const picture = new Picture(page.canvas, page.stage);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isCalm = (): boolean => reducedMotion.matches;
  const game = new Game({ page, picture, sound, random, today, isCalm });

  listenToPresses(page, game, sound);
  listenToSpaceBar(page, game);
  listenToMute(page, sound);
  listenToTop(page, game);
  window.addEventListener('blur', () => game.release());
  document.addEventListener('visibilitychange', () => {
    game.release();
    if (!document.hidden) {
      game.comeBack();
    }
  });
  new ResizeObserver(() => picture.layout()).observe(page.stage);
  window.addEventListener('resize', () => picture.layout());
  window.jellybeansReport = () => jellybeansReport(game);

  let last = 0;
  const frame = (now: number): void => {
    const seconds = Math.min(LONGEST_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    game.frame(seconds);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame((now) => {
    last = now;
    frame(now);
  });
}
