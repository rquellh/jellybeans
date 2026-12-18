/** A game of three jars: deals them, runs the pour and the count, and keeps the scores. */
import { drawCard } from './card.ts';
import type { CountedJar } from './card.ts';
import type { Picture, Scene } from './draw.ts';
import type { Random } from './math.ts';
import { must } from './must.ts';
import type { Page } from './page.ts';
import { findGaps, Reveal } from './reveal.ts';
import { Round } from './round.ts';
import type { RoundEvents } from './round.ts';
import { pickTarget, scoreOf, totalOf, verdict } from './rules.ts';
import type { Result } from './rules.ts';
import { ADDRESS, makeShareable } from './share.ts';
import type { Sound } from './sound.ts';
import { loadBest, saveBest } from './storage.ts';
import { RANGES, SHAPES, STEP } from './tuning.ts';
import type { Shape } from './tuning.ts';

const ROUNDS = RANGES.length;
/** Presses are ignored for this many seconds after a result or the total appears, so that nobody skips it by accident. */
const RESULT_GUARD = 0.5;
/** The last jar's result gives way to the total after this many seconds. */
const TOTAL_DELAY = 1.8;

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

  /** The same jars with their beans, for the picture to share. */
  #counted: Array<CountedJar> = [];

  readonly #page: Page;
  readonly #picture: Picture;
  readonly #sound: Sound;
  readonly #random: Random;
  readonly #isCalm: () => boolean;
  readonly #events: RoundEvents;
  #deal: Deal;
  #best = loadBest();
  /** When the total appeared, in seconds since the last jar's result. */
  #totalAt = 0;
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
    } else if (this.round.state === 'over' && this.#sinceResult() - this.#totalAt >= RESULT_GUARD) {
      this.#playAgain();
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
    this.#picture.draw(this);
  }

  /** Starts the count, if the beans are at rest. */
  #startCount(): void {
    const { round } = this;
    if (!round.ready) {
      return;
    }
    round.state = 'count';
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
    const { target, world } = round;
    const poured = world.count;
    const score = scoreOf(poured, target);
    round.state = 'result';
    this.results.push({ target, poured, score });
    this.#counted.push({ round, reveal });
    reveal.finish(score, findGaps(world, target - poured));
    this.#page.showResult(verdict(poured, target), score, round.index === ROUNDS - 1);
    this.#sound.chime(score);
  }

  #showTotal(): void {
    this.round.state = 'over';
    this.#totalAt = this.#sinceResult();
    const total = totalOf(this.results);
    const isRecord = total > this.#best;
    if (isRecord) {
      this.#best = total;
      saveBest(total);
    }
    const shareable = makeShareable(this.results, drawCard(this.#counted, ADDRESS));
    this.#page.showTotal(this.results, { total, best: this.#best, isRecord }, shareable, () =>
      this.#playAgain(),
    );
    this.#sound.chime(total / ROUNDS);
  }
}
