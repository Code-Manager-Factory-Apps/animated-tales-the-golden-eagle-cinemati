const CACHE = 'animated-tales-eagle-shell-v1';
const SHELL = [
  './', './index.html', './style.css', './main.js',
  './features/ui/index.js',
  './features/cast/index.js', './features/cast/anatomy.js', './features/cast/kit.js',
  './features/world/index.js', './features/world/terrain.js', './features/world/sets.js', './features/world/weather.js',
  './features/cinema/index.js', './features/cinema/direction.js',
  './features/audio/index.js', './features/audio/score.mp3',
  './shared/constants.js', './shared/eagle.js', './shared/events.js', './shared/state.js', './shared/three.module.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(SHELL.map((path) => cache.add(path)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('animated-tales-eagle-') && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        return (await caches.match(new URL('./index.html', scope).href)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE);
        cache.put(request, response.clone());
      }
      return response;
    } catch {
      return Response.error();
    }
  })());
});
