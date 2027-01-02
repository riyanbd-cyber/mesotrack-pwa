// Only shows alerts. It doesn't touch how pages load.
self.addEventListener("push", (event) => {
  let alert = {};
  try {
    alert = event.data.json();
  } catch {}
  event.waitUntil(
    self.registration.showNotification(alert.title || "Meso & Diet", {
      body: alert.body || "", icon: "/icon-192.png", tag: alert.tag, renotify: Boolean(alert.tag), data: { url: alert.url || "/app/today" },
    })
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (open) => {
      const page = open.find((c) => new URL(c.url).origin === url.origin);
      if (!page) return self.clients.openWindow(url.href);
      await page.focus();
      // An open page that this file doesn't control can't be moved.
      return page.navigate(url.href).catch(() => self.clients.openWindow(url.href));
    })
  );
});
