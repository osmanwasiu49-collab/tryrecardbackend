/* Recard service worker: makes the app work offline after the first visit.
   Bump CACHE when you add or change files other than index.html. */
const CACHE = 'recard-app-v8';
const ROOT = new URL('app.html', self.location).href;
const CORE = ['app.html', 'manifest.json', 'config.js', 'auth.js', 'sync.js', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-48.png'];
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap';

/* A redirected response cannot be used for a page navigation, so rebuild it. */
const clean = r => r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    /* 1. the app itself: must succeed */
    await Promise.all(CORE.map(async u => {
      const url = new URL(u, self.location).href;
      const r = await fetch(new Request(url, { cache: 'reload' }));
      if (!r.ok) throw new Error('Could not cache ' + u);
      await c.put(url, clean(r));
    }));
    /* 2. fonts: best effort, so the typography also works offline */
    try {
      const css = await fetch(FONT_CSS);
      const text = await css.clone().text();
      await c.put(FONT_CSS, css);
      const urls = [...new Set([...text.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))];
      await Promise.all(urls.map(u => fetch(u).then(r => r.ok && c.put(u, r)).catch(() => {})));
    } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const notify = () => self.clients.matchAll({ type: 'window' }).then(cs => cs.forEach(c => c.postMessage('updated')));

/* Pages: open instantly from the saved copy, and quietly check for a newer one. */
async function shell(e) {
  const c = await caches.open(CACHE);
  const hit = await c.match(ROOT);
  const old = hit && hit.clone();   /* the copy we hand to the page is consumed, so compare with a clone */
  const net = fetch(new Request(ROOT, { cache: 'no-cache' })).then(async r => {
    if (!r.ok) throw new Error('bad');
    const fresh = clean(r);
    if (old) { const [a, b] = await Promise.all([old.text(), fresh.clone().text()]); if (a !== b) notify(); }
    await c.put(ROOT, fresh.clone());
    return fresh;
  });
  e.waitUntil(net.catch(() => {}));
  if (hit) return hit;
  try { return await net; } catch (_) { return new Response('Recard is offline and has not been saved yet. Open it once with internet.', { status: 503, headers: { 'Content-Type': 'text/plain' } }); }
}

/* Everything else (icons, fonts): saved copy first, refreshed in the background. */
async function swr(e) {
  const c = await caches.open(CACHE);
  const hit = await c.match(e.request);
  const net = fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(e.request, r.clone()); return r; }).catch(() => null);
  e.waitUntil(net);
  return hit || (await net) || new Response('', { status: 504 });
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (r.mode === 'navigate') { if (u.pathname === new URL(ROOT).pathname) e.respondWith(shell(e)); return; }
  if (u.origin === self.location.origin || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(swr(e));
});
