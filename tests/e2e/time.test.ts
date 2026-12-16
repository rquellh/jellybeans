import { test, expect } from './fixtures.ts';
import { GamePage } from './pages/GamePage.ts';
import { BEST_KEY, GAME } from './vars.ts';

test('the time runs out and the jar is counted, on a tidy page throughout', async ({
  sitePage,
  isMobile,
}) => {
  const game = new GamePage(sitePage, isMobile);

  await test.step('Come back with a best total: the page fits', async () => {
    await sitePage.addInitScript((key) => localStorage.setItem(key, '299'), BEST_KEY);
    await sitePage.goto(GAME);
    await game.waitForLoad();
    await expect(game.best).toHaveText('Best 299');
    await game.expectTidy();
  });

  await test.step('Pour a few beans, and let the time run out', async () => {
    await game.pour(5);
    await expect(game.message).toHaveText(/^(Time is up|Counting)$/);
    expect((await game.report()).timeLeft).toBe(0);
  });

  await test.step('The count starts by itself, and the page still fits', async () => {
    const report = await game.expectCounted();
    expect(report.full).toBe(false);
    await game.expectTidy();
  });
});
