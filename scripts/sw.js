// The site's service worker, which keeps it working offline. scripts/build-sw.mjs adds `FILES` above this: every
// file in the site and a hash of what's in it. Copies are saved under that hash, so a new version of the site only
// downloads what changed, and never mixes up two versions of a file.
/* global FILES */

const ROOT = new URL('./', self.location.href).href;
const CACHE = 'blunder-buddy';
/** How long to wait for a page on a bad connection before showing the saved one. */
const PATIENCE = 4000;

const keyOf = (file) => `${ROOT}${file}?v=${FILES[file]}`;
/** The photo reader is 20 MB, so it's only saved once someone uses it. */
const isOptional = (file) => file.startsWith('photo-reader/');

async function install() {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.keys(FILES).filter((file) => !isOptional(file)).map(async (file) => {
    if (await cache.match(keyOf(file))) return;
    const response = await fetch(ROOT + file, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${response.status} ${file}`);
    await cache.put(keyOf(file), response);
  }));
  await self.skipWaiting();
}

/** Deletes what this version doesn't use. */
async function activate() {
  const cache = await caches.open(CACHE);
  const used = new Set(Object.keys(FILES).map(keyOf));
  await Promise.all((await cache.keys()).filter(({ url }) => !used.has(url)).map((request) => cache.delete(request)));
  await self.clients.claim();
}

const saved = async (file) => (await caches.open(CACHE)).match(keyOf(file));

/** Pages come from the site when it can be reached, so that a new version shows up straight away. */
async function page(request, path) {
  const file = [path || 'index.html', `${path}.html`].find((name) => Object.hasOwn(FILES, name)) ?? '+not-found.html';
  const online = fetch(request);
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE));
  const response = await Promise.race([online, late]).catch(() => undefined);
  return response ?? (await saved(file)) ?? online;
}

/** Everything else is the same as the saved copy, if there is one. */
async function asset(event, file) {
  const copy = await saved(file);
  if (copy) return copy;
  const response = await fetch(event.request);
  if (response.status === 200) {
    const another = response.clone();
    // There may be no room, and then it's downloaded again next time.
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(keyOf(file), another)).catch(() => {}));
  }
  return response;
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(ROOT)) return;
  const path = decodeURIComponent(request.url.slice(ROOT.length).replace(/[?#].*$/, ''));
  if (request.mode === 'navigate') event.respondWith(page(request, path));
  else if (Object.hasOwn(FILES, path)) event.respondWith(asset(event, path));
});
