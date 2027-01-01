// 未刊稿 PWA 缓存策略 v13 (v2.8.3 开发人员通道版)
// 页面 network-first 带 2.5 秒超时回退缓存: 网好直接拿新版(桌面图标打开也更新),
// 网慢先用缓存秒开菜单、新版后台下好存缓存, 配合页面内 version.json 检查自动刷新。
// version.json 永不缓存(更新检查的命根子)。guard.glb 保持 SWR(1.19MB 不重复下)。
const CACHE = 'night-patrol-v13';
const ASSETS = ['./manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(ASSETS.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) {
    e.respondWith(fetch(e.request, { cache: 'no-store' })); // 永不缓存
    return;
  }
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const isGuard = url.pathname.endsWith('/guard.glb');
  if (isPage || isGuard) {
    e.respondWith(caches.open(CACHE).then(cache =>
      cache.match(e.request, { ignoreSearch: true }).then(hit => {
        const update = fetch(e.request).then(r => {
          if (r && r.ok) cache.put(e.request, r.clone());
          return r;
        }).catch(() => null);
        e.waitUntil(update);
        if (!hit) return update.then(r => r || new Response('离线且无缓存', { status: 503 }));
        if (isGuard) return hit; // 模型 SWR 秒开
        // 页面: 网络优先, 最多等 2.5 秒, 超时/失败回退缓存(慢网不干等)
        return Promise.race([update, new Promise(res => setTimeout(() => res(null), 2500))]).then(r => r || hit);
      })
    ));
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
