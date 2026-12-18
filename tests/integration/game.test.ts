// A whole game: going from jar to jar, the total, the best total, and another game.
import { fireEvent } from '@testing-library/dom';
import { describe, expect, it } from 'vitest';
import { scoreOf } from '../../src/rules.ts';
import {
  advanceTo,
  button,
  buttons,
  clock,
  hold,
  letGo,
  mountPage,
  playJar,
  result,
  screen,
  tap,
  target,
  within,
} from '../support/mount.ts';
import type { Mounted } from '../support/mount.ts';

const KEY = 'how-many-jellybeans-best';
const HINT = 'Tap for the next jar';

/** Plays the three jars, up to the last result. Returns what each asked for and what it was given. */
async function playGame(page: Mounted) {
  const jars = [];
  for (const { round, seconds } of [
    { round: 1, seconds: 2.6 },
    { round: 2, seconds: 4.5 },
    { round: 3, seconds: 7.5 },
  ]) {
    page.frames.advance(0.6);
    if (round > 1) {
      await tap(page.user);
    }
    expect(screen.getByText(`Round ${round} of 3`)).toBeVisible();
    const asked = target();
    await playJar(page, seconds);
    jars.push({ target: asked, ...result() });
  }
  return jars;
}

describe('after a result', () => {
  it('a press deals the next jar, but does not pour into it, even if held', async () => {
    const page = mountPage();
    const { user, frames, sound } = page;
    await playJar(page, 1);
    expect(screen.getByText(HINT)).toBeVisible();
    frames.advance(0.6);
    const { landed } = sound;

    await hold(user);
    frames.advance(3);
    expect(screen.getByText('Round 2 of 3')).toBeVisible();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    expect(clock()).toBe('9.0');
    expect(sound.landed).toBe(landed);

    await letGo(user);
    await hold(user);
    frames.advance(1);
    expect(clock()).toBe('8.0');
    expect(sound.landed).toBeGreaterThan(landed);
  });

  it('presses in the first half second are ignored', async () => {
    const page = mountPage();
    const { user, frames } = page;
    await playJar(page, 1);

    frames.advance(0.4);
    await hold(user);
    frames.advance(2); // holding on does not count as another press
    await letGo(user);
    expect(screen.getByText('Round 1 of 3')).toBeVisible();

    await tap(user);
    expect(screen.getByText('Round 2 of 3')).toBeVisible();
  });

  it('a press held since before it does not skip it', async () => {
    const { user, frames } = mountPage();
    await hold(user);
    advanceTo(frames, HINT);
    frames.advance(2);
    await letGo(user);

    expect(screen.getByText('Round 1 of 3')).toBeVisible();
  });

  it('a space bar held since before it does not skip it, and a new press does', async () => {
    const { user, frames } = mountPage();
    await user.keyboard('[Space>]');
    advanceTo(frames, HINT);
    frames.advance(2);
    fireEvent.keyDown(document.body, { code: 'Space', repeat: true }); // as a held key sends
    await user.keyboard('[/Space]');
    expect(screen.getByText('Round 1 of 3')).toBeVisible();

    await user.keyboard('[Space]');
    expect(screen.getByText('Round 2 of 3')).toBeVisible();
  });

  it('the sound button does not go on to the next jar', async () => {
    const page = mountPage();
    await playJar(page, 1);
    page.frames.advance(1);

    await page.user.click(button('Mute sound'));

    expect(page.sound.muted).toBe(true);
    expect(screen.getByText('Round 1 of 3')).toBeVisible();
  });
});

describe('after the last jar', () => {
  it('the total appears by itself, adds up the jars, and is saved as the best', async () => {
    const page = mountPage();
    const { user, frames } = page;
    const jars = await playGame(page);
    const total = jars.reduce((sum, jar) => sum + jar.score, 0);
    expect(total).toBeGreaterThan(0);
    expect(jars.map((jar) => jar.score)).toEqual(
      jars.map((jar) => scoreOf(jar.poured, jar.target)),
    );
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();

    frames.advance(1.6);
    expect(screen.queryByText('Your total')).not.toBeInTheDocument();
    frames.advance(0.3);

    expect(screen.getByRole('heading', { name: `${total} / 300` })).toBeVisible();
    const [, ...rows] = screen.getAllByRole('row');
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual(jars.map((jar) => [String(jar.target), String(jar.poured), String(jar.score)]));
    expect(screen.getByText('That is your best total yet')).toBeVisible();
    expect(screen.getByText(`Best ${total}`)).toBeVisible();
    expect(localStorage.getItem(KEY)).toBe(String(total));

    expect(screen.getByText('Tap to play again')).toBeVisible();
    expect(buttons()).toEqual(['Mute sound', 'Share', 'Play again']);

    await user.click(button('Play again'));
    frames.advance(2);
    expect(screen.getByText('Round 1 of 3')).toBeVisible();
    expect(screen.getByText('Your total')).not.toBeVisible();
    expect(clock()).toBe('6.0');
    const again = await playGame(page);
    expect(again.map((jar) => jar.target)).not.toEqual(jars.map((jar) => jar.target));
  });

  it('a press on the total starts a new game, but not at once, and does not pour into it', async () => {
    const page = mountPage();
    const { user, frames, sound } = page;
    const jars = await playGame(page);
    frames.advance(2);
    expect(screen.getByText('Your total')).toBeVisible();

    await tap(user); // too soon: nobody skips the total by accident
    expect(screen.getByText('Your total')).toBeVisible();

    frames.advance(0.5);
    const { landed } = sound;
    await hold(user);
    frames.advance(3);
    await letGo(user);
    expect(screen.getByText('Round 1 of 3')).toBeVisible();
    expect(screen.getByText('Your total')).not.toBeVisible();
    expect(screen.getByText('Hold to pour')).toBeVisible();
    expect(clock()).toBe('6.0');
    expect(sound.landed).toBe(landed);
    expect(target()).not.toBe(jars[0]?.target);

    await playGame(page);
    frames.advance(2.5);
    await user.keyboard('[Space]');
    expect(screen.getByText('Round 1 of 3')).toBeVisible();
  });

  it('lifting the finger that showed the total does not click the button now under it', async () => {
    const page = mountPage();
    await playGame(page);
    page.frames.advance(2);

    // A touch that begins on the page belongs to it, wherever the card is by the time it ends.
    expect(fireEvent.touchEnd(document.body), 'the click that follows').toBe(false);
    expect(fireEvent.touchEnd(button('Play again')), 'the click that follows').toBe(true);
  });

  it('a press shows the total sooner, and a better one from before is kept', async () => {
    localStorage.setItem(KEY, '299');
    const page = mountPage();
    expect(screen.getByText('Best 299')).toBeVisible();
    await playGame(page);

    page.frames.advance(0.4);
    await tap(page.user);
    expect(screen.queryByText('Your total')).not.toBeInTheDocument();
    page.frames.advance(0.2);
    await tap(page.user);

    expect(screen.getByText('Your total')).toBeVisible();
    expect(screen.getByText('Best total 299')).toBeVisible();
    expect(localStorage.getItem(KEY)).toBe('299');
  });
});
