/** Lets the game play offline after the first visit, by starting the service worker in `worker.ts`. */
export function playOffline(): void {
  // After the page has loaded, so that saving the files does not slow down the first visit.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // The game still plays online.
    });
  });
}
