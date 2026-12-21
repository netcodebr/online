
"use strict";

const CACHE_NAME = "conversor-pdf-pptx-v222";

const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",
  "./manifest.webmanifest",
  "./icons/icon-72.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.all(
        APP_SHELL.map(async (url) => {
          try {
            const response = await fetch(url, {
              cache: "reload"
            });

            if (response.ok) {
              await cache.put(url, response);
            }
          } catch (error) {
            console.warn(
              "Não foi possível armazenar:",
              url,
              error
            );
          }
        })
      );

      // Permite que a nova versão aguarde a ativação pelo usuário.
    })()
  );
});

self.addEventListener("message", (event) => {
  if (
    event.data &&
    event.data.type === "SKIP_WAITING"
  ) {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name.startsWith("conversor-pdf-pptx-") &&
              name !== CACHE_NAME
          )
          .map((name) => caches.delete(name))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Recursos externos: rede primeiro, cache como alternativa.
  if (url.origin !== self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const response = await fetch(request);

          if (
            response &&
            (response.ok || response.type === "opaque")
          ) {
            try {
              await cache.put(
                request,
                response.clone()
              );
            } catch (_) {
              // Alguns recursos externos não permitem cache.
            }
          }

          return response;
        } catch (error) {
          const cached = await cache.match(request);

          if (cached) return cached;

          throw error;
        }
      })()
    );

    return;
  }

  // Navegação: rede primeiro; cache quando estiver offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
          const response = await fetch(request);

          if (response && response.ok) {
            await cache.put(
              "./index.html",
              response.clone()
            );
          }

          return response;
        } catch (_) {
          return (
            await cache.match(request) ||
            await cache.match("./index.html") ||
            Response.error()
          );
        }
      })()
    );

    return;
  }

  // Arquivos locais: cache primeiro e atualização pela rede.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(
              request,
              response.clone()
            );
          }

          return response;
        })
        .catch(() => null);

      return cached || (await networkPromise) || Response.error();
    })()
  );
});
