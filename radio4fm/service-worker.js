// Mudou algum arquivo do app? Troque o número da versão para forçar a atualização.
const VERSAO = "9";
const CACHE_NAME = "minhas-radios-v" + VERSAO;
const FILES = ["./", "./index.html", "./style.css", "./script.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/logo.png", "./icons/radio.png", "./icons/ilha.png", "./icons/caipirona.png", "./icons/alvorada.png"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(FILES)));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Sempre tenta a internet primeiro (versão nova); sem internet, usa a cópia guardada.
// O áudio das rádios e as logos de outros sites passam direto.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then(r => {
        if (r.ok) { const c = r.clone(); caches.open(CACHE_NAME).then(x => x.put(e.request, c)); }
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
