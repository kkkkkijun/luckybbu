/* 서비스 워커 — 앱 셸 오프라인 지원 (네트워크 우선, 실패 시 캐시)
   온라인이면 항상 최신 파일을 받고, 오프라인이면 마지막으로 받은 화면을 보여준다.
   같은 출처(same-origin)만 처리하고, Firebase 등 외부 요청은 건드리지 않는다. */
var CACHE = 'birth-bag-checklist-20261220w6'; // 배포마다 index.html의 ?v= 와 함께 올린다 → 옛 캐시 자동 삭제
var CORE = [
  './',
  './index.html',
  './style.css?v=20261220w6',
  './app.js?v=20261220w6',
  './sync.js?v=20261220w6',
  './firebase-config.js?v=20261220w6',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon.ico',
  './favicon-48.png',
  './favicon-32.png',
  './icon-maskable-512.png'
];

var CACHE_PREFIX = 'birth-bag-checklist-';
var SHELL = './index.html';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(CORE);
  }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key !== CACHE && key.indexOf(CACHE_PREFIX) === 0;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var request = e.request;
  if (request.method !== 'GET') return;
  var scope = new URL(self.registration.scope), url = new URL(request.url);
  if (url.origin !== scope.origin || url.pathname.indexOf(scope.pathname) !== 0) return;
  var navigation = request.mode === 'navigate';
  var shellPage = url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html';
  if (navigation && !shellPage) return;
  var key = navigation ? SHELL : request;

  function fallback() {
    return caches.open(CACHE).then(function (cache) {
      return cache.match(key);
    });
  }

  e.respondWith(fetch(request).then(function (response) {
    if (response.status >= 500) return fallback().then(function (cached) { return cached || response; });
    if (response.status !== 200 || response.type !== 'basic') return response;
    var copy = response.clone();
    return caches.open(CACHE).then(function (cache) { return cache.put(key, copy); })
      .then(function () { return response; }, function () { return response; });
  }, function () {
    return fallback().then(function (cached) { return cached || Response.error(); });
  }));
});

// 웹 푸시: GitHub Actions(scripts/push_send.py)가 보낸 알림을 띄우고, 누르면 그 화면을 연다
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  var url = new URL(d.url || './', self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(d.title || 'luckybbu', {
    body: d.body || '', icon: './icon-192.png', badge: './favicon-48.png', tag: d.tag || 'luckybbu', data: { url: url }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.indexOf(self.registration.scope) === 0 && 'navigate' in c) return c.navigate(url).then(function (w) { return (w || c).focus(); });
    }
    return self.clients.openWindow(url);
  }));
});
