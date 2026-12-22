// The daily: the same jars for everyone, once a day, with practice after it.
import { expect, it, vi } from 'vitest';
import {
  advanceTo,
  button,
  buttons,
  hold,
  jarNumber,
  leavePage,
  letGo,
  openPage,
  playJar,
  result,
  screen,
  tap,
  target,
  TODAY,
  within,
} from '../support/mount.ts';
import type { Mounted } from '../support/mount.ts';

/** Plays the jars that are left, up to the total. Returns what they asked for and what was poured. */
async function playOn(page: Mounted) {
  const jars = [];
  for (let jar = jarNumber(); jar <= 3; jar++) {
    const asked = target();
    await playJar(page, 2);
    jars.push({ target: asked, poured: result().poured });
    page.frames.advance(0.6);
    await tap(page.user);
  }
  expect(screen.getByText(/^Your total( |$)/)).toBeVisible();
  return jars;
}

/** Leave the page and open it again, as reloading does. */
function reload(options: Parameters<typeof openPage>[0] = {}): Mounted {
  leavePage();
  return openPage(options);
}

const top = () => within(screen.getByRole('group', { name: 'Game' }));
/** The game that the switch at the top shows. */
const mode = () => top().getByRole('button', { pressed: true }).textContent;
const flip = (name: 'Daily' | 'Practice') => top().getByRole('button', { name, pressed: false });

const card = () => within(screen.getByRole('dialog'));
const statistics = () => screen.getByRole('dialog', { name: 'Statistics' }).textContent;

it('deals everyone the same jars, which pour the same, and others the next day', async () => {
  const mine = await playOn(openPage({ seed: 1 }));
  localStorage.clear();
  const yours = await playOn(reload({ seed: 2 }));
  localStorage.clear();
  const tomorrows = await playOn(reload({ seed: 1, day: TODAY + 1 }));

  expect(yours).toEqual(mine);
  expect(tomorrows).not.toEqual(mine);
});

it('deals the same jar whatever was poured into the one before', async () => {
  const jars = await playOn(openPage());
  localStorage.clear();

  const page = reload();
  await playJar(page, 0.05);
  page.frames.advance(0.6);
  await tap(page.user);
  await playJar(page, 2);

  expect(result().poured).toBe(jars[1]?.poured);
});

it('goes on where the player left, and a jar that is being counted cannot be poured again', async () => {
  const { user, frames } = openPage();
  expect(mode()).toBe('Daily');
  await hold(user);
  frames.advance(1);
  await letGo(user);
  advanceTo(frames, /^Target \d+$/);

  const page = reload();
  expect(jarNumber()).toBe(2);
  await playOn(page);

  expect(screen.getAllByRole('row')).toHaveLength(4); // with the headings
});

it('keeps the total for the day', async () => {
  await playOn(openPage());
  const card = screen.getByText(/^Your total( |$)/).parentElement?.textContent;
  expect(card).not.toContain('midnight');
  expect(buttons()).toEqual(['Daily', 'Practice', 'Statistics', 'Mute sound', 'Share', 'Practice']);

  const { sound } = reload();

  expect(screen.getByText(/^Your total( |$)/).parentElement?.textContent).toBe(card);
  expect(sound.chimes).toEqual([]);
});

it('a press anywhere on the total starts practice, but not at once, and the total can be found again', async () => {
  const page = openPage();
  await playOn(page);
  expect(screen.getByText('Tap to practice')).toBeVisible();
  const total = screen.getByText(/^Your total for daily/).parentElement?.textContent;

  await tap(page.user);
  expect(mode()).toBe('Daily');
  page.frames.advance(0.6);
  await tap(page.user);

  expect(mode()).toBe('Practice');
  expect(jarNumber()).toBe(1);
  page.frames.advance(1);
  expect(window.jellybeansReport()).toMatchObject({ state: 'pour', inJar: 0 });
  await page.user.click(flip('Daily'));
  expect(screen.getByText(/^Your total for daily/).parentElement?.textContent).toBe(total);
  await page.user.keyboard('[Space]');
  expect(mode()).toBe('Practice');
});

it('gives way to practice, as often as the player likes', async () => {
  const page = openPage();
  await playOn(page);

  for (const next of [flip('Practice'), 'Play again']) {
    await page.user.click(typeof next === 'string' ? button(next) : next);
    expect(mode()).toBe('Practice');
    expect(jarNumber()).toBe(1);
    await playOn(page);
  }

  reload();
  expect(mode()).toBe('Daily');
  expect(flip('Practice')).toBeVisible();
});

it('shares its number and no picture, as that would show others how full the jar gets', async () => {
  const page = openPage();
  await playOn(page);
  const write = vi.spyOn(navigator.clipboard, 'write');

  await page.user.click(button('Share'));

  expect(await screen.findByRole('button', { name: 'Copied' })).toBeVisible();
  expect(write).not.toHaveBeenCalled();
  expect(await navigator.clipboard.readText()).toMatch(
    new RegExp(`^Jellybeans #${TODAY}: \\d+ / 300\n`),
  );
});

it('a new day deals its daily, and counts the days in a row', async () => {
  const page = openPage();
  await playOn(page);
  expect(screen.queryByText(/in a row/)).not.toBeInTheDocument();

  page.sleep(1);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(mode()).toBe('Daily');
  await playOn(page);
  expect(screen.getByText('2 days in a row')).toBeVisible();

  page.sleep(1);
  page.frames.advance(0.6);
  await tap(page.user);
  expect(mode()).toBe('Daily');
});

it('midnight does not take away a jar that has been started', async () => {
  const page = openPage();
  await tap(page.user);

  page.sleep(1);
  document.dispatchEvent(new Event('visibilitychange'));

  expect(mode()).toBe('Daily');
});

it('goes back from practice to the total of the day', async () => {
  const page = openPage();
  await playOn(page);
  const card = screen.getByText(/^Your total( |$)/).parentElement?.textContent;
  await page.user.click(flip('Practice'));
  await playJar(page, 1);

  await page.user.click(flip('Daily'));

  expect(mode()).toBe('Daily');
  expect(screen.getByText(/^Your total( |$)/).parentElement?.textContent).toBe(card);
});

it('counts the daily and practice apart, and opens at the game being played', async () => {
  const page = openPage();
  await playOn(page);
  await page.user.click(button('Statistics'));
  const dailies = statistics();
  expect(dailies).toMatch(/1\s*day played/);
  await page.user.click(card().getByRole('button', { name: 'Practice' }));
  expect(statistics()).toMatch(/0\s*games played/);
  await page.user.click(button('Close'));

  await page.user.click(flip('Practice'));
  await playOn(page);
  await page.user.click(button('Statistics'));
  expect(statistics()).toMatch(/1\s*game played/);
  await page.user.click(card().getByRole('button', { name: 'Daily' }));

  expect(statistics()).toBe(dailies);
  expect(card().getByRole('button', { name: 'Daily' })).toHaveFocus();
});

it('lets the player practice first, and the daily waits where it was', async () => {
  const page = openPage();
  const first = target();
  await page.user.click(flip('Practice'));
  expect(mode()).toBe('Practice');
  await playOn(page);

  await page.user.click(flip('Daily'));
  expect(target()).toBe(first);
  await playJar(page, 1);
  await page.user.click(flip('Practice'));
  expect(jarNumber()).toBe(1);
  await page.user.click(flip('Daily'));

  expect(jarNumber()).toBe(2);
  await playOn(page);
  expect(screen.getByText(`Your total for daily #${TODAY}`)).toBeVisible();
});

it('a press on the side of the switch that is on does nothing', async () => {
  const page = openPage();
  await playJar(page, 1);

  await page.user.click(top().getByRole('button', { pressed: true }));

  expect(jarNumber()).toBe(1);
  expect(screen.getByText(/^Score \d+$/)).toBeVisible();
});

it('a press beside the statistics closes them, and plays nothing', async () => {
  const { user, frames, sound } = openPage();
  await user.click(button('Statistics'));
  const dialog = screen.getByRole('dialog');

  await user.click(screen.getByText('Your totals'));
  await user.keyboard('[Space]');
  expect(dialog).toBeVisible();
  await user.click(dialog);
  frames.advance(1);

  expect(dialog).not.toBeVisible();
  expect(sound.landed).toBe(0);
});

it('the ways out of a jar are gone while beans are poured and counted', async () => {
  const page = openPage();
  await hold(page.user);
  page.frames.advance(1);
  await letGo(page.user);
  expect(buttons()).toEqual(['Daily', 'Practice', 'Mute sound']);
  expect(flip('Practice')).toBeDisabled();
  advanceTo(page.frames, /^Target \d+$/);
  expect(buttons()).toEqual(['Daily', 'Practice', 'Mute sound']);
  expect(flip('Practice')).toBeDisabled();

  advanceTo(page.frames, /^Score \d+$/);
  page.frames.advance(0.1);
  expect(buttons()).toEqual(['Daily', 'Practice', 'Statistics', 'Mute sound']);
  expect(flip('Practice')).toBeEnabled();
});
