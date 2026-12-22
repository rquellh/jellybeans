/** The words, numbers and buttons around the jar. */
import type { Daily } from './daily.ts';
import { must, find } from './must.ts';
import type { Result } from './rules.ts';
import { share } from './share.ts';
import type { Shareable, Shared } from './share.ts';
import { averageOf, BANDS } from './statistics.ts';
import type { Tally } from './statistics.ts';
import { TIME } from './tuning.ts';

/** The clock turns red for this many seconds at the end. */
const LOW_TIME = 3;

/** What the Share button says afterwards. */
const SHARE_LABELS: Record<Shared, string> = {
  shared: 'Share',
  copied: 'Copied',
  failed: 'Could not copy',
};

/** Sets the text only if it changed, so that screen readers are not told the same thing again. */
function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

export type Mode = 'daily' | 'practice';

/** The switch on the statistics, like the one at the top of the page. */
const switchOf = (mode: Mode): string => `
  <button type="button" value="daily" aria-pressed="${mode === 'daily'}">Daily</button>
  <button type="button" value="practice" aria-pressed="${mode === 'practice'}">Practice</button>`;

/** What the card at the end of a game says. `best` is the best total, this one included. */
export interface Summary {
  results: ReadonlyArray<Result>;
  total: number;
  best: number;
  isRecord: boolean;
  /** Null for practice. */
  daily: Daily | null;
}

const dailyNote = ({ streak }: Daily): string =>
  streak > 1 ? `<p>${streak} days in a row</p>` : '';

export class Page {
  readonly stage = find('stage');
  readonly canvas = find<HTMLCanvasElement>('c');
  readonly mute = find<HTMLButtonElement>('mute');
  readonly daily = find<HTMLButtonElement>('daily');
  readonly practice = find<HTMLButtonElement>('practice');
  readonly chart = find<HTMLButtonElement>('chart');
  readonly statistics = find<HTMLDialogElement>('statistics');

  readonly #top = find('top');
  readonly #round = find('round');
  readonly #ask = find('ask');
  readonly #clock = find('clock');
  readonly #timeBar = find('left');
  readonly #seconds = find('secs');
  readonly #tally = find('tally');
  readonly #number = find('num');
  readonly #goal = find('goal');
  readonly #card = find('card');
  readonly #message = find('msg');
  readonly #score = find('score');
  readonly #hint = find('hint');

  /** The line under the jar. The score and the hint below it are only there with a result. */
  say(message: string, score = '', hint = ''): void {
    setText(this.#message, message);
    setText(this.#score, score);
    setText(this.#hint, hint);
  }

  showRound(index: number, target: number, isDaily: boolean): void {
    this.daily.ariaPressed = String(isDaily);
    this.practice.ariaPressed = String(!isDaily);
    this.#round.ariaLabel = `Jar ${index + 1} of 3`;
    for (const [i, dot] of [...this.#round.children].entries()) {
      dot.classList.toggle('on', i <= index);
    }
    this.#ask.innerHTML = `Pour <b>${target}</b> jellybeans`;
    this.#ask.hidden = false;
    this.#tally.hidden = true;
    this.#card.hidden = true;
    this.#clock.hidden = false;
    this.say('Hold to pour');
  }

  /** While beans are poured or counted, the switch stays in view but does nothing, and the statistics are hidden. */
  setBusy(busy: boolean): void {
    this.daily.disabled = busy;
    this.practice.disabled = busy;
    this.#top.classList.toggle('busy', busy);
  }

  /** Opens the statistics at one of the two games. The switch on the card shows the other. */
  showStatistics(
    mode: Mode,
    { tally: dailies, streak }: Pick<Daily, 'tally' | 'streak'>,
    practice: Tally,
  ): void {
    const isDaily = mode === 'daily';
    const tally = isDaily ? dailies : practice;
    const { played, best, bands } = tally;
    const numbers = [[played, `${isDaily ? 'day' : 'game'}${played === 1 ? '' : 's'} played`]];
    if (isDaily) {
      numbers.push([streak, `day${streak === 1 ? '' : 's'} in a row`]);
    }
    numbers.push([best, 'best total'], [averageOf(tally), 'average total']);
    const most = Math.max(1, ...bands);
    const rows = BANDS.map(({ name }, i) => {
      const count = bands[i] ?? 0;
      const bar = `<i><b style="width: ${(count / most) * 100}%"></b></i>`;
      return `<li><span>${name}</span> ${bar} <b>${count}</b></li>`;
    });
    this.statistics.innerHTML = `
      <div>
        <header>
          <h2 id="statistics-name">Statistics</h2>
          <div class="modes" role="group" aria-label="Statistics of">${switchOf(mode)}</div>
          <button id="close" type="button" aria-label="Close">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
          </button>
        </header>
        <ul class="numbers">
          ${numbers.map(([number, name]) => `<li><b>${number}</b> ${name}</li>`).join('')}
        </ul>
        <section>
          <h3>Your totals</h3>
          <ul class="bands">${rows.join('')}</ul>
        </section>
      </div>`;
    find('close').addEventListener('click', () => this.statistics.close());
    for (const button of this.statistics.querySelectorAll<HTMLButtonElement>('.modes button')) {
      button.addEventListener('click', () => {
        const other = button.value === 'daily' ? 'daily' : 'practice';
        this.showStatistics(other, { tally: dailies, streak }, practice);
        // The buttons are new, so the focus has to go to the one that was pressed.
        this.statistics.querySelector<HTMLElement>(`[value='${other}']`)?.focus();
      });
    }
    if (!this.statistics.open) {
      this.statistics.showModal();
    }
  }

  showClock(index: number, timeLeft: number): void {
    const time = Math.max(0, timeLeft);
    this.#timeBar.style.width = `${(time / must(TIME[index])) * 100}%`;
    setText(this.#seconds, time.toFixed(1));
    this.#clock.className = time <= LOW_TIME ? 'low' : '';
  }

  /** Swaps the clock for the count, at 0. */
  startTally(target: number): void {
    this.#ask.hidden = true;
    this.#clock.hidden = true;
    this.#tally.hidden = false;
    this.#number.className = '';
    this.#number.textContent = '0';
    this.#goal.textContent = `Target ${target}`;
  }

  showCount(shown: number, target: number): void {
    this.#number.textContent = String(shown);
    this.#number.className = shown > target ? 'over' : '';
  }

  /** `pop`: from 0 (its own size) to 1 (a tenth bigger). */
  swellCount(pop: number): void {
    this.#number.style.transform = `scale(${1 + 0.1 * pop})`;
  }

  showResult(message: string, score: number, isLast: boolean): void {
    this.#number.style.transform = '';
    this.say(message, `Score ${score}`, isLast ? '' : 'Tap for the next jar');
  }

  showMuted(muted: boolean): void {
    this.mute.ariaLabel = muted ? 'Unmute sound' : 'Mute sound'; // the styles pick the icon by it
  }

  /** The card at the end of a game, in place of all the other words. */
  showTotal(
    { results, total, best, isRecord, daily }: Summary,
    shareable: Promise<Shareable>,
    onNext: () => void,
  ): void {
    const rows = results.map(
      ({ target, poured, score }) =>
        `<tr><td>${target}</td><td>${poured}</td><td>${score}</td></tr>`,
    );
    const practiceNote = `<p>${isRecord ? 'That is your best total yet' : `Best total ${best}`}</p>`;
    this.#card.innerHTML = `
      <p>Your total${daily ? ` for daily #${daily.number}` : ''}</p>
      <h2>${total} / 300</h2>
      <table>
        <thead>
          <tr><th scope="col">Target</th><th scope="col">Poured</th><th scope="col">Score</th></tr>
        </thead>
        <tbody>${rows.join('')}</tbody>
      </table>
      ${daily ? dailyNote(daily) : practiceNote}
      <div class="actions">
        <button id="share" type="button">Share</button>
        <button id="next" type="button">${daily ? 'Practice' : 'Play again'}</button>
      </div>`;
    this.#card.hidden = false;
    this.#ask.hidden = true;
    this.#clock.hidden = true;
    this.#tally.hidden = true;
    this.say('', '', daily ? 'Tap to practice' : 'Tap to play again');
    find('next').addEventListener('click', onNext);
    const shareButton = find('share');
    const onShared = (shared: Shared): void => setText(shareButton, SHARE_LABELS[shared]);
    shareButton.addEventListener(
      'click',
      () => void shareable.then(share).then(onShared, () => onShared('failed')),
    );
  }
}
