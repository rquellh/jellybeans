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
}

/** Did the event happen on a button? */
function isOnButton(event: Event): boolean {
  const path = event.composedPath();
  return [...document.querySelectorAll('button')].some((button) => path.includes(button));
}

function listenToStage(stage: HTMLElement, game: Game, sound: Sound): void {
  stage.addEventListener('pointerdown', (event) => {
    if (isOnButton(event) || event.button) {
      return;
    }
    event.preventDefault();
    stage.focus({ preventScroll: true });
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone. Its pointerup still ends the pour.
    }
    game.press();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(type, () => {
      sound.unlock();
      game.release();
    });
  }
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    stage.addEventListener(type, (event) => event.preventDefault());
  }
}

/** The space bar pours, unless a button has the focus: then it presses the button. */
function listenToSpaceBar(game: Game): void {
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || isOnButton(event)) {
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
  page.mute.addEventListener('click', () => {
    muted = !muted;
    page.mute.textContent = muted ? 'Unmute sound' : 'Mute sound';
    sound.setMuted(muted);
    page.focusStage();
  });
}

export function startApp({ sound, random }: AppOptions): void {
  const page = new Page();
  const picture = new Picture(page.canvas, page.stage);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const game = new Game({ page, picture, sound, random, isCalm: () => reducedMotion.matches });

  listenToStage(page.stage, game, sound);
  listenToSpaceBar(game);
  listenToMute(page, sound);
  page.go.addEventListener('click', () => game.next());
  window.addEventListener('blur', () => game.release());
  document.addEventListener('visibilitychange', () => game.release());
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
