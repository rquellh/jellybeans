import { test, expect } from './fixtures.ts';
import { GamePage } from './pages/GamePage.ts';
import { GAME } from './vars.ts';

test('a whole game: three jars held, counted and added up', async ({ sitePage, isMobile }) => {
  test.slow(); // three pours and three counts, in real time
  const game = new GamePage(sitePage, isMobile);
  await sitePage.goto(GAME);
  await game.waitForLoad();

  for (const { round, share, next } of [
    { round: 1, share: 0.9, next: 'Next round' },
    { round: 2, share: 0.2, next: 'Next round' },
    { round: 3, share: 0.1, next: 'See your total' },
  ]) {
    await test.step(`Jar ${round}: hold to pour, let go, and have it counted`, async () => {
      await expect(game.round).toHaveText(`Round ${round} of 3`);
      const { target } = await game.report();
      await expect(game.ask).toHaveText(`Pour ${target} jellybeans`);
      await game.pour(Math.round(target * share));
      await expect(game.go).toBeEnabled();
      await expect(game.number, 'no count before the reveal').toBeHidden();
      await game.go.click();

      const report = await game.expectCounted();

      expect(report).toMatchObject({ round, target });
      expect(report.timeLeft, 'counted before the time was up').toBeGreaterThan(0);
      await expect(game.go).toHaveText(next);
      await game.go.click();
    });
  }

  await test.step('The card adds up the three scores', async () => {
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
