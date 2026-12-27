// 未刊稿 PWA 缓存策略 v4：页面网络优先；guard.glb 网络优先(防旧绿色丧尸模型缓存)；图标缓存优先
const CACHE = 'night-patrol-v4';
const ASSETS = ['./manifest.json', './icon-192.png', './icon-512.png', './guard.glb?v=234'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(ASSETS.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const isGuard = url.pathname.endsWith('/guard.glb');
  if (isPage || isGuard) {
    // 网络优先: 新版页面/新保安模型立即生效, 离线才用缓存
    e.respondWith(fetch(e.request).then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => {
    if (hit) return hit;
    return fetch(e.request).then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    });
  }));
});
