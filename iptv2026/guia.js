/* Página de programação (XMLTV .gz) */
(() => {
  "use strict";
  const URL_EPG = "https://epg.lat/files/br.xml.gz";
  /* Mesmo endereço do Cloudflare Worker usado no epg.js */
  const URL_PROXY = "";
  const URL_LOGOS = "https://cdn.worldwide-tv.dev/database/countries/br.json";
  const DIAS = 3;
  const HORA = 140;
  const COL = 190;
  const LIMITE_RESULTADOS = 100;
  const TEMPO_TESTE_MS = 8000;
  const TESTES_SIMULTANEOS = 12;
  const VALIDADE_ONLINE_MS = 5 * 6e4;
  const CHAVE_ONLINE = "nel-guia-online";
  const DIA_MS = 864e5;
  const HORA_MS = 36e5;

  /* Mesmos apelidos do epg.js: slug do app -> nomes usados no guia */
  const APELIDOS = {
    globosp: ["TV Globo Sao Paulo"], globorj: ["TV Globo Rio de Janeiro"],
    cartoonnetwork: ["Cartoon Network Live"],
    canaloff: ["Off"],
    discoveryheh: ["Discovery Home & Health"], discoveryid: ["ID", "Investigation Discovery"],
    e: ["E! Entertainment Television"], history: ["History Channel", "The History Channel"],
    record: ["Record TV"], sonychannel: ["Sony"], sonymovies: ["Sony Movies Brazil"],
    universaltv: ["Universal Channel"], warnertv: ["Warner Channel"],
    tvcultura: ["Cultura"], tvgazeta: ["Gazeta"], aparecida: ["TV Aparecida (aberta)"]
  };
  const FIXOS = { globosp: "São.Paulo/SP..Globo.HD.br", globorj: "Globo.br" };

  const $ = id => document.getElementById(id);
  const grade = $("guia-grid");
  const wrap = $("guia-wrap");
  const campoBusca = $("guia-busca");
  const botaoAgora = $("guia-agora-btn");

  const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/^\s*sao paulo\/sp\s*/, "").replace(/&/g, "e").replace(/\+/g, "plus")
    .replace(/\b(fhd|uhd|hd|sd|4k)\b|\.br\b/g, "").replace(/[^a-z0-9]/g, "");
  const limpo = t => String(t || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim();
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const hora = ms => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const data = s => {
    const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/.exec(s || "");
    if (!m) return 0;
    const z = m[7] || "+0000";
    return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}${z.slice(0, 3)}:${z.slice(3)}`);
  };

  let canais = [];
  let progs = {};
  let nomesIds = {};
  let slugPorId = {};
  let acervo = {};
  let onlineSlugs = null;
  let onlineIds = null;
  let mostrarTodos = false;
  let verificando = null;
  let inicioHoje = 0;
  let dia = 0;
  let busca = "";
  let chaveSel = "";
  let modoAgora = false;
  let textoBase = "Carregando a programação...";
  let espera;

  /* Lê o XML em partes para não travar celulares com arquivos grandes */
  async function lerGuia(blob) {
    const inicio = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    let fluxo = blob.stream();
    if (inicio[0] === 0x1f && inicio[1] === 0x8b) {
      fluxo = fluxo.pipeThrough(new DecompressionStream("gzip"));
    }
    const leitor = fluxo.pipeThrough(new TextDecoderStream()).getReader();
    const ate = inicioHoje + DIAS * DIA_MS;
    const nomes = new Map();
    const nomesLocal = {};
    const prog = {};
    const bloco = /<(channel|programme)\b([^>]*)>([\s\S]*?)<\/\1>/g;
    let resto = "";

    for (;;) {
      const { value, done } = await leitor.read();
      if (done) break;
      resto += value;
      let m, fim = 0;
      bloco.lastIndex = 0;
      while ((m = bloco.exec(resto))) {
        fim = bloco.lastIndex;
        const [, tipo, attrs, corpo] = m;
        const attr = n => limpo(new RegExp(`\\b${n}="([^"]*)"`).exec(attrs)?.[1]);
        if (tipo === "channel") {
          const id = attr("id");
          const logo = limpo(/<icon\s+src="([^"]*)"/.exec(corpo)?.[1]);
          const nome = limpo(/<display-name[^>]*>([^<]*)</.exec(corpo)?.[1]);
          nomes.set(id, { id, nome: nome || id, logo: logo.startsWith("https://") ? logo : "" });
          for (const dn of corpo.matchAll(/<display-name[^>]*>([^<]*)</g)) {
            (nomesLocal[norm(limpo(dn[1]))] ||= []).push(id);
          }
        } else {
          const i = data(attr("start"));
          const f = data(attr("stop"));
          if (f > inicioHoje && i < ate) {
            const t = limpo(/<title[^>]*>([\s\S]*?)<\/title>/.exec(corpo)?.[1]);
            (prog[attr("channel")] ||= []).push({
              i,
              f,
              t,
              d: limpo(/<desc[^>]*>([\s\S]*?)<\/desc>/.exec(corpo)?.[1]),
              n: norm(t)
            });
          }
        }
      }
      resto = resto.slice(fim);
    }

    canais = Object.keys(prog).map(id => {
      const c = nomes.get(id) || { id, nome: id, logo: "" };
      return { ...c, n: norm(c.nome) };
    });
    if (!canais.length) throw new Error("sem programação no arquivo");
    canais.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    Object.values(prog).forEach(l => l.sort((a, b) => a.i - b.i));
    progs = prog;
    nomesIds = nomesLocal;
    calcularOnline();
  }

  /* Liga o slug do app ao canal do guia (o de mais programação, se houver várias versões) */
  function idDoSlug(slug) {
    if (FIXOS[slug] && progs[FIXOS[slug]]) return FIXOS[slug];
    const ids = new Set();
    for (const n of [slug, ...(APELIDOS[slug] || [])].map(norm)) {
      (nomesIds[n] || []).forEach(id => { if (progs[id]) ids.add(id); });
    }
    return [...ids].sort((a, b) => progs[b].length - progs[a].length)[0];
  }

  /* Relaciona canais do guia com os do app (slug e lista de online) */
  function calcularOnline() {
    if (!canais.length) return;
    slugPorId = {};
    for (const c of window.CANAIS || []) {
      const id = idDoSlug(c.slug);
      if (id) slugPorId[id] = c.slug;
    }
    if (onlineSlugs) onlineIds = new Set(onlineSlugs.map(idDoSlug).filter(Boolean));
  }

  /* Canais exibidos: só os que responderam no teste */
  function visiveis() {
    if (mostrarTodos) return canais;
    if (!onlineIds) return [];
    return canais.filter(c => onlineIds.has(c.id));
  }

  /* Testa se o endereço do canal responde. Não lê o conteúdo: só espera a resposta inicial */
  async function alcancavel(url) {
    const controle = new AbortController();
    const tempo = setTimeout(() => controle.abort(), TEMPO_TESTE_MS);
    try {
      await fetch(url, { mode: "no-cors", cache: "no-store", signal: controle.signal });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(tempo);
      controle.abort();
    }
  }

  async function verificarCanais(lista) {
    const ok = new Set();
    let proximo = 0;

    const trabalhador = async () => {
      while (proximo < lista.length) {
        const c = lista[proximo++];
        if (await alcancavel(c.url)) ok.add(c.slug);
        verificando.feitos++;
        if (verificando.feitos % 10 === 0) {
          onlineSlugs = [...ok];
          calcularOnline();
          desenhar();
        }
      }
    };

    await Promise.all(Array.from({ length: TESTES_SIMULTANEOS }, trabalhador));
    return [...ok];
  }

  function lerCache() {
    try {
      const c = JSON.parse(localStorage.getItem(CHAVE_ONLINE));
      return c && Date.now() - c.quando < VALIDADE_ONLINE_MS ? c : null;
    } catch { return null; }
  }

  function salvarCache(online) {
    try { localStorage.setItem(CHAVE_ONLINE, JSON.stringify({ quando: Date.now(), online })); } catch {}
  }

  async function carregarOnline() {
    if (verificando) return;
    if (!window.CANAIS?.length) {
      mostrarTodos = true;
      desenhar();
      return;
    }

    const guardado = lerCache();
    if (guardado) {
      onlineSlugs = guardado.online;
      calcularOnline();
      desenhar();
      return;
    }

    verificando = { feitos: 0, total: window.CANAIS.length };
    onlineSlugs = [];
    desenhar();

    const online = await verificarCanais(window.CANAIS);
    verificando = null;
    onlineSlugs = online;
    calcularOnline();
    salvarCache(online);
    desenhar();
  }

  /* Acervo de logos do app (mesma fonte do app) */
  function montarAcervo(lista) {
    const mapa = {};
    const comLogo = lista.filter(c => c.logos?.length);
    const guardar = (nome, c) => {
      const logo = c.logos.find(l => l.variant === "white") || c.logos[0];
      if (norm(nome) && !mapa[norm(nome)]) mapa[norm(nome)] = logo.url;
    };
    comLogo.forEach(c => [c.name, ...(c.alt_names || [])].forEach(n => guardar(n, c)));
    comLogo.forEach(c => guardar(c.name.replace(/\s+(latin america brazil|brazil|br)$/i, ""), c));
    return mapa;
  }

  async function carregarAcervo() {
    try {
      const r = await fetch(URL_LOGOS);
      if (!r.ok) throw new Error("HTTP " + r.status);
      acervo = montarAcervo((await r.json()).channels);
      if (canais.length) desenhar();
    } catch (erro) { console.warn("Logos:", erro); }
  }

  const logoDoCanal = c => c.logo || acervo[norm(c.nome)] || acervo[norm(c.id)] || "";
  const imagemLogo = c => {
    const src = logoDoCanal(c);
    return src ? `<img class="tile-logo-img" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : "";
  };

  const status = msg => { $("guia-status").textContent = msg; };
  const textoStatus = () => {
    if (verificando) return `Verificando canais no ar... ${verificando.feitos}/${verificando.total}`;
    if (onlineIds) return `${visiveis().length} canais no ar · ${textoBase}`;
    return textoBase;
  };
  const rotulo = n => n === 0 ? "Hoje"
    : n === 1 ? "Amanhã"
    : new Date(inicioHoje + n * DIA_MS).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });

  function montarDias() {
    $("guia-dias").innerHTML = Array.from({ length: DIAS }, (_, n) =>
      `<button type="button" class="view-btn${n === dia && !modoAgora ? " active" : ""}" data-dia="${n}">${esc(rotulo(n))}</button>`
    ).join("");
  }

  function atualizarBotaoAgora() {
    botaoAgora.classList.toggle("active", modoAgora);
    botaoAgora.setAttribute("aria-pressed", String(modoAgora));
  }

  /* Para a prévia: trocar o endereço do iframe interrompe o canal */
  function pararPrevia() {
    const f = document.getElementById("previa-frame");
    if (f) f.src = "about:blank";
  }

  function fecharDetalhe() {
    pararPrevia();
    chaveSel = "";
    const det = $("guia-detalhe");
    det.hidden = true;
    det.innerHTML = "";
  }

  /* Posição da linha "agora" na grade do dia exibido */
  const posAgora = () => COL + (Date.now() - (inicioHoje + dia * DIA_MS)) / HORA_MS * HORA;

  function desenhar() {
    if (!canais.length) return;
    const q = norm(busca);
    if (modoAgora) return noAr(q);
    if (q.length >= 2) return resultados(q);

    const lista = visiveis();
    const ini = inicioHoje + dia * DIA_MS;
    const fim = ini + DIA_MS;
    const agora = Date.now();
    const x = ms => (ms - ini) / HORA_MS * HORA;
    let linhas = "";

    for (const c of lista) {
      const blocos = (progs[c.id] || [])
        .filter(p => p.f > ini && p.i < fim)
        .map(p => {
          const esq = x(Math.max(p.i, ini));
          const larg = x(Math.min(p.f, fim)) - esq;
          const noAr = p.i <= agora && agora < p.f;
          const sel = `${c.id}|${p.i}` === chaveSel ? " selecionado" : "";
          return `<button type="button" class="prog${noAr ? " no-ar" : ""}${sel}"
            style="left:${esq}px;width:${Math.max(larg - 2, 24)}px" data-c="${esc(c.id)}" data-i="${p.i}">
            <strong>${esc(p.t || "Sem título")}</strong><span>${hora(p.i)}</span></button>`;
        })
        .join("");

      if (!blocos) continue;

      linhas += `<div class="guia-linha">
        <div class="guia-canal">${imagemLogo(c)}<span>${esc(c.nome)}</span></div>
        <div class="guia-faixa" style="width:${24 * HORA}px">${blocos}</div>
      </div>`;
    }

    const horas = Array.from({ length: 24 }, (_, h) =>
      `<span class="guia-hora" style="left:${h * HORA}px">${String(h).padStart(2, "0")}:00</span>`
    ).join("");

    const linhaAgora = dia === 0 && agora >= ini && agora < fim
      ? `<div class="guia-agora-linha" style="left:${posAgora()}px"></div>`
      : "";

    const vazio = verificando ? "Verificando canais no ar..."
      : onlineIds && !lista.length ? "Nenhum canal online no momento."
      : "Nenhuma programação neste dia.";

    grade.style.width = `${COL + 24 * HORA}px`;
    grade.innerHTML = `
      <div class="guia-head">
        <div class="guia-canal-head">Canal</div>
        <div class="guia-horas" style="width:${24 * HORA}px">${horas}</div>
      </div>
      ${linhas || `<p class="empty-list">${vazio}</p>`}
      ${linhaAgora}`;
    status(textoStatus());
  }

  /* Lista o que está no ar agora nos canais online */
  function noAr(q) {
    const agora = Date.now();
    let html = "";
    let total = 0;

    for (const c of visiveis()) {
      const p = (progs[c.id] || []).find(x => x.i <= agora && agora < x.f);
      if (!p || (q && !c.n.includes(q) && !p.n.includes(q))) continue;
      total++;
      if (total > LIMITE_RESULTADOS) continue;
      const falta = Math.max(1, Math.round((p.f - agora) / 6e4));
      html += `<button type="button" class="zap-item" data-c="${esc(c.id)}" data-i="${p.i}" data-d="0">
        <span class="zap-thumb">${imagemLogo(c)}</span>
        <span class="zap-info">
          <strong>${esc(p.t || "Sem título")}</strong>
          <small>${esc(c.nome)} · até ${hora(p.f)} · faltam ${falta} min</small>
        </span>
      </button>`;
    }

    grade.style.width = "100%";
    grade.innerHTML = html || `<p class="empty-list">Nada no ar agora${q ? ` para “${esc(busca)}”` : ""}.</p>`;
    status(`${total} canal(is) no ar agora${total > LIMITE_RESULTADOS ? `, mostrando ${LIMITE_RESULTADOS}` : ""}`);
  }

  /* Busca por título (ou nome do canal) em todos os dias carregados */
  function resultados(q) {
    const achados = [];
    for (const c of visiveis()) {
      const canalBate = c.n.includes(q);
      for (const p of progs[c.id] || []) {
        if (canalBate || p.n.includes(q)) achados.push({ c, p });
      }
    }
    achados.sort((a, b) => a.p.i - b.p.i);

    const itens = achados.slice(0, LIMITE_RESULTADOS).map(({ c, p }) => {
      const n = Math.max(0, Math.floor((p.i - inicioHoje) / DIA_MS));
      return `<button type="button" class="zap-item" data-c="${esc(c.id)}" data-i="${p.i}" data-d="${n}">
        <span class="zap-thumb">${imagemLogo(c)}</span>
        <span class="zap-info">
          <strong>${esc(p.t || "Sem título")}</strong>
          <small>${esc(c.nome)} · ${esc(rotulo(n))} ${hora(p.i)}</small>
        </span>
      </button>`;
    }).join("");

    grade.style.width = "100%";
    grade.innerHTML = itens || `<p class="empty-list">Nenhum resultado para “${esc(busca)}”.</p>`;
    status(`${achados.length} resultado(s)${achados.length > LIMITE_RESULTADOS ? `, mostrando ${LIMITE_RESULTADOS}` : ""}`);
  }

  function abrirPrograma(id, i) {
    const canal = canais.find(c => c.id === id);
    const p = (progs[id] || []).find(x => x.i === Number(i));
    if (!canal || !p) return;

    chaveSel = `${id}|${i}`;
    desenhar();

    const agora = Date.now();
    const noAr = p.i <= agora && agora < p.f;
    const slug = slugPorId[id];
    const url = window.CANAIS?.find(c => c.slug === slug)?.url;

    const previa = url
      ? `<iframe id="previa-frame" src="${esc(url)}" title="Prévia: ${esc(canal.nome)}"
           allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
           referrerpolicy="no-referrer-when-downgrade"
           style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>`
      : `<p class="previa-msg">Prévia indisponível para este canal.</p>`;

    const det = $("guia-detalhe");
    det.hidden = false;
    det.innerHTML = `
      <div class="previa-grade">
        <div class="previa-video">${previa}</div>
        <div class="previa-info">
          <small>${esc(canal.nome)} · ${noAr ? "NO AR AGORA" : `PROGRAMA ÀS ${hora(p.i)}`}</small>
          <h2>${esc(p.t || "Sem título")}</h2>
          <p>${esc(hora(p.i))} – ${esc(hora(p.f))}${p.d ? ` · ${esc(p.d)}` : ""}</p>
          ${noAr ? "" : "<p>A prévia mostra o canal ao vivo, não este programa.</p>"}
          <div class="previa-acoes">
            ${slug ? `<a class="primary-button" href="./?canal=${encodeURIComponent(slug)}">▶ Assistir no canal</a>` : ""}
            ${url ? `<a class="secondary-button" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir no site ↗</a>` : ""}
            <button type="button" class="secondary-button" id="previa-fechar">Fechar</button>
          </div>
        </div>
      </div>`;

    const bloco = [...grade.querySelectorAll(".prog")]
      .find(b => b.dataset.c === id && b.dataset.i === String(i));
    bloco?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  function irAgora() {
    if (dia !== 0) { wrap.scrollLeft = 0; return; }
    wrap.scrollTo({ left: posAgora() - wrap.clientWidth / 3, behavior: "smooth" });
  }

  async function carregar(arquivo) {
    status("Carregando a programação...");
    try {
      let blob = arquivo;
      if (!blob) {
        for (const endereco of [URL_EPG, URL_PROXY].filter(Boolean)) {
          try {
            const r = await fetch(endereco);
            if (!r.ok) throw new Error("HTTP " + r.status);
            blob = await r.blob();
            break;
          } catch (erro) { console.warn("Guia:", endereco, erro); }
        }
        if (!blob) throw new Error("download bloqueado");
      }
      await lerGuia(blob);
      fecharDetalhe();
      textoBase = `Atualizado às ${hora(Date.now())}`;
      desenhar();
      irAgora();
      $("guia-abrir").hidden = true;
    } catch (erro) {
      console.warn("Guia:", erro);
      status("Não foi possível carregar a programação automaticamente.");
      $("guia-abrir").hidden = false;
    }
  }

  botaoAgora.addEventListener("click", () => {
    modoAgora = !modoAgora;
    fecharDetalhe();
    atualizarBotaoAgora();
    montarDias();
    desenhar();
    if (!modoAgora) irAgora();
  });

  $("guia-dias").addEventListener("click", e => {
    const b = e.target.closest("[data-dia]");
    if (!b) return;
    dia = Number(b.dataset.dia);
    modoAgora = false;
    fecharDetalhe();
    atualizarBotaoAgora();
    montarDias();
    desenhar();
    irAgora();
  });

  campoBusca.addEventListener("input", e => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      busca = e.target.value;
      desenhar();
    }, 150);
  });

  /* Clique no programa da grade, em um resultado da busca ou em "no ar agora" */
  grade.addEventListener("click", e => {
    const item = e.target.closest("[data-c][data-i]");
    if (!item) return;
    if (item.dataset.d !== undefined) {
      dia = Number(item.dataset.d);
      modoAgora = false;
      busca = "";
      campoBusca.value = "";
      atualizarBotaoAgora();
      montarDias();
    }
    abrirPrograma(item.dataset.c, item.dataset.i);
  });

  /* Botão "Fechar" da prévia */
  $("guia-detalhe").addEventListener("click", e => {
    if (e.target.id !== "previa-fechar") return;
    fecharDetalhe();
    desenhar();
  });

  /* Remove a imagem se o logo não carregar; o nome do canal continua visível */
  grade.addEventListener("error", e => {
    if (e.target.tagName === "IMG") e.target.remove();
  }, true);

  $("guia-file").addEventListener("change", e => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (arquivo) carregar(arquivo);
  });

  /* A cada minuto: atualiza "no ar agora" ou só move a linha "agora" */
  setInterval(() => {
    if (modoAgora) return desenhar();
    const linha = grade.querySelector(".guia-agora-linha");
    if (linha && norm(busca).length < 2) linha.style.left = `${posAgora()}px`;
  }, 60000);

  /* Reconfere quais canais estão no ar a cada 5 minutos */
  setInterval(carregarOnline, VALIDADE_ONLINE_MS);

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  inicioHoje = hoje.getTime();
  montarDias();

  carregarAcervo();
  carregarOnline();
  carregar();
})();