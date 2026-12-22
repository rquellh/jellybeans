// Opens the real page in jsdom: the real index.html (with its styles) and the real app. Only the edges are fake: see
// browser.ts.
import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import html from '../../index.html?raw';
import { startApp } from '../../src/app.ts';
import { seeded } from '../../src/math.ts';
import { find } from '../../src/must.ts';
import { addTotal, NO_GAMES } from '../../src/statistics.ts';
import { saveDaily } from '../../src/storage.ts';
import { FakeFrames, FakeSound } from './browser.ts';

export { screen, within } from '@testing-library/dom';

export interface Mounted {
  user: UserEvent;
  sound: FakeSound;
  frames: FakeFrames;
  /** Lets this many days go by. */
  sleep: (days: number) => void;
}

let listeners: AbortController | null = null;

/** The day every test begins on, as the daily's number. */
export const TODAY = 10;

/** Practice with the first jar waiting, as after today's daily. The same seed deals the same jars. */
export function mountPage({ seed = 1 }: { seed?: number } = {}): Mounted {
  const result = { target: 50, poured: 50, score: 0 };
  saveDaily({
    number: TODAY,
    results: [result, result, result],
    streak: 1,
    tally: addTotal(NO_GAMES, 0),
  });
  const page = openPage({ seed });
  find('practice').click();
  page.frames.advance(0.1);
  return page;
}

/** Open the page as a visit does: with the daily, or its total if it is finished. */
export function openPage({ seed = 1, day = TODAY }: { seed?: number; day?: number } = {}): Mounted {
  const page = new DOMParser().parseFromString(html, 'text/html');
  for (const script of page.querySelectorAll('script')) {
    script.remove();
  }
  document.head.replaceChildren(...page.querySelectorAll('style'));
  document.body.innerHTML = page.body.innerHTML;

  const frames = new FakeFrames();
  frames.install();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
    },
  );

  listeners = new AbortController(); // so the listeners the page puts on the window come off again
  const { signal } = listeners;
  const listen = window.addEventListener.bind(window);
  const spy = vi
    .spyOn(window, 'addEventListener')
    .mockImplementation((type, listener) => listen(type, listener, { signal }));
  const sound = new FakeSound();
  let today = day;
  startApp({ sound, random: seeded(seed), today: () => today });
  spy.mockRestore();
  frames.advance(0.1);

  const sleep = (days: number): void => {
    today += days;
  };
  return { user: userEvent.setup({ delay: null }), sound, frames, sleep };
}

/** Undo everything mountPage did, as leaving the page would. The setup file calls it after each test. */
export function leavePage(): void {
  listeners?.abort();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.head.replaceChildren();
  document.body.replaceChildren();
}

/** Which jar is being played: 1, 2 or 3. */
export const jarNumber = () =>
  Number(/^Jar (\d) of 3$/.exec(find('round').ariaLabel ?? '')?.[1] ?? Number.NaN);

export const theJar = () => screen.getByRole('application', { name: /^Jar\./ });

export const button = (name: string) => screen.getByRole('button', { name });

/** The names of all the buttons that can be seen. */
export const buttons = () =>
  screen
    .getAllByRole('button')
    .map((each) => each.getAttribute('aria-label') ?? each.textContent.trim());

export async function hold(user: UserEvent): Promise<void> {
  await user.pointer({ keys: '[MouseLeft>]', target: theJar() });
}

export async function letGo(user: UserEvent): Promise<void> {
  await user.pointer({ keys: '[/MouseLeft]', target: theJar() });
}

export async function tap(user: UserEvent): Promise<void> {
  await hold(user);
  await letGo(user);
}

/** The clock, as shown. It is hidden from screen readers, so it has no role or name. */
export const clock = () => find('secs').textContent;

/** The number asked for, as shown. */
export const target = () =>
  Number(/^Pour (\d+) jellybeans$/.exec(find('ask').textContent)?.[1] ?? Number.NaN);

/** What the page says about a jar that has been counted. */
export function result() {
  const words = screen.getByText(/^Score \d+$/).textContent;
  return { poured: Number(find('num').textContent), score: Number(words.slice('Score '.length)) };
}

/** Draw frames until the page says this, for 20 seconds at most. */
export function advanceTo(frames: FakeFrames, text: string | RegExp): void {
  for (let i = 0; i < 400 && !screen.queryByText(text); i++) {
    frames.advance(0.05);
  }
  expect(screen.getByText(text)).toBeVisible();
}

/** Pour for this many seconds, then wait for the time to run out and the result to appear. */
export async function playJar({ user, frames }: Mounted, seconds: number): Promise<void> {
  await hold(user);
  frames.advance(seconds);
  await letGo(user);
  advanceTo(frames, /^Score \d+$/);
}
