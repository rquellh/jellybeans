/** Sharing a finished game: its text, and how it leaves the page. */
import { totalOf, verdict } from './rules.ts';
import type { Result } from './rules.ts';

/** The public address, so that a game played on a copy of the page still links to the real one. */
export const ADDRESS = 'https://rquellh.github.io/jellybeans/';

/** One bean color for each jar, in the order they are played. */
const BEANS = ['🔴', '🟢', '🟣'];
const MISSED = '⚪';
const BEANS_IN_ROW = 5;

/** The total, a row of beans for each jar (one for every 20 points) and the address. */
export function shareText(results: ReadonlyArray<Result>): string {
  const rows = results.map(({ target, poured, score }, i) => {
    const won = Math.round((score / 100) * BEANS_IN_ROW);
    const beans = (BEANS[i] ?? MISSED).repeat(won) + MISSED.repeat(BEANS_IN_ROW - won);
    return `${beans} ${verdict(poured, target)}`;
  });
  return [`How many jellybeans: ${totalOf(results)} / 300`, ...rows, ADDRESS].join('\n');
}

/** `shared`: the player saw the share sheet, and may have closed it. */
export type Shared = 'shared' | 'copied' | 'failed';

/**
 * Opens the share sheet on phones and tablets, where it lists the player's apps. Elsewhere, or if it does not open,
 * copies the text. Call it from a tap or a key press.
 */
export async function share(text: string): Promise<Shared> {
  if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'shared';
      }
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
