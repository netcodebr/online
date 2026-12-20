// ➕ Para adicionar uma rádio, copie um bloco abaixo e troque os dados.
// Com mais de um link, use  urls: ["link 1", "link 2"]  no lugar de  url: "..."  (o segundo é o reserva).
const RADIOS = [
  { id: "verde", nome: "Nova Verde Vale FM", sub: "103.5 FM, Vale do Ribeira", logo: "icons/logo.png",
    url: "https://cast4.hoost.com.br:8507/stream", cor: "#f2b632" },
  { id: "ilha", nome: "Rádio Ilha FM", sub: "87.9 FM", logo: "icons/ilha.png",
    url: "https://stm3.voxhd.com.br:7730/stream", cor: "#ffd400" },
  { id: "caipirona", nome: "Caipirona FM", sub: "A sertaneja de verdade", logo: "icons/caipirona.png",
    url: "https://stma1.pluscast.net.br:7030/stream", cor: "#d29a5c" },
  { id: "alvorada", nome: "Rádio Alvorada", sub: "94.9 FM", logo: "icons/alvorada.png",
    urls: [
      "https://playerservices.streamtheworld.com/api/livestream-redirect/RADIO_ALVORADAAAC.aac?dist=RadiosNet",
      "https://26643.live.streamtheworld.com/RADIO_ALVORADAAAC.aac?dist=triton-widget&tdsdk=js-2.9&swm=false&pname=tdwidgets&pversion=2.9&banners=728x90%2C300x250&burst-time=15&sbmid=baaaa49a-0236-4afe-8cb0-9035018324d9"
    ], cor: "#ff7a3d" }
];

const $ = id => document.getElementById(id);
const player = new Audio();
player.preload = "none";

const urlsDe = r => r.urls || [r.url];
let idxUrl = 0;
let atual = null, querTocar = false, espera = null, nivel = 8, atualizar = false;
try { nivel = parseInt(localStorage.getItem("nivel") ?? "8", 10); } catch {}
if (isNaN(nivel)) nivel = 8;

// ---------- Volume ----------
const barras = $("barras");
for (let i = 0; i < 10; i++) barras.append(document.createElement("span"));
function setNivel(n) {
  nivel = Math.max(0, Math.min(10, n));
  player.volume = nivel / 10;
  [...barras.children].forEach((s, i) => s.classList.toggle("on", i < nivel));
  try { localStorage.setItem("nivel", nivel); } catch {}
}
$("menos").onclick = () => setNivel(nivel - 1);
$("mais").onclick = () => setNivel(nivel + 1);
// No iPhone o volume do app não funciona: o vovô usa os botões do aparelho
if (/iP(hone|ad|od)/.test(navigator.userAgent)) $("volume").hidden = true;

// ---------- Lista de rádios ----------
const ICONES = '<svg class="iPlay" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg><svg class="iPause" viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
const cards = {};
for (const r of RADIOS) {
  const li = document.createElement("li");
  const b = document.createElement("button");
  b.className = "card";
  b.style.setProperty("--acento", r.cor);
  const img = new Image();
  img.alt = "";
  img.onerror = () => { img.onerror = null; img.src = "icons/radio.png"; };
  img.src = r.logo;
  const txt = document.createElement("div");
  const n = document.createElement("strong"); n.textContent = r.nome;
  const s = document.createElement("small"); s.textContent = r.sub;
  const eq = document.createElement("span");
  eq.className = "eq";
  eq.innerHTML = "<i></i><i></i><i></i><i></i>";
  txt.append(n, s, eq);
  b.append(img, txt);
  b.insertAdjacentHTML("beforeend", '<span class="botao">' + ICONES + "</span>");
  b.onclick = () => (atual === r && querTocar ? parar() : tocar(r));
  li.append(b);
  $("radios").append(li);
  cards[r.id] = { b, s };
}

function marcar() {
  for (const r of RADIOS) {
    const on = atual === r && querTocar;
    cards[r.id].b.classList.toggle("on", on);
    cards[r.id].b.setAttribute("aria-label", (on ? "Parar " : "Ouvir ") + r.nome);
    cards[r.id].s.textContent = on ? "Tocando agora. Toque para parar" : r.sub;
  }
}
function estado(t) {
  const e = $("estado");
  e.textContent = t;
  e.dataset.tipo = /Sem internet/.test(t) ? "erro" : /Tocando/.test(t) ? "ok" : /Conectando|Carregando|Reconectando/.test(t) ? "espera" : "";
}

// Saudação conforme a hora do dia
function saudar() {
  const h = new Date().getHours();
  $("saudacao").textContent = h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) saudar(); });

// ---------- Player ----------
async function tocar(r) {
  clearTimeout(espera);
  if (r) { atual = r; idxUrl = 0; }
  querTocar = true;
  marcar();
  estado("Conectando…");
  player.src = urlsDe(atual)[idxUrl];
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: atual.nome, artist: "Ao vivo", artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }]
    });
  }
  try { await player.play(); } catch { reconectar(); }
}

function reconectar() {
  if (!querTocar) return;
  clearTimeout(espera);
  idxUrl = (idxUrl + 1) % urlsDe(atual).length;   // tenta o link reserva
  estado(navigator.onLine ? "Reconectando…" : "Sem internet. Veja se o Wi-Fi está ligado.");
  espera = setTimeout(() => tocar(), 4000);
}

function parar() {
  querTocar = false;
  clearTimeout(espera);
  player.pause();
  player.removeAttribute("src");
  player.load();
  marcar();
  estado("Rádio parada");
  if (atualizar) location.reload();
}

player.addEventListener("playing", () => estado("Tocando agora"));
player.addEventListener("waiting", () => { if (querTocar) estado("Carregando…"); });
player.addEventListener("error", reconectar);
player.addEventListener("ended", reconectar);

// Se o som travar sem dar erro, tenta de novo
let ultimo = -1;
setInterval(() => {
  if (!querTocar || player.paused) { ultimo = -1; return; }
  if (player.currentTime === ultimo) reconectar();
  ultimo = player.currentTime;
}, 10000);

window.addEventListener("offline", () => { if (querTocar) estado("Sem internet. Veja se o Wi-Fi está ligado."); });
window.addEventListener("online", () => { if (querTocar) tocar(); });

if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("play", () => atual && tocar());
  navigator.mediaSession.setActionHandler("pause", parar);
}

// ---------- Atualização automática ----------
if ("serviceWorker" in navigator) {
  const tinhaSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("service-worker.js", { updateViaCache: "none" }).then(reg => {
    reg.update();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update(); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!tinhaSW) return;
    if (querTocar) atualizar = true;   // não corta a rádio: recarrega quando ele parar
    else location.reload();
  });
}

setNivel(nivel);
marcar();
saudar();
