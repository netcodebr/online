const STREAM = "https://cast4.hoost.com.br:8507/stream";
const NOME = "Nova Verde Vale FM";

const $ = id => document.getElementById(id);
const player = new Audio();
player.preload = "none";

let querTocar = false;
let espera = null;
let nivel = 8;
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

// ---------- Tela ----------
function ui(on) {
  document.body.classList.toggle("tocando", on);
  $("acao").textContent = on ? "Toque para parar" : "Toque para ouvir";
  $("btn").setAttribute("aria-label", on ? "Parar a rádio" : "Ouvir a rádio");
}
function estado(t) { $("estado").textContent = t; }

// ---------- Player ----------
async function tocar() {
  clearTimeout(espera);
  querTocar = true;
  ui(true);
  estado("Conectando…");
  player.src = STREAM;
  try { await player.play(); } catch { reconectar(); }
}

function reconectar() {
  if (!querTocar) return;
  clearTimeout(espera);
  estado(navigator.onLine ? "Reconectando…" : "Sem internet. Veja se o Wi-Fi está ligado.");
  espera = setTimeout(tocar, 4000);
}

function parar() {
  querTocar = false;
  clearTimeout(espera);
  player.pause();
  player.removeAttribute("src");
  player.load();
  ui(false);
  estado("Rádio parada");
}

$("btn").onclick = () => (querTocar ? parar() : tocar());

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

// Botões da tela de bloqueio
if ("mediaSession" in navigator) {
  navigator.mediaSession.metadata = new MediaMetadata({
    title: NOME, artist: "103.5 FM, Vale do Ribeira e região", artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }]
  });
  navigator.mediaSession.setActionHandler("play", tocar);
  navigator.mediaSession.setActionHandler("pause", parar);
}

setNivel(nivel);
ui(false);
