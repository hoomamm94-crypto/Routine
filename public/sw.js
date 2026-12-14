/*
 * ROUTINE service worker.
 *  - Precaches the whole app at install, so it opens fully offline.
 *  - Serves app files cache-first; never caches or sends personal data.
 *  - Handles notification clicks/snooze and best-effort periodic reminders.
 * The precache list and version are injected at build time (vite.config.ts).
 */
const VERSION = '__BUILD_VERSION__';
const CACHE = 'routine-shell-' + VERSION;
const PRECACHE = '__PRECACHE_MANIFEST__';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))),
  );
  // Wait for the user to tap "Update" before taking over (see SKIP_WAITING below),
  // except on the very first install where there is nothing to replace.
  if (!self.registration.active) self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('routine-shell-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // the app makes no third-party requests

  if (req.mode === 'navigate') {
    // App shell: always answer from cache so the app works offline.
    event.respondWith(
      caches.match('./', { ignoreSearch: true, ignoreVary: true }).then((cached) => cached || fetch(req)),
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((cached) => cached || fetch(req)),
  );
});

/* ---------------- Notifications ---------------- */

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'snooze') {
    event.waitUntil(updateReminders({ snoozeUntil: Date.now() + 30 * 60000 }));
    return;
  }
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of all) {
        if ('focus' in c) return c.focus();
      }
      return self.clients.openWindow('./');
    })(),
  );
});

/* -------- Best-effort background reminder (Chrome Periodic Background Sync) -------- */
// Chrome decides how often this runs (often every several hours or less). It reads
// the local database only; nothing is sent anywhere.

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'water-reminder') event.waitUntil(backgroundReminder());
});

const STR = {
  en: { title: 'Time to drink some water! 💧', body: (l) => `${l} ml left for today.`, snooze: 'Remind me in 30 min' },
  ar: { title: 'حان وقت شرب الماء! 💧', body: (l) => `متبقٍ ${l} مل لهذا اليوم.`, snooze: 'ذكّرني بعد 30 دقيقة' },
};

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('routine-db');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onupgradeneeded = () => {
      // The app has never created the DB: abort, nothing to do.
      req.transaction.abort();
    };
  });
}

function reqP(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function updateReminders(patch) {
  const db = await openDb();
  const tx = db.transaction('kv', 'readwrite');
  const store = tx.objectStore('kv');
  const settings = await reqP(store.get('settings'));
  if (settings) {
    settings.reminders = Object.assign({}, settings.reminders, patch);
    store.put(settings, 'settings');
  }
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  db.close();
}

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function awakeNow(now, wake, sleep) {
  const w = toMin(wake);
  const len = ((toMin(sleep) - w + 1440) % 1440) || 1440;
  const since = (now.getHours() * 60 + now.getMinutes() - w + 1440) % 1440;
  return since >= 30 && since <= len - 30; // same quiet margins as the app
}

async function backgroundReminder() {
  let db;
  try {
    db = await openDb();
  } catch {
    return;
  }
  try {
    const tx = db.transaction(['kv', 'water', 'days'], 'readonly');
    const profile = await reqP(tx.objectStore('kv').get('profile'));
    const settings = await reqP(tx.objectStore('kv').get('settings'));
    if (!profile || !settings || !settings.reminders || !settings.reminders.enabled) return;
    const now = new Date();
    const r = settings.reminders;
    if (!awakeNow(now, profile.wakeTime, profile.sleepTime)) return;
    if (r.snoozeUntil && r.snoozeUntil > now.getTime()) return;
    const today = dateKey(now);
    const water = await reqP(tx.objectStore('water').index('date').getAll(IDBKeyRange.only(today)));
    const day = await reqP(tx.objectStore('days').get(today));
    const derived = await reqP(tx.objectStore('kv').get('derived'));
    const drank = water.reduce((s, w) => s + w.ml, 0);
    const target = (day && day.targets && day.targets.waterMl) ||
      (derived && derived.targets && derived.targets.waterMl) || 2000;
    if (drank >= target) return;
    const last = Math.max(r.lastReminderAt || 0, ...water.map((w) => w.at));
    const interval = ((derived && derived.intervalMin) || r.customIntervalMin || 90) * 60000;
    if (now.getTime() - last < interval) return;
    if (Notification.permission !== 'granted') return;
    const s = STR[settings.language] || STR.en;
    await self.registration.showNotification(s.title, {
      body: s.body(target - drank),
      icon: './icons/icon-192.png',
      badge: './icons/badge-96.png',
      tag: 'routine-water',
      renotify: true,
      lang: settings.language,
      dir: settings.language === 'ar' ? 'rtl' : 'ltr',
      actions: [{ action: 'snooze', title: s.snooze }],
    });
    db.close();
    db = null;
    await updateReminders({ lastReminderAt: now.getTime() });
  } finally {
    if (db) db.close();
  }
}
