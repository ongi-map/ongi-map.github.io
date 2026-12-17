/* 오프라인에서도 마지막으로 받은 쉼터 목록을 볼 수 있게 한다 */
const CACHE = 'hanpa-v3';
const SHELL = ['./', 'index.html', 'styles.css', 'i18n.js', 'app.js', 'manifest.webmanifest',
  'data/shelters.json', 'data/verify.json', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('tile.openstreetmap.org')) return;
  const sameOrigin = url.origin === location.origin;
  // 쉼터 자료와 페이지는 새 내용을 먼저 받고, 안 되면 저장본을 쓴다
  if (sameOrigin) {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
    return;
  }
  // 지도 라이브러리 등 외부 파일은 저장본을 먼저 쓴다
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => {
    const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r;
  })));
});
