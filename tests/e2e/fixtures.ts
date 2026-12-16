import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

interface SiteFixtures {
  /** A page that shows but logs an error is still broken, so the page every test gets is watched. */
  sitePage: Page;
}

export const test = base.extend<SiteFixtures>({
  sitePage: async ({ page }, provide) => {
    const problems: Array<string> = [];
    page.on('console', (message) => {
      if (message.type() === 'error') {
        problems.push(`console error: ${message.text()} (${message.location().url})`);
      }
    });
    page.on('pageerror', (error) => {
      problems.push(`uncaught error: ${error.message}`);
    });

    await provide(page);

    expect(problems, 'The page logged errors').toEqual([]);
  },
});

export { expect };
