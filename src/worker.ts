/**
 * The service worker: keeps a copy of the whole game, so that it plays offline. It imports nothing, so that it is built
 * into one file. `vite.config.ts` fills in the files and the version. A change to any file makes a new version, which is
 * fetched in the background and played from the next visit.
 */

declare const self: ServiceWorkerGlobalScope;
/** Every file of the built game, with the page itself as './'. */
declare const __FILES__: ReadonlyArray<string>;
declare const __VERSION__: string;

const PREFIX = 'jellybeans-';
const CACHE = `${PREFIX}${__VERSION__}`;

/** All the files or none: if one fails, the old version stays whole. */
async function save(): Promise<void> {
  const cache = await caches.open(CACHE);
  // Past the browser's own cache, which may still hold files of the old version.
  await cache.addAll(__FILES__.map((file) => new Request(file, { cache: 'reload' })));
  // Just after publishing, the host may still hand out the old page, which asks for a script that is not in this version.
  const page = await (await cache.match('./', { ignoreVary: true }))?.text();
  if (!__FILES__.every((file) => !file.endsWith('.js') || page?.includes(file))) {
    throw new Error('The page is from another version'); // the browser tries again on a later visit
  }
  await self.skipWaiting();
}

async function dropOldVersions(): Promise<void> {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

async function answer(request: Request): Promise<Response> {
  const saved = await caches.match(request, {
    cacheName: CACHE,
    ignoreSearch: true, // a link to the game may carry a query, such as ?utm_source=
    ignoreVary: true, // the files are the same whatever the request's headers are
  });
  return saved ?? fetch(request);
}

self.addEventListener('install', (event) => {
  event.waitUntil(save());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(dropOldVersions());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && new URL(request.url).origin === self.location.origin) {
    event.respondWith(answer(request));
  }
});
