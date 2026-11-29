/* Ruinexpose service worker — permanent no-op + blank-document recovery.
   DO NOT add a general fetch handler that synthesizes HTML.
   A prior SW intercepted every GET (including navigations). Hung/blank
   fetch handlers left Safari/Chrome on white/black screens while Incognito
   worked. This worker replaces that script URL in-place and claims clients.

   CRITICAL lifecycle (v5):
   1) Alive pages with recovery JS ACK RS_SW_NOOP_READY → never force-navigate
      (Safari mid-session client.navigate froze taps after login).
   2) Blank documents served by the old intercepting SW have NO recovery JS,
      so they never ACK. After activate completes we client.navigate those tabs
      once so the real network HTML loads. That is the only way returning users
      recover without manually refreshing or using Incognito.
   3) NEVER await client.navigate inside activate's waitUntil — that deadlocks
      (navigate waits for activated; activated waits for waitUntil).
   4) Intentionally no fetch handler — after claim, navigations hit the network. */
var RS_SW_VERSION = 5;
var __rsAcked = Object.create(null);
var __rsBlankRecoveryArmed = false;

self.addEventListener('message', function (event) {
  try {
    var data = event && event.data;
    if (!data || data.type !== 'RS_SW_ACK') return;
    var id = event.source && event.source.id;
    if (id) __rsAcked[id] = 1;
  } catch (e) {}
});

function scheduleBlankClientRecovery() {
  if (__rsBlankRecoveryArmed) return;
  __rsBlankRecoveryArmed = true;
  // Run AFTER activate waitUntil resolves so the worker is fully "activated".
  setTimeout(function () {
    (async function () {
      var clients = [];
      try {
        clients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true
        });
      } catch (e) {
        clients = [];
      }
      for (var i = 0; i < clients.length; i++) {
        var client = clients[i];
        if (!client) continue;
        if (client.id && __rsAcked[client.id]) continue;
        try {
          if (typeof client.navigate === 'function') {
            client.navigate(client.url || '/');
          }
        } catch (e) {}
      }
    })().catch(function () {});
  }, 800);
}

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    (async function () {
      try {
        var keys = await caches.keys();
        await Promise.all(
          keys.map(function (k) {
            return caches.delete(k);
          })
        );
      } catch (e) {}
      try {
        await self.clients.claim();
      } catch (e) {}

      var clients = [];
      try {
        clients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true
        });
      } catch (e) {
        clients = [];
      }

      clients.forEach(function (client) {
        try {
          if (client && typeof client.postMessage === 'function') {
            client.postMessage({
              type: 'RS_SW_NOOP_READY',
              v: RS_SW_VERSION,
              needAck: true
            });
          }
        } catch (e) {}
      });

      // Arm blank recovery outside this promise so activate can finish.
      scheduleBlankClientRecovery();
    })()
  );
});

/* Intentionally no fetch handler — requests pass through to the network. */
