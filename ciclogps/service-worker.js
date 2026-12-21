
const CACHE_NAME = "ciclogps-pro-v1";

const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg"
];

self.addEventListener("install", event => {

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );

});

self.addEventListener("activate", event => {

  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );

});

self.addEventListener("fetch", event => {

  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  // Não intercepta serviços externos
  if (url.origin !== self.location.origin) return;

  // Navegação: tenta internet primeiro
  // e usa o arquivo armazenado se estiver offline.
  if (request.mode === "navigate") {

    event.respondWith(
      fetch(request)
        .then(response => {

          if (response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME)
              .then(cache => cache.put("./index.html",copy));
          }

          return response;

        })
        .catch(() => caches.match("./index.html"))
    );

    return;
  }

  // Outros arquivos: cache primeiro
  event.respondWith(
    caches.match(request).then(cached => {

      if (cached) return cached;

      return fetch(request).then(response => {

        if (response.ok) {

          const copy = response.clone();

          caches.open(CACHE_NAME)
            .then(cache => cache.put(request,copy));

        }

        return response;

      });

    })
  );

});
