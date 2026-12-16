// The Share button on the total: the share sheet on phones, and copying everywhere else.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { advanceTo, button, mountPage, playJar, screen, tap } from '../support/mount.ts';
import type { Mounted } from '../support/mount.ts';

async function playToTotal(): Promise<Mounted> {
  const page = mountPage();
  for (const seconds of [2.6, 4.5, 7.5]) {
    await playJar(page, seconds);
    page.frames.advance(0.6);
    await tap(page.user);
  }
  advanceTo(page.frames, 'Your total');
  return page;
}

/** Returns the spy on copying. */
async function shareFromPhone() {
  const { user } = await playToTotal();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const copy = vi.spyOn(navigator.clipboard, 'writeText');
  await user.click(button('Share'));
  return copy;
}

/** The text on the page that the shared text has to agree with. */
const total = () => screen.getByRole('heading', { name: /\/ 300$/ }).textContent;

it('copies the result on a computer, and says so', async () => {
  const { user } = await playToTotal();

  await user.click(button('Share'));

  expect(await screen.findByRole('button', { name: 'Copied' })).toBeVisible();
  const text = await navigator.clipboard.readText();
  expect(text).toContain(`How many jellybeans: ${total()}`);
  expect(text.split('\n')).toHaveLength(5);
});

it('says so if the result could not be copied', async () => {
  const { user } = await playToTotal();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'));

  await user.click(button('Share'));

  expect(await screen.findByRole('button', { name: 'Could not copy' })).toBeVisible();
});

describe('on a phone', () => {
  const sheet = vi.fn<(data: ShareData) => Promise<void>>();

  beforeEach(() => {
    sheet.mockReset();
    Object.defineProperty(navigator, 'share', { value: sheet, configurable: true });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share');
  });

  it('opens the share sheet with the result, and copies nothing', async () => {
    sheet.mockResolvedValue();
    const copy = await shareFromPhone();

    expect(sheet).toHaveBeenCalledOnce();
    expect(sheet.mock.calls[0]?.[0].text).toContain(`How many jellybeans: ${total()}`);
    expect(copy).not.toHaveBeenCalled();
    expect(button('Share')).toBeVisible();
  });

  it('leaves it there if the player closes the sheet', async () => {
    sheet.mockRejectedValue(new DOMException('Closed', 'AbortError'));
    const copy = await shareFromPhone();

    expect(copy).not.toHaveBeenCalled();
    expect(button('Share')).toBeVisible();
  });

  it('copies the result if the sheet does not open', async () => {
    sheet.mockRejectedValue(new DOMException('Not allowed', 'NotAllowedError'));
    await shareFromPhone();

    expect(await screen.findByRole('button', { name: 'Copied' })).toBeVisible();
  });
});
