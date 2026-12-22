/** A game of three jars, the daily or practice: deals them, runs the pour and the count, and keeps the scores. */
import { drawCard } from './card.ts';
import type { CountedJar } from './card.ts';
import { addResult, dailyOn, dealRandom, isFinished, jarRandom } from './daily.ts';
import type { Daily } from './daily.ts';
import type { Picture, Scene } from './draw.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import type { Mode, Page } from './page.ts';
import { findGaps, Reveal } from './reveal.ts';
import { Round } from './round.ts';
import type { RoundEvents } from './round.ts';
import { deal, scoreOf, totalOf, verdict } from './rules.ts';
import type { Deal, Result } from './rules.ts';
import { ADDRESS, makeShareable } from './share.ts';
import type { Sound } from './sound.ts';
import { addTotal } from './statistics.ts';
import { loadDaily, loadPractice, saveDaily, savePractice } from './storage.ts';
import { RANGES, STEP } from './tuning.ts';

const ROUNDS = RANGES.length;
/** Presses are ignored for this many seconds after a result or the total appears, so that nobody skips it by accident. */
const RESULT_GUARD = 0.5;
/** The last jar's result gives way to the total after this many seconds. */
const TOTAL_DELAY = 1.8;

function resultOf({ target, world }: Round): Result {
  return { target, poured: world.count, score: scoreOf(world.count, target) };
}

export interface GameParts {
  page: Page;
  picture: Picture;
  sound: Sound;
  random: Random;
  /** The number of today's daily. */
  today: () => number;
  /** Whether the player asks for reduced motion now. */
  isCalm: () => boolean;
}

export class Game implements Scene {
  round: Round;
  reveal: Reveal | null = null;
  shake = 0;
  /** The jars counted so far in this game. */
  results: Array<Result> = [];

  /** The same jars with their beans, for the picture to share. */
  #counted: Array<CountedJar> = [];

  readonly #page: Page;
  readonly #picture: Picture;
  readonly #sound: Sound;
  readonly #random: Random;
  readonly #today: () => number;
  readonly #isCalm: () => boolean;
  readonly #events: RoundEvents;
  /** The last daily played, or being played. */
  #daily: Daily;
  /** This game is the daily. Otherwise it is practice. */
  #isDaily = true;
  #deal: Deal = { shapes: [], targets: [] };
  /** The practice games finished so far. */
  #tally = loadPractice();
  /** When the total appeared, in seconds since the last jar's result. */
  #totalAt = 0;
  /** Seconds of play that the physics has not caught up with. */
  #lag = 0;

  constructor({ page, picture, sound, random, today, isCalm }: GameParts) {
    this.#page = page;
    this.#picture = picture;
    this.#sound = sound;
    this.#random = random;
    this.#today = today;
    this.#isCalm = isCalm;
    this.#events = {
      onLand: () => sound.land(this.round.world.radius),
      onFull: () => page.say('The jar is full'),
      onTimeUp: () => {
        page.say('Time is up');
        sound.timeUp();
      },
      onLastSeconds: () => sound.lastSeconds(),
    };
    this.#daily = dailyOn(today(), loadDaily());
    this.round = this.#dealDaily();
    this.#showFinished();
  }

  get calm(): boolean {
    return this.#isCalm();
  }

  #startRound(index: number): Round {
    const round = new Round(
      index,
      must(this.#deal.targets[index]),
      must(this.#deal.shapes[index]),
      {
        random: this.#isDaily ? jarRandom(this.#daily.number, index) : this.#random,
        events: this.#events,
      },
    );
    this.reveal = null;
    this.#page.showRound(index, round.target, this.#isDaily);
    this.#page.showClock(index, round.timeLeft);
    this.#picture.show(round);
    return round;
  }

  /** A new day has begun since the last daily. */
  get #isNewDay(): boolean {
    return dailyOn(this.#today(), this.#daily) !== this.#daily;
  }

  /** Deals the jars of the daily. Returns the first that has not been counted, or an empty last one behind the total. */
  #dealDaily(): Round {
    this.#isDaily = true;
    this.results = [...this.#daily.results];
    this.#counted = [];
    this.#deal = deal(dealRandom(this.#daily.number));
    return this.#startRound(Math.min(this.results.length, ROUNDS - 1));
  }

  #showFinished(): void {
    if (isFinished(this.#daily)) {
      this.#showTotal();
    }
  }

  /** Goes to today's daily, or to its total. */
  openDaily(): void {
    this.#daily = dailyOn(this.#today(), this.#daily);
    this.round = this.#dealDaily();
    this.#showFinished();
  }

  /** The switch at the top. The daily waits where it was left, and practice starts again. */
  switchTo(mode: Mode): void {
    if ((mode === 'daily') === this.#isDaily) {
      return;
    }
    if (mode === 'daily') {
      this.openDaily();
    } else {
      this.#practice();
    }
  }

  showStatistics(): void {
    const daily = dailyOn(this.#today(), this.#daily);
    this.#page.showStatistics(this.#isDaily ? 'daily' : 'practice', daily, this.#tally);
  }

  /** Deals a new game of practice. */
  #practice(): void {
    this.#isDaily = false;
    this.results = [];
    this.#counted = [];
    this.#deal = deal(this.#random);
    this.round = this.#startRound(0);
  }

  /** A new press: pour, or go on from a result or the total. A press that deals a jar does not pour into it. */
  press(): void {
    this.#sound.unlock();
    if (this.round.state === 'pour') {
      this.round.press();
    } else if (this.round.state === 'result' && this.#sinceResult() >= RESULT_GUARD) {
      if (this.round.index < ROUNDS - 1) {
        this.round = this.#startRound(this.round.index + 1);
      } else {
        this.#showTotal();
      }
    } else if (this.round.state === 'over') {
      const isSettled = !this.reveal || this.#sinceResult() - this.#totalAt >= RESULT_GUARD;
      if (isSettled && this.#isDaily && this.#isNewDay) {
        this.openDaily();
      } else if (isSettled) {
        this.#practice(); // the switch at the top brings the daily's total back
      }
    }
  }

  /** The player is back at the page. If a new day has begun, deals its daily, but never in the middle of a game. */
  comeBack(): void {
    const { state, index, ticking } = this.round;
    const isIdle = state === 'over' || (state === 'pour' && index === 0 && !ticking);
    if (isIdle && this.#isNewDay) {
      this.openDaily();
    }
  }

  /** Seconds since the jar's result appeared. */
  #sinceResult(): number {
    return this.reveal ? this.reveal.time - (this.reveal.doneAt ?? this.reveal.time) : 0;
  }

  /** The player let go. */
  release(): void {
    this.round.release();
  }

  /** Moves everything on and draws it. */
  frame(seconds: number): void {
    this.#lag += seconds;
    this.shake = Math.max(0, this.shake - seconds * 4);
    while (this.#lag >= STEP) {
      this.#lag -= STEP;
      this.round.advance();
    }
    if (this.reveal) {
      this.#advanceCount(this.reveal, seconds);
    }
    if (this.round.state === 'pour') {
      this.round.tick(seconds);
      this.#page.showClock(this.round.index, this.round.timeLeft);
      if (this.round.finished) {
        this.#startCount();
      }
    }
    if (
      this.round.state === 'result' &&
      this.round.index === ROUNDS - 1 &&
      this.#sinceResult() >= TOTAL_DELAY
    ) {
      this.#showTotal();
    }
    const { state, ticking } = this.round;
    this.#page.setBusy(state === 'count' || (state === 'pour' && ticking));
    this.#picture.draw(this);
  }

  /** Starts the count, if the beans are at rest. */
  #startCount(): void {
    const { round } = this;
    if (!round.ready) {
      return;
    }
    round.state = 'count';
    if (this.#isDaily) {
      // Before the count, so that a player who does not like it cannot pour again by reloading the page.
      this.#daily = addResult(this.#daily, resultOf(round));
      saveDaily(this.#daily);
    }
    this.reveal = new Reveal(round.world, this.calm);
    this.#page.startTally(round.target);
  }

  #advanceCount(reveal: Reveal, seconds: number): void {
    const { target } = this.round;
    const before = reveal.shown;
    if (reveal.advance(seconds)) {
      const { shown } = reveal;
      this.#page.showCount(shown, target);
      if (before <= target && shown > target && !reveal.calm) {
        this.shake = 1;
      }
      if (reveal.takeTick()) {
        this.#sound.count(shown, target, reveal.nearlyDone);
      }
    }
    if (reveal.doneAt === null) {
      if (!reveal.calm) {
        this.#page.swellCount(reveal.pop);
      }
      if (reveal.complete) {
        this.#finishRound(reveal);
      }
    }
  }

  #finishRound(reveal: Reveal): void {
    const { round } = this;
    const result = resultOf(round);
    const { target, poured, score } = result;
    round.state = 'result';
    this.results.push(result);
    this.#counted.push({ round, reveal });
    reveal.finish(score, findGaps(round.world, target - poured));
    this.#page.showResult(verdict(poured, target), score, round.index === ROUNDS - 1);
    this.#sound.chime(score);
  }

  #showTotal(): void {
    this.round.state = 'over';
    this.#totalAt = this.#sinceResult();
    const total = totalOf(this.results);
    const isRecord = !this.#isDaily && total > this.#tally.best;
    if (!this.#isDaily) {
      this.#tally = addTotal(this.#tally, total);
      savePractice(this.#tally);
    }
    const daily = this.#isDaily ? this.#daily : null;
    // No picture of the daily: it would show others how much of a jar the right number fills.
    const picture = daily ? null : drawCard(this.#counted, ADDRESS);
    const shareable = makeShareable(this.results, { daily: daily?.number ?? null, picture });
    const summary = { results: this.results, total, best: this.#tally.best, isRecord, daily };
    this.#page.showTotal(summary, shareable, () => {
      this.#sound.unlock();
      this.#practice();
    });
    if (this.reveal) {
      this.#sound.chime(total / ROUNDS); // not for a daily that was finished before this visit
    }
  }
}
