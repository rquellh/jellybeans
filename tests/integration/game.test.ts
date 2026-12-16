// A whole game: three jars, the total, the best total, and another game.
import { expect, it } from 'vitest';
import { scoreOf } from '../../src/rules.ts';
import { button, mountPage, playJar, result, screen, target, within } from '../support/mount.ts';
import type { Mounted } from '../support/mount.ts';

const KEY = 'how-many-jellybeans-best';

/** Plays the three jars, up to See your total. Returns what each asked for and what it was given. */
async function playGame(page: Mounted) {
  const jars = [];
  for (const { round, seconds, next } of [
    { round: 1, seconds: 2.6, next: 'Next round' },
    { round: 2, seconds: 4.5, next: 'Next round' },
    { round: 3, seconds: 7.5, next: 'See your total' },
  ]) {
    expect(screen.getByText(`Round ${round} of 3`)).toBeVisible();
    const asked = target();
    await playJar(page, seconds);
    jars.push({ target: asked, ...result() });
    await page.user.click(button(next));
  }
  return jars;
}

it('adds up three jars, saves the best total, and deals new jars', async () => {
  const page = mountPage();
  const jars = await playGame(page);

  const total = jars.reduce((sum, jar) => sum + jar.score, 0);
  expect(total).toBeGreaterThan(0);
  expect(jars.map((jar) => jar.score)).toEqual(jars.map((jar) => scoreOf(jar.poured, jar.target)));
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

  await page.user.click(button('Play again'));

  expect(screen.getByText('Round 1 of 3')).toBeVisible();
  expect(screen.getByText('Your total')).not.toBeVisible();
  const again = await playGame(page);
  expect(again.map((jar) => jar.target)).not.toEqual(jars.map((jar) => jar.target));
});

it('keeps a better total from an earlier visit', async () => {
  localStorage.setItem(KEY, '299');
  const page = mountPage();
  expect(screen.getByText('Best 299')).toBeVisible();

  await playGame(page);

  expect(screen.getByText('Best total 299')).toBeVisible();
  expect(localStorage.getItem(KEY)).toBe('299');
});
