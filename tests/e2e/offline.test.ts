import { test, expect } from './fixtures.ts';
import { GamePage } from './pages/GamePage.ts';
import { GAME } from './vars.ts';

test('after one visit, the game plays without a network', async ({
  sitePage,
  context,
  isMobile,
}) => {
  const game = new GamePage(sitePage, isMobile);

  await test.step('The first visit saves the game', async () => {
    await sitePage.goto(GAME);
    await game.waitForLoad();
    await sitePage.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
  });

  await test.step('Offline, the page loads from the saved copy', async () => {
    await context.setOffline(true);
    const response = await sitePage.reload();
    expect(response?.fromServiceWorker()).toBe(true);
    await game.waitForLoad();
  });

  await test.step('Its own font is there too', async () => {
    await sitePage.waitForFunction(() =>
      [...document.fonts].some(
        ({ family, status }) => family.includes('Fredoka') && status === 'loaded',
      ),
    );
  });

  await test.step('Beans pour', () => game.pour(5));

  await test.step('A link with a query is the same page', async () => {
    await sitePage.goto(`${GAME}?from=a-friend`);
    await game.waitForLoad();
  });
});

test('Chrome can install the game', async ({ sitePage, context }) => {
  await sitePage.goto(GAME);
  const chrome = await context.newCDPSession(sitePage);

  const manifest = await chrome.send('Page.getAppManifest');
  expect(manifest.url).toContain('manifest.webmanifest');
  expect(manifest.errors).toEqual([]);

  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors');
  // Every test runs in a private window, where nothing can be installed.
  const errors = installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito');
  expect(errors).toEqual([]);
});
