// Pouring into a jar against the clock, and what ends the pour.
import { fireEvent } from '@testing-library/dom';
import { describe, expect, it } from 'vitest';
import { find } from '../../src/must.ts';
import {
  advanceTo,
  button,
  buttons,
  clock,
  hold,
  letGo,
  mountPage,
  result,
  screen,
  tap,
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
    expect(clock()).toBe('6.0');
    expect(screen.getByText('Hold to pour')).toBeVisible();

    await hold(user);
    frames.advance(1);
    expect(clock()).toBe('5.0');
    await letGo(user);
    frames.advance(2);
    expect(clock()).toBe('3.0');
  });

  it('cuts off the pour when it runs out, and the count starts by itself', async () => {
    const { user, frames, sound } = mountPage();
    await tap(user);
    frames.advance(5);
    expect(sound.lastSecondsHeard).toBe(2);

    await hold(user); // and never let go
    frames.advance(1.1);
    expect(screen.getByText('Time is up')).toBeVisible();
    expect(sound.timesUp).toBe(1);

    advanceTo(frames, /^Score \d+$/);
    const { poured } = result();
    expect(poured).toBeGreaterThan(3);
    expect(sound.counted.at(-1)).toBe(poured);
    expect(screen.getByText(`${target() - poured} missing`)).toBeVisible();
    expect(screen.getByText(`Target ${target()}`)).toBeVisible();
  });
});

it('only counts when the time is up: there is no button to do it sooner', async () => {
  const { user, frames, sound } = mountPage();
  expect(buttons()).toEqual(['Daily', 'Practice', 'Statistics', 'Mute sound']);
  await hold(user);
  frames.advance(1);
  await letGo(user);

  frames.advance(4.8); // long after the beans have come to rest

  expect(buttons()).toEqual(['Daily', 'Practice', 'Mute sound']);
  expect(find('clock')).toBeVisible();
  expect(sound.counted).toEqual([]);
  frames.advance(1.5);
  expect(sound.counted).not.toEqual([]);
  expect(find('num')).toBeVisible();
  expect(buttons()).toEqual(['Daily', 'Practice', 'Mute sound']);
});

it('counts by itself when the jar is full, with time left', async () => {
  const { user, frames, sound } = mountPage({ seed: 6 }); // a small jar, poured quickly
  await hold(user);
  advanceTo(frames, 'The jar is full');
  expect(Number(clock())).toBeGreaterThan(0);

  advanceTo(frames, /^Score \d+$/);

  expect(screen.getByText(`${result().poured - target()} too many`)).toBeVisible();
  expect(sound.timesUp).toBe(0);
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

describe('a press', () => {
  it.each(['ask', 'round', 'msg'])('pours on the words too, such as #%s', async (id) => {
    const { user, frames, sound } = mountPage();

    await user.pointer({ keys: '[MouseLeft>]', target: find(id) });
    frames.advance(2);

    expect(sound.landed).toBeGreaterThan(5);
  });

  it('on the sound button only turns the sound off and on', async () => {
    const { user, frames, sound } = mountPage();

    await user.click(button('Mute sound'));
    expect(sound.muted).toBe(true);
    await user.click(button('Unmute sound'));
    expect(sound.muted).toBe(false);
    frames.advance(2);

    expect(button('Mute sound')).toBeVisible();
    expect(sound.landed).toBe(0);
    expect(clock()).toBe('6.0');
  });
});

describe('the space bar', () => {
  it('pours while it is held, also after a click on the sound button', async () => {
    const { user, frames, sound } = mountPage();
    await user.click(button('Mute sound'));

    await user.keyboard('[Space>]');
    frames.advance(2);
    await user.keyboard('[/Space]');
    frames.advance(1.5);

    const { landed } = sound;
    expect(landed).toBeGreaterThan(5);
    expect(sound.muted).toBe(true);
    frames.advance(1);
    expect(sound.landed).toBe(landed);
  });

  it('presses a button that has the focus instead', async () => {
    const { user, frames, sound } = mountPage();
    button('Mute sound').focus();

    await user.keyboard('[Space]');
    frames.advance(2);

    expect(sound.muted).toBe(true);
    expect(button('Unmute sound')).toHaveFocus();
    expect(clock()).toBe('6.0');
  });
});

it('stops pouring when the window loses the focus', async () => {
  const { user, frames, sound } = mountPage();
  await hold(user);
  frames.advance(1);

  fireEvent.blur(window);
  frames.advance(1.5);
  const { landed } = sound;
  frames.advance(2);

  expect(landed).toBeGreaterThan(0);
  expect(sound.landed).toBe(landed);
});
