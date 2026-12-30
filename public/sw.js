// Origo service worker — Web Push only (no offline caching).
// Served at /sw.js on every tenant subdomain; scope "/".

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "Origo";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/apple-icon.png",
    badge: payload.badge || "/apple-icon.png",
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag),
    // En bild i notisen, där webbläsaren visar sådana (Chrome och Edge).
    image: payload.image || undefined,
    data: {
      url: payload.url || "/",
      notificationId: payload.notificationId || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    (async () => {
      // A window can only be navigated within its own origin, so a link to
      // another app or site always opens on its own.
      if (new URL(targetUrl, self.location.origin).origin !== self.location.origin) {
        await self.clients.openWindow(targetUrl);
        return;
      }

      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(targetUrl);
            } catch {
              // navigation blocked — focus alone is fine
            }
          }
          return;
        }
      }

      await self.clients.openWindow(targetUrl);
    })(),
  );
});

// The push service can rotate a subscription's endpoint/keys. Re-subscribe and
// hand the new subscription to any open page, which persists it via the server
// action. If no page is open, the page reconciles on its next load.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const applicationServerKey =
        (event.oldSubscription && event.oldSubscription.options.applicationServerKey) || null;
      if (!applicationServerKey) return;

      const fresh = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });

      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        client.postMessage({ type: "origo-push-subscription-changed", subscription: fresh.toJSON() });
      }
    })(),
  );
});
