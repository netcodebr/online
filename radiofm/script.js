
"use strict";

// ==========================================
// RÁDIOS FM BRASIL
// ==========================================

const API = [
  "https://de1.api.radio-browser.info",
  "https://at1.api.radio-browser.info",
  "https://nl1.api.radio-browser.info"
];

const FIXA = {
  id: "metropolitana",
  nome: "Metropolitana FM 98.5",
  sub: "São Paulo • ao vivo",
  logo: "icons/icon-192.png",
  urls: [
    "https://ice-br.fabricahost.com.br/play/metropolitana985sp",
    "https://ice.fabricahost.com.br/metropolitana985sp"
  ]
};

const EXTRAS = [
  {
    id: "radio-105-1",
    nome: "Rádio 105.1 FM",
    sub: "Ao vivo",
    logo: "",
    urls: ["https://virtues.live:8314/stream"]
  }
];

const FIXAS = [FIXA, ...EXTRAS];
const $ = id => document.getElementById(id);

const LS = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
};

const player = $("audio");
player.preload = "none";
player.volume = 1;

let estacoes = [...FIXAS];
let favs = LS.get("favs", {});

if (!favs || typeof favs !== "object" || Array.isArray(favs)) {
  favs = {};
}

let ultima = LS.get("ultima", null);
let atual = ultima && Array.isArray(ultima.urls) ? ultima : FIXA;

let aba = "todas";
let idx = 0;
let tent = 0;
let querTocar = false;
let tocando = false;
let timerSono = null;
let espera = null;
let debounce = null;
let requisicao = 0;
let sessaoPlayer = 0;

// ==========================================
// DIAL
// ==========================================

const F_MIN = 87.5;
const F_MAX = 108;

const posDial = f => 3 + ((f - F_MIN) / (F_MAX - F_MIN)) * 94;

(function montarEscala() {
  const escala = $("escala");

  for (let f = 88; f <= 108; f++) {
    const tick = document.createElement("div");
    tick.className = "tick" + (f % 4 === 0 ? " maior" : "");
    tick.style.left = posDial(f) + "%";

    if (f % 4 === 0) {
      const numero = document.createElement("span");
      numero.textContent = f;
      tick.append(numero);
    }

    escala.append(tick);
  }
})();

function freqDe(nome = "") {
  const m = nome.match(/\b(8[7-9]|9\d|10[0-8])[.,](\d)\b/);
  if (m) return parseFloat(m[1] + "." + m[2]);

  const inteira = nome.match(/\b(8[7-9]|9\d|10[0-8])\s*FM\b/i);
  return inteira ? parseFloat(inteira[1]) : null;
}

// ==========================================
// INTERFACE
// ==========================================

function mostrar(estacao) {
  $("nome").textContent = estacao.nome;
  $("sub").textContent = estacao.sub || "";

  const frequencia = freqDe(estacao.nome);
  $("frequencia").textContent = frequencia !== null
    ? frequencia.toFixed(1)
    : "--.-";

  const agulha = $("agulha");
  agulha.classList.toggle("on", frequencia !== null);

  if (frequencia !== null) {
    agulha.style.left = posDial(frequencia) + "%";
  }

  $("btnFav").setAttribute(
    "aria-pressed",
    String(!!favs[estacao.id])
  );

  document.title = estacao.nome + " | Rádios FM Brasil";

  if ("mediaSession" in navigator && "MediaMetadata" in window) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: estacao.nome,
        artist: estacao.sub || "Rádio ao vivo",
        artwork: [{
          src: estacao.logo || "icons/icon-192.png",
          sizes: "192x192",
          type: "image/png"
        }]
      });
    } catch {}
  }
}

function estado(texto) {
  $("estado").textContent = texto;
}

function setTocando(valor) {
  tocando = valor;

  $("agora").classList.toggle("tocando", valor);
  $("agora").lastElementChild.textContent =
    valor ? "Reproduzindo ao vivo" : "Player parado";

  $("btnPlay").textContent = valor ? "Ⅱ" : "▶";
  $("btnPlay").setAttribute("aria-label", valor ? "Pausar" : "Tocar");
}

// ==========================================
// PLAYER
// ==========================================

async function tocar() {
  clearTimeout(espera);

  if (!querTocar) return;

  if (!atual.urls || tent >= atual.urls.length) {
    querTocar = false;
    setTocando(false);
    estado("Sem sinal. Escolha outra rádio.");
    return;
  }

  const minhaSessao = sessaoPlayer;
  player.src = atual.urls[idx];
  estado("Conectando...");

  try {
    await player.play();

    if (minhaSessao !== sessaoPlayer) return;

    tent = 0;
    setTocando(true);
    estado("Ao vivo");
  } catch (erro) {
    if (minhaSessao === sessaoPlayer && querTocar) {
      proxima();
    }
  }
}

function proxima() {
  if (!querTocar) return;

  tent++;
  if (tent >= atual.urls.length) {
    querTocar = false;
    setTocando(false);
    estado("Não foi possível conectar a esta rádio.");
    return;
  }

  idx++;
  clearTimeout(espera);
  espera = setTimeout(tocar, 800);
}

function pausar() {
  querTocar = false;
  sessaoPlayer++;
  clearTimeout(espera);
  player.pause();
  setTocando(false);
  estado("Pausado");
}

function selecionar(estacao) {
  if (!estacao || !Array.isArray(estacao.urls) || !estacao.urls.length) return;

  atual = estacao;
  idx = 0;
  tent = 0;
  querTocar = true;
  sessaoPlayer++;

  LS.set("ultima", estacao);
  mostrar(estacao);
  marcar();
  tocar();
}

$("btnPlay").addEventListener("click", () => {
  if (tocando || querTocar) {
    pausar();
  } else {
    tent = 0;
    idx = 0;
    querTocar = true;
    sessaoPlayer++;
    tocar();
  }
});

player.addEventListener("playing", () => {
  setTocando(true);
  estado("Ao vivo");
});

player.addEventListener("pause", () => {
  if (!querTocar) setTocando(false);
});

player.addEventListener("error", () => {
  if (querTocar) proxima();
});

player.addEventListener("waiting", () => {
  if (querTocar) estado("Carregando transmissão...");
});

$("volume").addEventListener("input", event => {
  player.volume = Number(event.target.value);
  $("volumeValor").textContent =
    Math.round(player.volume * 100) + "%";
});

document.addEventListener("keydown", event => {
  if (
    event.code === "Space" &&
    !/INPUT|SELECT|BUTTON|TEXTAREA/.test(event.target.tagName)
  ) {
    event.preventDefault();
    $("btnPlay").click();
  }
});

// Tela bloqueada
if ("mediaSession" in navigator) {
  try {
    navigator.mediaSession.setActionHandler("play", () => {
      if (!tocando) {
        tent = 0;
        idx = 0;
        querTocar = true;
        sessaoPlayer++;
        tocar();
      }
    });

    navigator.mediaSession.setActionHandler("pause", pausar);
    navigator.mediaSession.setActionHandler("stop", pausar);
  } catch {}
}

// ==========================================
// TIMER
// ==========================================

$("sono").addEventListener("change", event => {
  clearTimeout(timerSono);

  const minutos = Number(event.target.value);
  if (!minutos) return;

  estado("Desligamento programado para " + minutos + " minutos.");

  timerSono = setTimeout(() => {
    pausar();
    estado("Desligada pelo timer.");
    $("sono").value = "0";
  }, minutos * 60000);
});

// ==========================================
// FAVORITOS
// ==========================================

function atualizarFavoritas() {
  $("nFav").textContent = Object.keys(favs).length || "";

  $("btnFav").setAttribute(
    "aria-pressed",
    String(!!favs[atual.id])
  );
}

function alternarFav(estacao) {
  if (favs[estacao.id]) {
    delete favs[estacao.id];
  } else {
    favs[estacao.id] = estacao;
  }

  LS.set("favs", favs);
  atualizarFavoritas();
  renderLista();
}

$("btnFav").addEventListener("click", () => {
  alternarFav(atual);
});

// ==========================================
// LISTA
// ==========================================

const ESTRELA = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/>
</svg>`;

function renderLista() {
  const q = $("busca").value.trim().toLowerCase();
  const uf = $("uf").value;

  let itens = aba === "favs" ? Object.values(favs) : estacoes;

  if (q) {
    itens = itens.filter(e =>
      (e.nome || "").toLowerCase().includes(q) ||
      (e.sub || "").toLowerCase().includes(q)
    );
  }

  if (uf && aba !== "favs") {
    itens = itens.filter(e =>
      e.id === FIXA.id ||
      e.id === EXTRAS[0].id
        ? e.sub.includes(uf)
        : e.sub.toLowerCase().includes(uf.toLowerCase())
    );
  }

  $("contador").textContent = itens.length + " estação(ões)";

  const lista = $("lista");
  lista.replaceChildren();

  if (!itens.length) {
    const li = document.createElement("li");
    li.className = "vazio";
    li.textContent = aba === "favs"
      ? "Nenhuma rádio favorita ainda."
      : "Nenhuma rádio encontrada.";
    lista.append(li);
    return;
  }

  for (const estacao of itens) {
    const li = document.createElement("li");
    li.className = "item" + (estacao.id === atual.id ? " ativa" : "");
    li.dataset.id = estacao.id;

    const escolher = document.createElement("button");
    escolher.type = "button";
    escolher.className = "escolher";

    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.src = estacao.logo || "icons/icon-192.png";
    img.onerror = () => {
      img.onerror = null;
      img.src = "icons/icon-192.png";
    };

    const box = document.createElement("div");
    const nome = document.createElement("strong");
    nome.textContent = estacao.nome;

    const sub = document.createElement("small");
    sub.textContent = estacao.sub || "Rádio online";

    box.append(nome, sub);
    escolher.append(img, box);
    escolher.addEventListener("click", () => selecionar(estacao));

    const estrela = document.createElement("button");
    estrela.type = "button";
    estrela.className = "estrela" + (favs[estacao.id] ? " fav" : "");
    estrela.setAttribute(
      "aria-label",
      favs[estacao.id] ? "Remover dos favoritos" : "Adicionar aos favoritos"
    );
    estrela.innerHTML = ESTRELA;
    estrela.addEventListener("click", () => alternarFav(estacao));

    li.append(escolher, estrela);
    lista.append(li);
  }
}

function marcar() {
  document.querySelectorAll(".item").forEach(li => {
    li.classList.toggle("ativa", li.dataset.id === atual.id);
  });
}

// Abas
document.querySelectorAll(".abas button").forEach(botao => {
  botao.addEventListener("click", () => {
    aba = botao.dataset.aba;

    document.querySelectorAll(".abas button").forEach(b => {
      const ativo = b === botao;
      b.classList.toggle("on", ativo);
      b.setAttribute("aria-selected", String(ativo));
    });

    renderLista();
  });
});

// ==========================================
// RADIO BROWSER
// ==========================================

async function apiGet(path) {
  for (const base of API) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      const resposta = await fetch(base + path, {
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (resposta.ok) return await resposta.json();
    } catch {}
  }

  throw new Error("API indisponível");
}

async function carregar() {
  const minhaRequisicao = ++requisicao;
  const nome = $("busca").value.trim();
  const uf = $("uf").value;

  const params = new URLSearchParams({
    countrycode: "BR",
    hidebroken: "true",
    order: "clickcount",
    reverse: "true",
    limit: "300"
  });

  if (nome) params.set("name", nome);
  if (uf) params.set("state", uf);

  estado("Atualizando estações...");

  try {
    const dados = await apiGet(
      "/json/stations/search?" + params.toString()
    );

    if (minhaRequisicao !== requisicao) return;

    const vistos = new Set(FIXAS.map(e => e.nome.toLowerCase()));
    const novas = [];

    for (const s of dados) {
      const url = s.url_resolved || s.url;
      const nm = (s.name || "").trim();

      if (!url || !url.startsWith("https://") || s.hls === 1 || !nm) continue;
      if (vistos.has(nm.toLowerCase())) continue;

      vistos.add(nm.toLowerCase());

      novas.push({
        id: s.stationuuid,
        nome: nm,
        sub: [s.state, s.bitrate ? s.bitrate + " kbps" : ""]
          .filter(Boolean).join(" • "),
        logo: s.favicon && s.favicon.startsWith("https://") ? s.favicon : "",
        urls: [url]
      });
    }

    const fixas = FIXAS.filter(e =>
      (!nome || e.nome.toLowerCase().includes(nome.toLowerCase())) &&
      (!uf || e.sub.toLowerCase().includes(uf.toLowerCase()))
    );

    estacoes = fixas.concat(novas);
    estado(tocando ? "Ao vivo" : "Catálogo atualizado");
    renderLista();

  } catch {
    if (minhaRequisicao !== requisicao) return;

    estacoes = [...FIXAS];
    estado("Catálogo indisponível. Rádios originais preservadas.");
    renderLista();
  }
}

// Busca
$("busca").addEventListener("input", () => {
  if (aba === "favs") {
    renderLista();
    return;
  }

  clearTimeout(debounce);
  debounce = setTimeout(carregar, 500);
});

// Filtro de estado
$("uf").addEventListener("change", carregar);

// ==========================================
// ATALHOS
// ==========================================

const PRINCIPAIS = [
  ["Jovem Pan", "Jovem Pan"],
  ["Mix FM", "Mix"],
  ["Antena 1", "Antena 1"],
  ["Kiss FM", "Kiss"],
  ["Band FM", "Band FM"],
  ["89 FM", "89 FM"],
  ["Alpha FM", "Alpha"],
  ["Transamérica", "Transamérica"],
  ["Nativa", "Nativa"],
  ["Nova Brasil", "Nova Brasil"],
  ["CBN", "CBN"],
  ["BandNews", "BandNews"]
];

for (const [rotulo, termo] of PRINCIPAIS) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.textContent = rotulo;

  botao.addEventListener("click", () => {
    aba = "todas";

    document.querySelectorAll(".abas button").forEach(b => {
      const ativo = b.dataset.aba === "todas";
      b.classList.toggle("on", ativo);
      b.setAttribute("aria-selected", String(ativo));
    });

    $("busca").value = termo;
    $("uf").value = "";
    carregar();
  });

  $("atalhos").append(botao);
}

// ==========================================
// INTERNET
// ==========================================

window.addEventListener("offline", () => {
  estado("Sem conexão com a internet");
});

window.addEventListener("online", () => {
  if (querTocar) {
    tent = 0;
    idx = 0;
    sessaoPlayer++;
    tocar();
  }

  carregar();
});

// ==========================================
// SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      console.warn("Service Worker não pôde ser registrado.");
    });
  });
}

// ==========================================
// INICIALIZAÇÃO
// ==========================================

$("volume").value = "1";
$("volumeValor").textContent = "100%";

mostrar(atual);
atualizarFavoritas();
renderLista();
carregar();
