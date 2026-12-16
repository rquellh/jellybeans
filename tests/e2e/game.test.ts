import { test, expect } from './fixtures.ts';
import { GamePage } from './pages/GamePage.ts';
import { GAME } from './vars.ts';

test('a whole game: three jars held, counted when the time is up, and added up', async ({
  sitePage,
  isMobile,
}) => {
  test.slow(); // three clocks and three counts, in real time
  const game = new GamePage(sitePage, isMobile);

  await test.step('The first jar waits, on a page that fits every screen', async () => {
    await sitePage.goto(GAME);
    await game.waitForLoad();
    await game.expectTidy();
  });

  for (const { round, share } of [
    { round: 1, share: 0.9 },
    { round: 2, share: 0.2 },
    { round: 3, share: 0.1 },
  ]) {
    await test.step(`Jar ${round}: hold to pour, let go, and it is counted by itself`, async () => {
      await expect(game.round).toHaveText(`Round ${round} of 3`);
      const { target } = await game.report();
      await expect(game.ask).toHaveText(`Pour ${target} jellybeans`);
      await game.pour(Math.round(target * share));
      await expect(game.number, 'no count before the reveal').toBeHidden();

      const report = await game.expectCounted();

      expect(report).toMatchObject({ round, target, timeLeft: 0 });
    });

    if (round === 1) {
      await test.step('The result fits every screen too', () => game.expectTidy());
    }
    if (round < 3) {
      await test.step('A press deals the next jar without pouring into it', async () => {
        await expect(game.hint).toHaveText('Tap for the next jar');
        await expect(async () => {
          await game.tap(); // ignored at first, so that nobody skips the result by accident
          expect((await game.report()).round).toBe(round + 1);
        }).toPass({ intervals: [100] });
        expect(await game.report()).toMatchObject({ state: 'pour', inJar: 0 });
      });
    }
  }

  await test.step('The total comes by itself, and fits every screen', async () => {
    await expect(game.card).toBeVisible();
    const { state, results } = await game.report();
    const total = results.reduce((sum, result) => sum + result.score, 0);
    expect(state).toBe('over');
    expect(results).toHaveLength(3);
    expect(total, 'the first jar was poured close to its target').toBeGreaterThan(0);
    await expect(game.card).toContainText(`${total} / 300`);
    await expect(game.best).toHaveText(`Best ${total}`);
    await game.expectTidy();
  });

  await test.step('Play again starts over with an empty jar', async () => {
    await game.again.click();
    await game.waitForLoad();
    expect((await game.report()).results).toEqual([]);
    await expect(game.card).toBeHidden();
  });
});
