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

/** A row of beans for jar 0, 1 or 2: one for every 20 points. */
function beanRow(score: number, index: number): string {
  const won = Math.round((score / 100) * BEANS_IN_ROW);
  return (BEANS[index] ?? MISSED).repeat(won) + MISSED.repeat(BEANS_IN_ROW - won);
}

/** The total, a row of beans for each jar and the address. `daily`: its number, or null for practice. */
export function shareText(results: ReadonlyArray<Result>, daily: number | null): string {
  const rows = results.map(
    ({ target, poured, score }, i) => `${beanRow(score, i)} ${verdict(poured, target)}`,
  );
  const name = daily === null ? 'Jellybeans' : `Jellybeans #${daily}`;
  return [`${name}: ${totalOf(results)} / 300`, ...rows, ADDRESS].join('\n');
}

/** What to share. Make it before the press: browsers only allow sharing right after one. */
export interface Shareable {
  text: string;
  /** A PNG file, or null to share only the text. */
  picture: File | null;
}

export async function makeShareable(
  results: ReadonlyArray<Result>,
  { daily, picture: card }: { daily: number | null; picture: HTMLCanvasElement | null },
): Promise<Shareable> {
  const text = shareText(results, daily);
  if (!card) {
    return { text, picture: null };
  }
  const blob = await new Promise<Blob | null>((resolve) => {
    card.toBlob(resolve, 'image/png');
  });
  const picture = new File([must(blob)], 'jellybeans.png', { type: 'image/png' });
  return { text, picture };
}

/** `shared`: the player saw the share sheet, and may have closed it. */
export type Shared = 'shared' | 'copied' | 'failed';

/** Returns whether the share sheet opened. */
async function openSheet({ text, picture }: Shareable): Promise<boolean> {
  if (!('share' in navigator) || !matchMedia('(pointer: coarse)').matches) {
    return false;
  }
  const whole = picture ? { text, files: [picture] } : { text };
  const takesFiles = 'canShare' in navigator && navigator.canShare(whole);
  try {
    await navigator.share(takesFiles ? whole : { text });
    return true;
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError';
  }
}

/** Copies both, if there is a picture: the app it is pasted into takes the picture or the text. */
async function copy({ text, picture }: Shareable): Promise<void> {
  if (!picture) {
    await navigator.clipboard.writeText(text);
    return;
  }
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
