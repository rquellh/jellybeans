/** A game of three jars: deals them, runs the pour and the count, and keeps the scores. */
import type { Picture, Scene } from './draw.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import type { Page } from './page.ts';
import { findGaps, Reveal } from './reveal.ts';
import { Round } from './round.ts';
import type { RoundEvents } from './round.ts';
import { pickTarget, scoreOf, totalOf, verdict } from './rules.ts';
import type { Result } from './rules.ts';
import type { Sound } from './sound.ts';
import { loadBest, saveBest } from './storage.ts';
import { RANGES, SHAPES, STEP } from './tuning.ts';
import type { Shape } from './tuning.ts';

const ROUNDS = RANGES.length;

/** The jars of one game, in the order they are played. */
interface Deal {
  shapes: Array<Shape>;
  targets: Array<number>;
}

function deal(random: Random): Deal {
  return {
    // Another way to shuffle would draw other numbers, so a seeded game would change.
    shapes: [...SHAPES].toSorted(() => random() - 0.5),
    targets: RANGES.map((range) => pickTarget(range, random)),
  };
}

export interface GameParts {
  page: Page;
  picture: Picture;
  sound: Sound;
  random: Random;
  /** Whether the player asks for reduced motion now. */
  isCalm: () => boolean;
}

export class Game implements Scene {
  round: Round;
  reveal: Reveal | null = null;
  shake = 0;
  /** The jars counted so far in this game. */
  results: Array<Result> = [];

  readonly #page: Page;
  readonly #picture: Picture;
  readonly #sound: Sound;
  readonly #random: Random;
  readonly #isCalm: () => boolean;
  readonly #events: RoundEvents;
  #deal: Deal;
  #best = loadBest();
  /** Seconds of play that the physics has not caught up with. */
  #lag = 0;

  constructor({ page, picture, sound, random, isCalm }: GameParts) {
    this.#page = page;
    this.#picture = picture;
    this.#sound = sound;
    this.#random = random;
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
    this.#deal = deal(random);
    this.round = this.#startRound(0);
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
        random: this.#random,
        events: this.#events,
      },
    );
    this.reveal = null;
    this.#page.showRound(index, round.target, this.#best);
    this.#page.showClock(index, round.timeLeft);
    this.#picture.layout(); // the new beans need new sprites
    return round;
  }

  #playAgain(): void {
    this.#sound.unlock();
    this.results = [];
    this.#deal = deal(this.#random);
    this.round = this.#startRound(0);
    this.#page.focusStage();
  }

  /** The player pressed: start to pour. */
  press(): void {
    this.#sound.unlock();
    const isFirst = !this.round.ticking;
    if (!this.round.press()) {
      return;
    }
    if (isFirst) {
      this.#page.say('Hold to pour', 'Tap for just a few');
    }
    this.#page.go.disabled = true;
  }

  /** The player let go. */
  release(): void {
    this.round.release();
  }

  /** The button under the jar: Count them, Next round, or See your total. */
  next(): void {
    this.#sound.unlock();
    if (this.round.state === 'pour') {
      this.#startCount();
    } else if (this.round.state === 'result') {
      if (this.round.index < ROUNDS - 1) {
        this.round = this.#startRound(this.round.index + 1);
      } else {
        this.#showTotal();
      }
    }
    this.#page.focusStage();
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
      this.#page.go.disabled = !this.round.ready;
      if (this.round.finished) {
        this.#startCount();
      }
    }
    this.#picture.draw(this);
  }

  /** Starts the count, if the beans are at rest. */
  #startCount(): void {
    const { round } = this;
    if (!round.ready) {
      return;
    }
    round.state = 'count';
    this.#sound.unlock();
    this.reveal = new Reveal(round.world, this.calm);
    this.#page.startTally(round.target);
    this.#page.focusStage();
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
    const { target, world } = round;
    const poured = world.count;
    const result = { target, poured, score: scoreOf(poured, target) };
    round.state = 'result';
    this.results.push(result);
    reveal.finish(result.score, findGaps(world, target - poured));
    this.#page.showResult(verdict(poured, target), result, round.index === ROUNDS - 1);
    this.#sound.chime(result.score);
  }

  #showTotal(): void {
    this.round.state = 'over';
    const total = totalOf(this.results);
    const isRecord = total > this.#best;
    if (isRecord) {
      this.#best = total;
      saveBest(total);
    }
    this.#page.showTotal(this.results, { total, best: this.#best, isRecord }, () =>
      this.#playAgain(),
    );
    this.#sound.chime(total / ROUNDS);
  }
}
