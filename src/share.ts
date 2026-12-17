/** Sharing a finished game: its text, and how the text and the picture leave the page. */
import { must } from './must.ts';
import { totalOf, verdict } from './rules.ts';
import type { Result } from './rules.ts';

/** The public address, so that a game played on a copy of the page still links to the real one. */
export const ADDRESS = 'https://jellybeans.ryanquellhorst.com/';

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

/** What to share. Make it before the press: browsers only allow sharing right after one. */
export interface Shareable {
  text: string;
  /** A PNG file. */
  picture: File;
}

export async function makeShareable(
  results: ReadonlyArray<Result>,
  card: HTMLCanvasElement,
): Promise<Shareable> {
  const blob = await new Promise<Blob | null>((resolve) => {
    card.toBlob(resolve, 'image/png');
  });
  const picture = new File([must(blob)], 'jellybeans.png', { type: 'image/png' });
  return { text: shareText(results), picture };
}

/** `shared`: the player saw the share sheet, and may have closed it. */
export type Shared = 'shared' | 'copied' | 'failed';

/** Returns whether the share sheet opened. */
async function openSheet({ text, picture }: Shareable): Promise<boolean> {
  if (!('share' in navigator) || !matchMedia('(pointer: coarse)').matches) {
    return false;
  }
  const whole = { text, files: [picture] };
  const takesFiles = 'canShare' in navigator && navigator.canShare(whole);
  try {
    await navigator.share(takesFiles ? whole : { text });
    return true;
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError';
  }
}

/** Copies both: the app it is pasted into takes the picture or the text. */
async function copy({ text, picture }: Shareable): Promise<void> {
  try {
    const words = new Blob([text], { type: 'text/plain' });
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': picture, 'text/plain': words }),
    ]);
  } catch {
    await navigator.clipboard.writeText(text); // an older browser, which cannot copy pictures
  }
}

/**
 * Opens the share sheet on phones and tablets, where it lists the player's apps. Elsewhere, or if it does not open,
 * copies the result. Call it from a tap or a key press.
 */
export async function share(shareable: Shareable): Promise<Shared> {
  if (await openSheet(shareable)) {
    return 'shared';
  }
  try {
    await copy(shareable);
    return 'copied';
  } catch {
    return 'failed';
  }
}
