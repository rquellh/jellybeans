/** The best total, kept between visits. Storage can be missing, blocked or full: then it only lasts for this visit. */
const KEY = 'how-many-jellybeans-best';

export function loadBest(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(total: number): void {
  try {
    localStorage.setItem(KEY, String(total));
  } catch {
    // It is still shown for the rest of this visit.
  }
}
