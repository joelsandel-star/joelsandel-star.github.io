// Karve phone app – keeps the app's own files on the phone. The sheet's data never goes through here.
var V = 'karve-36ac0953ca', AUTH = 'karve-auth', EXEC = 'https://script.google.com/macros/s/AKfycbwHY4b0StnpWlpC5QNX0cVw6zFe3gHXfRd6JTX72pzJxWqGIJu8bPPUQ1BUZ7gFgnoIOA/exec', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'badge-96.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V && k !== AUTH; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;   // the sheet (Google) and fonts go straight to the internet
  e.respondWith(caches.open(V).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (r) { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});

// 27.12 – the order alarm: the script knocks (no message inside), the app asks what is due and rings with sound + buzz
var ASK = { title: '⏰ יש הזמנה שעוד לא נשלחה', body: 'לפתוח את האפליקציה ולבדוק', key: '' };
function whatToSay() {
  return caches.open(AUTH).then(function (c) { return c.match('t'); }).then(function (r) { return r ? r.text() : ''; }).then(function (t) {
    if (!t) return ASK;
    return fetch(EXEC, { method: 'POST', body: JSON.stringify({ fn: 'alarmPush', args: [t] }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' })
      .then(function (r) { return r.json(); }).then(function (o) { return o.ok ? o.r : ASK; });
  }).catch(function () { return ASK; });
}
self.addEventListener('push', function (e) {
  e.waitUntil(whatToSay().then(function (m) {
    if (!m) return self.registration.showNotification('קארוו', { body: 'ההזמנות של היום נשלחו ✔', tag: 'karve-alarm', silent: true, icon: 'icon-192.png', badge: 'badge-96.png', lang: 'he', dir: 'rtl' });
    return self.registration.showNotification(m.title, {
      body: m.body, tag: 'karve-alarm', renotify: true, requireInteraction: true, silent: false,
      vibrate: [800, 250, 800, 250, 800, 250, 1500], icon: 'icon-192.png', badge: 'badge-96.png', lang: 'he', dir: 'rtl',
      data: { key: m.key || '' }
    });
  }));
});
self.addEventListener('notificationclick', function (e) {
  var key = (e.notification.data && e.notification.data.key) || '';
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if (cs[i].url.indexOf(self.registration.scope) === 0) { cs[i].postMessage({ type: 'karve-alarm', key: key }); return cs[i].focus(); }
    return self.clients.openWindow('./' + (key ? '#a=' + key : ''));
  }));
});
