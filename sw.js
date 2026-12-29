// 未刊稿 PWA 缓存策略 v5 (v2.6.1): stale-while-revalidate
// 页面与 guard.glb 先用缓存秒开, 后台下载新版存入缓存, 下次打开生效。
// 旧 v4 是 network-first, 每次进游戏都重新下载 1.3MB 页面+1.19MB 模型, 缓存没起作用,
// 是"每次等二三十秒"的主因之一。手动刷新/带 ?v= 新链接时后台更新照常进行;
// 若用户连刷两次仍是旧版, 说明新版还没下完, 再开一次即新版。
const CACHE = 'night-patrol-v5';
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
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  const isGuard = url.pathname.endsWith('/guard.glb');
  if (isPage || isGuard) {
    // SWR: 缓存命中立即返回(秒开), 同时后台更新; 无缓存才等网络。
    // 例外: 页面带 ?v= 参数(开发者发的新版链接/手动刷新求新版)时网络优先,
    // 但最多等2.5秒, 超时先用缓存打开, 新版后台下好下次生效, 不让用户干等。
    const wantFresh = isPage && url.searchParams.has('v');
    e.respondWith(caches.open(CACHE).then(cache =>
      cache.match(e.request, { ignoreSearch: true }).then(hit => {
        const update = fetch(e.request).then(r => {
          if (r && r.ok) cache.put(e.request, r.clone());
          return r;
        }).catch(() => null);
        e.waitUntil(update);
        if (!hit) return update.then(r => r || new Response('离线且无缓存', { status: 503 }));
        if (!wantFresh) return hit;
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
