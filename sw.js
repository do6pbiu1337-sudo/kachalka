// Сервис-воркер: сохраняет файлы приложения в телефоне,
// чтобы «Ежедневник» открывался и без интернета, и показывает уведомления,
// даже когда приложение закрыто.
// Стратегия: сначала пробуем сеть (свежая версия), если её нет — берём из памяти.
// Запрос в сеть идёт мимо кэша браузера (cache: 'no-cache'), чтобы новая версия
// с GitHub приходила сразу, а не через 10 минут.
const CACHE = 'kachalka-v36';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './icons/3d.webp?v=1', './icons/3d-s.webp?v=1'

];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'kachalka-media' && k !== 'kachalka-facts').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Ролики упражнений скачивает и хранит само приложение
  if (/\/exercises\/.*\.mp4/.test(req.url)) return;
  // Картинки со значками меняются только вместе с номером ?v=, поэтому сразу берём их из памяти
  if (/\/icons\/3d(-s)?\.webp/.test(req.url)) {
    e.respondWith(caches.match(req.url).then((r) => r || fetch(req.url).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req.url, copy)); }
      return res;
    })));
    return;
  }
  // Запрос открытия страницы нельзя копировать с настройками — для него берём просто адрес
  const fresh = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' });
  e.respondWith(
    fresh
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(/\/facts\//.test(req.url) ? 'kachalka-facts' : /\/exercises\//.test(req.url) ? 'kachalka-media' : CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});

// Пришло уведомление от сервера — показать его
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Ежедневник', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ежедневник', {
    body: d.body || '',
    tag: d.tag || undefined,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    data: { url: './' },
  }));
});

// Нажали на уведомление — открыть приложение (или переключиться на уже открытое)
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) return c.focus(); }
    return self.clients.openWindow('./');
  })());
});
