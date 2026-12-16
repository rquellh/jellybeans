import { expect } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';
import type { JellybeansReport } from '../../../src/report.ts';

/** The smallest phone the page is made for. */
const SMALL = { width: 360, height: 600 };

/** The game: the words above the jar, the jar itself, and the words and the button below it. */
export class GamePage {
  readonly page: Page;
  /** Where to press and hold. */
  readonly jar: Locator;
  readonly round: Locator;
  readonly best: Locator;
  readonly mute: Locator;
  /** "Pour 47 jellybeans". */
  readonly ask: Locator;
  readonly clock: Locator;
  /** The number that counts up, its bar, and the target's mark on it. */
  readonly number: Locator;
  readonly bar: Locator;
  readonly mark: Locator;
  readonly message: Locator;
  readonly detail: Locator;
  /** Count them, Next round, or See your total. */
  readonly go: Locator;
  /** The total, at the end of a game. */
  readonly card: Locator;
  readonly again: Locator;
  readonly #isTouch: boolean;
  #touch: CDPSession | null = null;

  constructor(page: Page, isTouch: boolean) {
    this.page = page;
    this.#isTouch = isTouch;
    this.jar = page.getByRole('application', { name: /^Jar\./ });
    this.round = page.locator('#round');
    this.best = page.locator('#best');
    this.mute = page.locator('#mute');
    this.ask = page.locator('#ask');
    this.clock = page.locator('#clock');
    this.number = page.locator('#num');
    this.bar = page.locator('#track');
    this.mark = page.locator('#markt');
    this.message = page.locator('#msg');
    this.detail = page.locator('#sub');
    this.go = page.locator('#go');
    this.card = page.locator('#card');
    this.again = page.getByRole('button', { name: 'Play again' });
  }

  /** The script has run, and the first jar waits with its clock stopped. */
  async waitForLoad(): Promise<void> {
    await this.page.waitForFunction(() => typeof window.jellybeansReport === 'function');
    expect(await this.report()).toMatchObject({ state: 'pour', round: 1, inJar: 0, timeLeft: 8 });
    await expect(this.message).toHaveText('Hold to pour');
  }

  report(): Promise<JellybeansReport> {
    return this.page.evaluate(() => window.jellybeansReport());
  }

  /** Press on the middle of the jar and keep holding: a finger on a phone, else the mouse. */
  async hold(): Promise<void> {
    const box = await this.jar.boundingBox();
    expect(box, 'the jar is on the screen').not.toBeNull();
    const { x, y, width, height } = box ?? { x: 0, y: 0, width: 0, height: 0 };
    const point = { x: x + width / 2, y: y + height / 2 };
    if (this.#isTouch) {
      // Playwright itself can only tap.
      this.#touch ??= await this.page.context().newCDPSession(this.page);
      await this.#touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point],
      });
    } else {
      await this.page.mouse.move(point.x, point.y);
      await this.page.mouse.down();
    }
  }

  async letGo(): Promise<void> {
    if (this.#touch) {
      await this.#touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await this.page.mouse.up();
    }
  }

  /** Hold until there are at least this many beans in the jar. */
  async pour(beans: number): Promise<void> {
    await this.hold();
    await this.page.waitForFunction((enough) => window.jellybeansReport().inJar >= enough, beans);
    await this.letGo();
  }

  /** Wait for the count to end. The number shown is the number of beans in the jar. */
  async expectCounted(): Promise<JellybeansReport> {
    await expect.poll(async () => (await this.report()).state).toBe('result');
    const report = await this.report();
    await expect(this.number).toHaveText(String(report.inJar));
    await expect(this.detail).toHaveText(
      `You poured ${report.inJar}. Round score ${report.score} out of 100`,
    );
    return report;
  }

  /** On this screen and on a small phone: all the words and buttons can be seen, apart from each other. */
  async expectTidy(): Promise<void> {
    const own = this.page.viewportSize() ?? SMALL;
    for (const size of [own, SMALL]) {
      await this.page.setViewportSize(size);
      // The picture has been laid out again for this size, and drawn.
      await expect.poll(() => this.#problems()).toEqual([]);
    }
    await this.page.setViewportSize(own);
  }

  /** What is wrong with the layout now, in words. */
  async #problems(): Promise<Array<string>> {
    const parts = {
      round: this.round,
      best: this.best,
      mute: this.mute,
      ask: this.ask,
      clock: this.clock,
      number: this.number,
      mark: this.mark,
      card: this.card,
      message: this.message,
      detail: this.detail,
      go: this.go,
    };
    const { width, height } = this.page.viewportSize() ?? SMALL;
    const problems: Array<string> = [];
    const boxes = [];
    for (const [name, part] of Object.entries(parts)) {
      // Boxes of no size hold no words now.
      const box = (await part.isVisible()) ? await part.boundingBox() : null;
      if (!box || !box.width || !box.height) {
        continue;
      }
      const right = box.x + box.width;
      const bottom = box.y + box.height;
      if (box.x < 0 || box.y < 0 || right > width || bottom > height) {
        problems.push(`${name} is off the screen at ${width}x${height}`);
      }
      for (const other of boxes) {
        const apart =
          right <= other.x + 0.5 ||
          other.right <= box.x + 0.5 ||
          bottom <= other.y + 0.5 ||
          other.bottom <= box.y + 0.5;
        if (!apart) {
          problems.push(`${name} overlaps ${other.name} at ${width}x${height}`);
        }
      }
      boxes.push({ name, x: box.x, y: box.y, right, bottom });
    }
    const scrolls = await this.page.evaluate(() =>
      [document.documentElement, document.body].some(
        (e) => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight,
      ),
    );
    if (scrolls) {
      problems.push(`the page scrolls at ${width}x${height}`);
    }
    return problems;
  }
}
