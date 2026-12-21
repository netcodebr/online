
"use strict";

const CACHE_NAME = "solbrasil-v4";

const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./main.js",
  "./manifest.json"
];

/* ==========================================
   INSTALAÇÃO
========================================== */

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.all(
        APP_FILES.map(async file => {
          try {
            await cache.add(file);
          } catch (error) {
            console.warn("Arquivo não armazenado:", file);
          }
        })
      );
    })
  );

  self.skipWaiting();
});

/* ==========================================
   ATIVAÇÃO
========================================== */

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(async keys => {
      await Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );

      await self.clients.claim();
    })
  );
});

/* ==========================================
   REQUISIÇÕES
========================================== */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Não interceptar APIs externas.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Não armazenar páginas de outros caminhos.
  if (!url.pathname.startsWith(
    new URL("./", self.registration.scope).pathname
  )) {
    return;
  }

  // Navegação: rede primeiro, cache como alternativa.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then(cache => {
              cache.put("./index.html", copy);
            });
          }

          return response;
        })
        .catch(async () => {
          return (
            await caches.match("./index.html") ||
            new Response(
              "Você está offline. Conecte-se à internet para continuar.",
              {
                status: 503,
                headers: {
                  "Content-Type": "text/plain; charset=utf-8"
                }
              }
            )
          );
        })
    );

    return;
  }

  // Arquivos estáticos: cache primeiro.
  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(request);

        if (response.ok) {
          const copy = response.clone();

          const cache = await caches.open(CACHE_NAME);

          await cache.put(request, copy);
        }

        return response;

      } catch (error) {
        return new Response(
          "Arquivo indisponível offline.",
          { status: 503 }
        );
      }
    })
  );
});
