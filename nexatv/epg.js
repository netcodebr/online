/* Guia de programação (XMLTV .gz) */
(() => {
  "use strict";
  const URL_EPG = "https://epg.lat/files/br.xml.gz";
  /* Cole aqui o endereço do seu Cloudflare Worker (ver worker-epg.js) */
  const URL_PROXY = "";
  const CHAVE = "nel-epg-v3";
  /* Nome do canal no app -> nomes usados no guia */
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
  /* O "Globo" genérico do guia traz a grade do Rio */
  const FIXOS = { globosp: "São.Paulo/SP..Globo.HD.br", globorj: "Globo.br" };
  const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/^\s*sao paulo\/sp\s*/, "").replace(/&/g, "e").replace(/\+/g, "plus").replace(/\b(fhd|uhd|hd|sd|4k)\b|\.br\b/g, "").replace(/[^a-z0-9]/g, "");
  const texto = t => new DOMParser().parseFromString(t || "", "text/html").documentElement.textContent.trim();
  const data = s => {
    const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/.exec(s || "");
    if (!m) return 0;
    const z = m[7] || "+0000";
    return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}${z.slice(0, 3)}:${z.slice(3)}`);
  };
  const hora = ms => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  const MSG_FALHA =
    "Não foi possível carregar o guia automaticamente. Toque em “Carregar guia manualmente” e escolha o arquivo br.xml.gz.";

  let guia = { nomes: {}, prog: {}, logos: {} };

  /* Lê o XML em partes para não travar celulares com arquivos grandes */
  async function interpretar(blob) {
    const inicio = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    let fluxo = blob.stream();
    if (inicio[0] === 0x1f && inicio[1] === 0x8b) {
      fluxo = fluxo.pipeThrough(new DecompressionStream("gzip"));
    }
    const leitor = fluxo.pipeThrough(new TextDecoderStream()).getReader();
    const novo = { nomes: {}, prog: {}, logos: {} };
    const de = Date.now() - 3 * 36e5, ate = Date.now() + 24 * 36e5;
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
        const attr = n => texto(new RegExp(`\\b${n}="([^"]*)"`).exec(attrs)?.[1]);
        if (tipo === "channel") {
          const id = attr("id");
          const logo = texto(/<icon\s+src="([^"]*)"/.exec(corpo)?.[1]);
          if (logo.startsWith("https://")) novo.logos[id] = logo;
          // o mesmo canal pode aparecer mais de uma vez (SD, HD, São Paulo)
          for (const n of corpo.matchAll(/<display-name[^>]*>([^<]*)</g)) (novo.nomes[norm(texto(n[1]))] ||= []).push(id);
        } else {
          const i = data(attr("start")), f = data(attr("stop"));
          if (f > de && i < ate) {
            (novo.prog[attr("channel")] ||= []).push([i, f, texto(/<title[^>]*>([\s\S]*?)<\/title>/.exec(corpo)?.[1])]);
          }
        }
      }
      resto = resto.slice(fim);
    }
    if (!Object.keys(novo.prog).length) throw new Error("sem programação atual no arquivo");
    Object.values(novo.prog).forEach(l => l.sort((a, b) => a[0] - b[0]));
    return novo;
  }

  function programas(chaves) {
    for (const bruta of chaves.split("|")) {
      const k = norm(bruta);
      if (guia.prog[FIXOS[k]]) return guia.prog[FIXOS[k]];
      for (const n of [k, ...(APELIDOS[k] || []).map(norm)]) {
        // entre as versões do canal, usa a que tem mais programação
        const l = (guia.nomes[n] || []).map(id => guia.prog[id]).filter(Boolean)
          .sort((a, b) => b.length - a.length)[0];
        if (l) return l;
      }
    }
    return [];
  }

  /* Logos: cdn.worldwide-tv.dev */
  const URL_LOGOS = "https://cdn.worldwide-tv.dev/database/countries/br.json";
  let acervo = {};

  function montarAcervo(canais) {
    const mapa = {};
    const comLogo = canais.filter(c => c.logos?.length);
    const guardar = (nome, c) => {
      // o app tem fundo escuro: prefere a versão branca
      const logo = c.logos.find(l => l.variant === "white") || c.logos[0];
      if (norm(nome)) mapa[norm(nome)] ||= logo.url;
    };
    // primeiro os nomes exatos, depois sem o sufixo "Latin America Brazil"
    comLogo.forEach(c => [c.name, ...(c.alt_names || [])].forEach(n => guardar(n, c)));
    comLogo.forEach(c => guardar(c.name.replace(/\s+(latin america brazil|brazil|br)$/i, ""), c));
    return mapa;
  }

  async function carregarAcervo() {
    try {
      const r = await fetch(URL_LOGOS);
      if (!r.ok) throw new Error("HTTP " + r.status);
      acervo = montarAcervo((await r.json()).channels);
      pintar();
    } catch (erro) { console.warn("Logos:", erro); }
  }

  function logoDoGuia(chaves) {
    for (const bruta of chaves.split("|")) {
      const k = norm(bruta);
      for (const n of [k, ...(APELIDOS[k] || []).map(norm)]) {
        if (acervo[n]) return acervo[n];
        const id = [FIXOS[k], ...(guia.nomes[n] || [])].find(x => guia.logos?.[x]);
        if (id) return guia.logos[id];
      }
    }
    return "";
  }

  function trocarLogos() {
    document.querySelectorAll("[data-logo]").forEach(original => {
      const src = logoDoGuia(original.dataset.logo);
      if (!src) return;
      const img = document.createElement("img");
      img.className = "tile-logo-img";
      img.alt = original.dataset.logo.split("|")[1];
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      // se a imagem falhar, volta o logo anterior
      img.onerror = () => img.replaceWith(original);
      delete original.dataset.logo;
      img.src = src;
      original.replaceWith(img);
    });
  }

  function pintar() {
    trocarLogos();
    const agora = Date.now();
    document.querySelectorAll("[data-epg]").forEach(el => {
      const lista = programas(el.dataset.epg).filter(p => p[1] > agora);
      const completo = el.id === "epg-player";
      const itens = lista.slice(0, completo ? 4 : 1);
      const assinatura = itens.map(p => p[0] + p[2] + (p[0] <= agora ? Math.floor(agora / 6e4) : "")).join();
      if (el.dataset.sig === assinatura) return;
      el.dataset.sig = assinatura;
      el.querySelectorAll(":scope > .epg").forEach(x => x.remove());
      itens.forEach(([i, f, titulo]) => {
        const linha = document.createElement("span");
        linha.className = "epg";
        const noAr = i <= agora;
        linha.textContent = `${noAr && !completo ? "Agora" : hora(i)} · ${titulo}`;
        if (noAr) {
          linha.classList.add("epg-agora");
          linha.style.setProperty("--p", `${Math.round((agora - i) / (f - i) * 100)}%`);
        }
        el.appendChild(linha);
      });
    });
  }

  const status = msg => { const el = document.getElementById("epg-status"); if (el) el.textContent = msg; };
  const botaoManual = () => document.getElementById("epg-abrir");

  function mostrarBotaoManual(visivel) {
    const botao = botaoManual();
    if (!botao) return;
    if (visivel) botao.removeAttribute("hidden");
    else botao.setAttribute("hidden", "");
  }

  function aplicar(novo, quando) {
    guia = novo;
    document.querySelectorAll("[data-sig]").forEach(el => delete el.dataset.sig);
    status(`Guia atualizado às ${hora(quando)}.`);
    mostrarBotaoManual(false);
    pintar();
  }

  async function carregar(arquivo) {
    status("Carregando o guia...");
    try {
      let blob = arquivo;
      if (!blob) {
        // tenta o site direto e, se for bloqueado, o intermediário
        for (const endereco of [URL_EPG, URL_PROXY].filter(Boolean)) {
          try {
            const r = await fetch(endereco);
            if (!r.ok) throw new Error("HTTP " + r.status);
            blob = await r.blob();
            break;
          } catch (erro) { console.warn("EPG:", endereco, erro); }
        }
        if (!blob) throw new Error("download bloqueado ou site fora do ar");
      }
      const novo = await interpretar(blob);
      aplicar(novo, Date.now());
      try { localStorage.setItem(CHAVE, JSON.stringify({ quando: Date.now(), guia: novo })); } catch {}
    } catch (e) {
      console.warn("EPG:", e);
      status(MSG_FALHA);
      mostrarBotaoManual(true);
    }
  }

  carregarAcervo();

  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE)); } catch {}
  if (salvo?.guia) aplicar(salvo.guia, salvo.quando);
  if (!salvo || Date.now() - salvo.quando > 6 * 36e5) carregar();

  document.getElementById("epg-file")?.addEventListener("change", e => {
    const arquivo = e.target.files[0];
    // limpa o campo para permitir escolher o mesmo arquivo de novo
    e.target.value = "";
    if (arquivo) carregar(arquivo);
  });

  let espera;
  new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(pintar, 150); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-epg"] });
  setInterval(pintar, 60000);
})();