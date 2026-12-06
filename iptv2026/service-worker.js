
const CACHE_NAME = "canais-by-nel-v1";


const ARQUIVOS = [
  "./",
  "./index.html",
  "./style.css",
  "./links.js",
  "./script.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];



/* INSTALAÇÃO */

self.addEventListener("install", event => {

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting())
  );

});


/* ATIVAÇÃO */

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


/* REQUISIÇÕES */

self.addEventListener("fetch", event => {

  const requisicao = event.request;

  if (requisicao.method !== "GET") return;

  const url = new URL(requisicao.url);

  /* Não armazenar transmissões ou recursos externos. */

  if (url.origin !== self.location.origin) return;

  /* Não armazenar navegação para outros endereços. */

  if (requisicao.mode === "navigate") {

    event.respondWith(

      fetch(requisicao)
        .then(resposta => {

          const copia = resposta.clone();

          caches.open(CACHE_NAME)
            .then(cache => cache.put("./index.html", copia));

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

  /* Arquivos locais: cache primeiro. */

  event.respondWith(

    caches.match(requisicao)
      .then(cached => {

        if (cached) return cached;

        return fetch(requisicao).then(resposta => {

          if (
            resposta &&
            resposta.ok &&
            resposta.type === "basic"
          ) {

            const copia = resposta.clone();

            caches.open(CACHE_NAME)
              .then(cache => cache.put(requisicao, copia));

          }

          return resposta;

        });

      })

  );

});
