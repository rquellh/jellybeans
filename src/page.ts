/** The words, numbers and buttons around the jar. */
import { must, find } from './must.ts';
import type { Result } from './rules.ts';
import { share } from './share.ts';
import type { Shareable, Shared } from './share.ts';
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

export class Page {
  readonly stage = find('stage');
  readonly canvas = find<HTMLCanvasElement>('c');
  readonly mute = find<HTMLButtonElement>('mute');

  readonly #round = find('round');
  readonly #best = find('best');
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

  showRound(index: number, target: number, best: number): void {
    this.#round.textContent = `Round ${index + 1} of 3`;
    this.#best.textContent = best ? `Best ${best}` : '';
    this.#ask.innerHTML = `Pour <b>${target}</b> jellybeans`;
    this.#ask.hidden = false;
    this.#tally.hidden = true;
    this.#card.hidden = true;
    this.#clock.hidden = false;
    this.say('Hold to pour');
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

  showResult(verdict: string, score: number, isLast: boolean): void {
    this.#number.style.transform = '';
    this.say(verdict, `Score ${score}`, isLast ? '' : 'Tap for the next jar');
  }

  showMuted(muted: boolean): void {
    this.mute.ariaLabel = muted ? 'Unmute sound' : 'Mute sound'; // the styles pick the icon by it
  }

  /** The card at the end of a game. `best` is the best total, this one included. */
  showTotal(
    results: ReadonlyArray<Result>,
    { total, best, isRecord }: { total: number; best: number; isRecord: boolean },
    shareable: Promise<Shareable>,
    onAgain: () => void,
  ): void {
    const rows = results.map(
      ({ target, poured, score }) =>
        `<tr><td>${target}</td><td>${poured}</td><td>${score}</td></tr>`,
    );
    this.#card.innerHTML = `
      <p>Your total</p>
      <h2>${total} / 300</h2>
      <table>
        <thead>
          <tr><th scope="col">Target</th><th scope="col">Poured</th><th scope="col">Score</th></tr>
        </thead>
        <tbody>${rows.join('')}</tbody>
      </table>
      <p>${isRecord ? 'That is your best total yet' : `Best total ${best}`}</p>
      <div id="actions">
        <button id="share" type="button">Share</button>
        <button id="again" type="button">Play again</button>
      </div>`;
    this.#card.hidden = false;
    this.say(this.#message.textContent, this.#score.textContent, 'Tap to play again');
    this.#best.textContent = `Best ${best}`;
    find('again').addEventListener('click', onAgain);
    const shareButton = find('share');
    const onShared = (shared: Shared): void => setText(shareButton, SHARE_LABELS[shared]);
    shareButton.addEventListener(
      'click',
      () => void shareable.then(share).then(onShared, () => onShared('failed')),
    );
  }
}
