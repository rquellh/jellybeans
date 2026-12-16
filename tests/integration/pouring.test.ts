// Pouring into a jar against the clock, and what ends the pour.
import { fireEvent } from '@testing-library/dom';
import { describe, expect, it } from 'vitest';
import { find } from '../../src/must.ts';
import {
  advanceTo,
  button,
  clock,
  hold,
  letGo,
  mountPage,
  result,
  screen,
  target,
} from '../support/mount.ts';

/** The whole page, hidden parts and attributes included, without the clock. */
function withoutClock(): string {
  const page = document.createElement('div');
  page.innerHTML = document.body.innerHTML;
  page.querySelector('#clock')?.remove();
  return page.innerHTML;
}

describe('the clock', () => {
  it('waits for the first pour, then runs on after letting go', async () => {
    const { user, frames } = mountPage();

    frames.advance(5);
    expect(clock()).toBe('8.0');
    expect(screen.getByText('The clock starts with your first bean')).toBeVisible();

    await hold(user);
    frames.advance(1);
    expect(clock()).toBe('7.0');
    await letGo(user);
    frames.advance(2);
    expect(clock()).toBe('5.0');
  });

  it('cuts off the pour when it runs out, and the count starts by itself', async () => {
    const { user, frames, sound } = mountPage();
    await hold(user);
    await letGo(user);
    frames.advance(7);
    expect(sound.lastSecondsHeard).toBe(2);

    await hold(user); // and never let go
    frames.advance(1.1);
    expect(screen.getByText('Time is up')).toBeVisible();
    expect(sound.timesUp).toBe(1);

    frames.advance(8);
    const { poured } = result();
    expect(poured).toBeGreaterThan(3);
    expect(poured).toBeLessThan(target());
    expect(button('Next round')).toBeEnabled();
  });
});

it('counts by itself when the jar is full, with time left', async () => {
  const { user, frames, sound } = mountPage();
  await hold(user);
  advanceTo(frames, 'The jar is full');
  expect(Number(clock())).toBeGreaterThan(0);

  frames.advance(8);

  const { poured } = result();
  expect(screen.getByText(`${poured - target()} too many`)).toBeVisible();
  expect(sound.timesUp).toBe(0);
});

it('counts early with Count them, once the beans have come to rest', async () => {
  const { user, frames, sound } = mountPage();
  expect(button('Count them')).toBeDisabled();
  await hold(user);
  frames.advance(1.5);
  expect(button('Count them')).toBeDisabled();
  await letGo(user);
  frames.advance(3);

  await user.click(button('Count them'));
  expect(screen.getByText('Counting')).toBeVisible();
  frames.advance(5);

  const { poured } = result();
  expect(sound.counted.at(-1)).toBe(poured);
  expect(find('num')).toHaveTextContent(String(poured));
  expect(screen.getByText(`${target() - poured} missing`)).toBeVisible();
});

it('never shows how many beans are in the jar before the count', async () => {
  const { user, frames, sound } = mountPage();
  await hold(user);
  frames.advance(0.1);
  const before = withoutClock();

  frames.advance(3);

  expect(sound.landed).toBeGreaterThan(20);
  expect(withoutClock()).toBe(before);
  expect(find('tally')).not.toBeVisible();
});

describe('the space bar', () => {
  it('pours while it is held', async () => {
    const { user, frames, sound } = mountPage();

    await user.keyboard('[Space>]');
    frames.advance(2);
    expect(button('Count them')).toBeDisabled();
    await user.keyboard('[/Space]');
    frames.advance(3);

    expect(sound.landed).toBeGreaterThan(5);
    expect(button('Count them')).toBeEnabled();
  });

  it('presses a button that has the focus instead', async () => {
    const { user, frames, sound } = mountPage();
    button('Mute sound').focus();

    await user.keyboard('[Space]');
    frames.advance(2);

    expect(button('Unmute sound')).toBeVisible();
    expect(sound.muted).toBe(true);
    expect(clock()).toBe('8.0');
  });
});

it('stops pouring when the window loses the focus', async () => {
  const { user, frames, sound } = mountPage();
  await hold(user);
  frames.advance(1);

  fireEvent.blur(window);
  frames.advance(3); // the button comes on only when nothing is being poured
  expect(button('Count them')).toBeEnabled();
  const { landed } = sound;
  frames.advance(2);

  expect(sound.landed).toBe(landed);
});
