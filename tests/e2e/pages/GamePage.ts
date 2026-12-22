import { expect } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';
import { must } from '../../../src/must.ts';
import type { JellybeansReport } from '../../../src/report.ts';

/** The screens the page is laid out for, besides the project's own: phones both ways up, and small windows. */
const SCREENS = [
  { width: 360, height: 600 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 700, height: 750 },
  { width: 800, height: 500 },
  { width: 1200, height: 700 },
];

/** The game: the words above the jar, the jar itself, and the words below it. */
export class GamePage {
  readonly page: Page;
  readonly jar: Locator;
  readonly round: Locator;
  /** The switch between the daily and practice. */
  readonly modes: Locator;
  readonly mute: Locator;
  /** "Pour 47 jellybeans". */
  readonly ask: Locator;
  readonly clock: Locator;
  /** The number that counts up, and "Target 47" under it. */
  readonly number: Locator;
  readonly goal: Locator;
  readonly message: Locator;
  readonly score: Locator;
  /** "Tap for the next jar". */
  readonly hint: Locator;
  /** The total, at the end of a game. */
  readonly card: Locator;
  readonly practice: Locator;
  /** The button that opens the statistics. */
  readonly chart: Locator;
  readonly statistics: Locator;
  readonly #isTouch: boolean;
  #touch: CDPSession | null = null;

  constructor(page: Page, isTouch: boolean) {
    this.page = page;
    this.#isTouch = isTouch;
    this.jar = page.getByRole('application', { name: /^Jar\./ });
    this.round = page.locator('#round');
    this.modes = page.locator('#modes');
    this.mute = page.locator('#mute');
    this.ask = page.locator('#ask');
    this.clock = page.locator('#clock');
    this.number = page.locator('#num');
    this.goal = page.locator('#goal');
    this.message = page.locator('#msg');
    this.score = page.locator('#score');
    this.hint = page.locator('#hint');
    this.card = page.locator('#card');
    this.chart = page.locator('#chart');
    this.statistics = page.locator('#statistics');
    this.practice = page.locator('#practice');
  }

  /** The script has run, and the first jar waits with its clock stopped. */
  async waitForLoad(): Promise<void> {
    await this.page.waitForFunction(() => typeof window.jellybeansReport === 'function');
    expect(await this.report()).toMatchObject({ state: 'pour', round: 1, inJar: 0, timeLeft: 6 });
    await expect(this.message).toHaveText('Hold to pour');
  }

  report(): Promise<JellybeansReport> {
    return this.page.evaluate(() => window.jellybeansReport());
  }

  /** Press on the middle of the jar and keep holding: a finger on a phone, else the mouse. */
  async hold(): Promise<void> {
    const { x, y, width, height } = must(await this.jar.boundingBox());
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

  async tap(): Promise<void> {
    await this.hold();
    await this.letGo();
  }

  /** Hold until there are at least this many beans in the jar. */
  async pour(beans: number): Promise<void> {
    await this.hold();
    await this.page.waitForFunction((enough) => window.jellybeansReport().inJar >= enough, beans);
    await this.letGo();
  }

  /** Wait for the time to run out and the count to end. The number shown is the number of beans in the jar. */
  async expectCounted(): Promise<JellybeansReport> {
    const longest = 120_000; // the last jar's clock alone is 13 s, and it runs slowly on a slow machine
    await this.page.waitForFunction(() => window.jellybeansReport().state === 'result', null, {
      timeout: longest,
    });
    const report = await this.report();
    await expect(this.number).toHaveText(String(report.inJar));
    await expect(this.goal).toHaveText(`Target ${report.target}`);
    await expect(this.score).toHaveText(`Score ${report.score}`);
    return report;
  }

  /** On every kind of screen: all the words and buttons can be seen, apart from each other. */
  async expectTidy(): Promise<void> {
    const own = must(this.page.viewportSize());
    for (const size of [own, ...SCREENS]) {
      await this.page.setViewportSize(size);
      // The picture has been laid out again for this size, and drawn.
      await expect.poll(() => this.#problems()).toEqual([]);
    }
    await this.page.setViewportSize(own);
  }

  /** On every kind of screen: the whole statistics card shows, and none of it has to be scrolled. */
  async expectStatisticsFit(): Promise<void> {
    const own = must(this.page.viewportSize());
    for (const size of [own, ...SCREENS]) {
      await this.page.setViewportSize(size);
      await expect
        .poll(() => this.statistics.evaluate((e) => e.scrollHeight <= e.clientHeight), {
          message: `at ${size.width}x${size.height}`,
        })
        .toBe(true);
    }
    await this.page.setViewportSize(own);
  }

  /** What is wrong with the layout now, in words. */
  async #problems(): Promise<Array<string>> {
    const parts = {
      round: this.round,
      modes: this.modes,
      chart: this.chart,
      mute: this.mute,
      ask: this.ask,
      clock: this.clock,
      number: this.number,
      goal: this.goal,
      card: this.card,
      message: this.message,
      score: this.score,
      hint: this.hint,
    };
    const { width, height } = must(this.page.viewportSize());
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
