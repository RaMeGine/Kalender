var V = "uebersicht-v8";
var CORE = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(V)
      .then(function (c) { return c.addAll(CORE); })
      .catch(function () {})
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  var same = u.origin === self.location.origin;
  var cdn = u.hostname === "cdn.jsdelivr.net" || u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (!same && !cdn) return;

  if (same) {
    // Eigene Dateien: erst Netzwerk (damit Updates sofort da sind), sonst Zwischenspeicher
    var key = u.origin + u.pathname;
    e.respondWith(
      fetch(r).then(function (res) {
        if (res && res.status === 200) {
          var cp = res.clone();
          caches.open(V).then(function (c) { c.put(key, cp); });
        }
        return res;
      }).catch(function () {
        return caches.match(key).then(function (m) {
          return m || (r.mode === "navigate" ? caches.match("index.html") : undefined);
        });
      })
    );
  } else {
    // Bibliothek und Schrift: aus dem Zwischenspeicher, sonst laden und merken
    e.respondWith(
      caches.match(r).then(function (m) {
        return m || fetch(r).then(function (res) {
          if (res && (res.status === 200 || res.type === "opaque")) {
            var cp = res.clone();
            caches.open(V).then(function (c) { c.put(r, cp); });
          }
          return res;
        });
      })
    );
  }
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if ("focus" in list[i]) return list[i].focus(); }
    return self.clients.openWindow("./");
  }));
});
