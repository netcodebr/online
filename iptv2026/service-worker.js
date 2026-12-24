const CACHE_NAME = "canais-by-nel-v10";

const ARQUIVOS = [
  "./",
  "./index.html",
  "./style.css",
  "./links.js",
  "./script.js",
  "./epg.js",
  "./logos.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(
        chaves
          .filter(chave => chave !== CACHE_NAME)
          .map(chave => caches.delete(chave))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const requisicao = event.request;
  if (requisicao.method !== "GET") return;

  const url = new URL(requisicao.url);
  if (url.origin !== self.location.origin) return;

  if (requisicao.mode === "navigate") {
    event.respondWith(
      fetch(requisicao)
        .then(resposta => {
          const copia = resposta.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copia));
          return resposta;
        })
        .catch(async () => {
          return (
            await caches.match(requisicao) ||
            await caches.match("./index.html")
          );
        })
    );
    return;
  }

  // Rede primeiro: atualizações de CSS/JS chegam sem precisar limpar o cache
  event.respondWith(
    fetch(requisicao)
      .then(resposta => {
        if (resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(requisicao, copia));
        }
        return resposta;
      })
      .catch(() => caches.match(requisicao))
  );
});
