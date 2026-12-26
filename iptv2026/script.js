(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const canais = Array.isArray(window.CANAIS)
    ? window.CANAIS
    : [];

  const channelList = $("channel-list");
  const categoryList = $("category-list");
  const searchInput = $("search-input");
  const channelCount = $("channel-count");
  const pageHeading = $("page-heading");

  const netflixRows = $("netflix-rows");
  const catalogSection = $("catalog-section");
  const viewRowsBtn = $("view-rows-btn");
  const viewGridBtn = $("view-grid-btn");

  const heroBillboard = $("hero-billboard");
  const heroLogoWrap = $("hero-logo-wrap");
  const heroTitle = $("hero-title");
  const heroCategory = $("hero-category");
  const heroDesc = $("hero-desc");
  const heroPlayButton = $("hero-play-button");
  const heroFavButton = $("hero-fav-button");
  const heroNextButton = $("hero-next-button");
  const heroPreviewList = $("hero-preview-list");

  const playerSection = $("player-section");
  const currentLogoBadge = $("current-logo-badge");
  const currentTitle = $("current-title");
  const currentCategory = $("current-category");
  const playerSlot = $("player-slot");
  const playerStatus = $("player-status");
  const favoriteButton = $("favorite-button");
  const prevChannelButton = $("prev-channel-button");
  const nextChannelButton = $("next-channel-button");
  const theaterButton = $("theater-button");
  const fullscreenButton = $("fullscreen-button");
  const closePlayerButton = $("close-player-button");
  const zapList = $("zap-list");
  const zapCount = $("zap-count");

  const playlistSelector = $("playlist-selector");
  const playlistFile = $("playlist-file");
  const playlistUrl = $("playlist-url");
  const playlistText = $("playlist-text");
  const playlistSearch = $("playlist-search");
  const playlistList = $("playlist-list");
  const playlistCount = $("playlist-count");
  const importStatus = $("import-status");

  const playlistCurrentTitle = $("playlist-current-title");
  const m3uVideo = $("m3u-video");
  const m3uPlayerSlot = $("m3u-player-slot");
  const m3uPlayerStatus = $("m3u-player-status");
  const m3uFullscreen = $("m3u-fullscreen");
  const directStreamUrl = $("direct-stream-url");

  const STORAGE_FAVORITOS = "nel-favoritos";
  const STORAGE_RECENTES = "nel-recentes";
  const STORAGE_PLAYLISTS = "nel-playlists";

  const MSG_HTTP =
    "Endereço http:// em página https:// — o navegador costuma bloquear. Use uma versão https do link.";

  let abaAtual = "canais";
  let categoriaAtual = "Todos";
  let modoVisualizacao = "rows";
  let modoCinema = false;
  let canalAtual = null;
  let indiceHero = 0;
  let svgCounter = 0;

  let playlists = [];
  let playlistSelecionada = null;
  let playlistAtual = [];
  let canalPlaylistAtual = null;

  let hlsInstance = null;
  let instalacaoPendente = null;

  const favoritos = carregarFavoritos();
  let recentes = carregarRecentes();

  /* Link "Abrir em nova aba" dentro da barra do player */
  const linkExterno = criarElemento("a", "secondary-button", "↗ Abrir em nova aba");
  linkExterno.target = "_blank";
  linkExterno.rel = "noopener noreferrer";
  linkExterno.title = "Abrir o canal em outra aba";
  linkExterno.hidden = true;
  document.querySelector("#player-section .player-toolbar")?.prepend(linkExterno);

  /* =====================================
     GERADOR DE LOGOS ORIGINAIS (SVG FIEL)
  ===================================== */

  function svgEl(markup) {
    const template = document.createElement("template");
    template.innerHTML = markup.trim();
    return template.content.firstElementChild;
  }

  function gerarMarcaLimpa(texto, corPrincipal, corDestaque = "#ffffff", sub = "") {
    const wrap = svgEl(
      `<svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg" role="img"></svg>`
    );

    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", "110");
    t.setAttribute("y", sub ? "38" : "46");
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("fill", corPrincipal);
    t.setAttribute("font-family", "Inter, Arial, sans-serif");
    t.setAttribute("font-weight", "900");
    t.setAttribute("font-size", texto.length > 13 ? "20" : texto.length > 9 ? "24" : "30");
    t.setAttribute("letter-spacing", "-0.4");
    t.textContent = texto;
    wrap.appendChild(t);

    if (sub) {
      const s = document.createElementNS("http://www.w3.org/2000/svg", "text");
      s.setAttribute("x", "110");
      s.setAttribute("y", "56");
      s.setAttribute("text-anchor", "middle");
      s.setAttribute("fill", corDestaque);
      s.setAttribute("font-family", "Inter, Arial, sans-serif");
      s.setAttribute("font-weight", "800");
      s.setAttribute("font-size", "11");
      s.setAttribute("letter-spacing", "2.4");
      s.textContent = sub;
      wrap.appendChild(s);
    }

    return wrap;
  }

  function criarLogoCanal(canal) {
    const el = montarLogoCanal(canal);
    // marca o logo para o epg.js trocar pela imagem que vem no guia
    if (!(canal.logo && validarEndereco(canal.logo))) {
      el.dataset.logo = `${canal.slug || ""}|${canal.nome || ""}`;
    }
    return el;
  }

  function montarLogoCanal(canal) {
    const slug = (canal.slug || "").toLowerCase();
    const nome = canal.nome || "TV";

    if (canal.logo && validarEndereco(canal.logo)) {
      const img = document.createElement("img");
      img.className = "tile-logo-img";
      img.src = canal.logo;
      img.alt = nome;
      img.loading = "lazy";
      img.onerror = () => img.replaceWith(criarLogoVetorial(slug, nome, canal.categoria));
      return img;
    }

    return criarLogoVetorial(slug, nome, canal.categoria);
  }

  function criarLogoVetorial(slug, nome, categoria) {
    const uid = "g" + (++svgCounter);

    // TV GLOBO
    if (slug === "globosp" || slug === "globorj" || nome.toLowerCase().includes("globo hd")) {
      const reg = slug === "globorj" ? "RJ" : slug === "globosp" ? "SP" : "HD";
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ff2667"/>
              <stop offset="48%" stop-color="#ffb800"/>
              <stop offset="100%" stop-color="#00b4ff"/>
            </linearGradient>
          </defs>
          <circle cx="42" cy="37" r="24" fill="url(#${uid})"/>
          <rect x="27" y="25" width="30" height="24" rx="8" fill="#ffffff"/>
          <circle cx="42" cy="37" r="7.5" fill="#182238"/>
          <text x="76" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="25">tvglobo</text>
          <text x="184" y="45" fill="#9fb4d8" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="13">${reg}</text>
        </svg>
      `);
    }

    // SBT / SBT NEWS
    if (slug === "sbt" || slug === "sbtnews") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="48" cy="37" rx="30" ry="24" fill="#004ea8" stroke="#ffffff" stroke-width="2.5"/>
          <path d="M22 25h52" stroke="#ff3030" stroke-width="4"/>
          <path d="M20 33h56" stroke="#ffd400" stroke-width="4"/>
          <path d="M20 41h56" stroke="#00c853" stroke-width="4"/>
          <path d="M22 49h52" stroke="#00a8ff" stroke-width="4"/>
          <ellipse cx="48" cy="37" rx="22" ry="13" fill="#003882"/>
          <text x="48" y="43" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="19" letter-spacing="1">sbt</text>
          <text x="90" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="24">${slug === "sbtnews" ? "NEWS" : "SBT"}</text>
        </svg>
      `);
    }

    // BAND / BANDNEWS / BANDSPORTS
    if (slug === "band" || slug === "bandnews" || slug === "bandsports") {
      const sub = slug === "bandnews" ? "NEWS" : slug === "bandsports" ? "SPORTS" : "";
      const c1 = slug === "bandnews" ? "#e50914" : slug === "bandsports" ? "#00a651" : "#00a651";
      const c2 = slug === "bandnews" ? "#ffffff" : "#ffd400";
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="46" cy="37" rx="30" ry="19" fill="none" stroke="${c1}" stroke-width="4.5"/>
          <ellipse cx="46" cy="37" rx="21" ry="12" fill="none" stroke="${c2}" stroke-width="3.5"/>
          <ellipse cx="46" cy="37" rx="11" ry="6" fill="#e50914"/>
          <text x="88" y="${sub ? 36 : 45}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="25">BAND</text>
          ${sub ? `<text x="88" y="54" fill="${c2}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="13" letter-spacing="1.6">${sub}</text>` : ""}
        </svg>
      `);
    }

    // RECORD / RECORD NEWS
    if (slug === "record" || slug === "recordnews") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38b6ff"/>
              <stop offset="100%" stop-color="#004aad"/>
            </linearGradient>
          </defs>
          <circle cx="42" cy="37" r="22" fill="url(#${uid})" stroke="#d9ebff" stroke-width="2"/>
          <ellipse cx="42" cy="37" rx="25" ry="8" fill="none" stroke="#ffffff" stroke-width="2.4" transform="rotate(-24 42 37)"/>
          <ellipse cx="42" cy="37" rx="25" ry="8" fill="none" stroke="#85d2ff" stroke-width="1.8" transform="rotate(24 42 37)"/>
          <text x="76" y="${slug === "recordnews" ? 36 : 44}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="23">RECORD</text>
          ${slug === "recordnews" ? `<text x="76" y="54" fill="#ff4249" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="13" letter-spacing="1.6">NEWS</text>` : ""}
        </svg>
      `);
    }

    // REDETV!
    if (slug === "redetv") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <text x="94" y="46" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="26" letter-spacing="-0.6">REDETV</text>
          <path d="M161 15l12 3-7 27h-9z" fill="#00b7ff"/>
          <circle cx="160" cy="53" r="5" fill="#ff2e3b"/>
        </svg>
      `);
    }

    // TV CULTURA
    if (slug === "tvcultura") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <rect x="33" y="13" width="12" height="12" rx="2" fill="#00b4ff"/>
          <rect x="33" y="45" width="12" height="12" rx="2" fill="#ff3366"/>
          <rect x="17" y="29" width="12" height="12" rx="2" fill="#ffb800"/>
          <rect x="49" y="29" width="12" height="12" rx="2" fill="#2ee59d"/>
          <text x="74" y="44" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="23" letter-spacing="0.4">CULTURA</text>
        </svg>
      `);
    }

    // TV BRASIL
    if (slug === "tvbrasil") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M22 46c12-22 30-26 42-10-10-6-22-3-32 10z" fill="#00a859"/>
          <path d="M28 50c12-18 28-20 38-6-10-4-20-1-28 8z" fill="#ffd400"/>
          <text x="76" y="44" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="23">TV Brasil</text>
        </svg>
      `);
    }

    // FUTURA
    if (slug === "futura") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <polygon points="24,20 48,14 48,54 24,48" fill="#ff6b00"/>
          <polygon points="36,24 58,18 58,56 36,50" fill="#0095ff" opacity="0.88"/>
          <text x="72" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="24" letter-spacing="1">FUTURA</text>
        </svg>
      `);
    }

    // TV APARECIDA
    if (slug === "aparecida") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M36 14v44M20 32h32" stroke="#f7c948" stroke-width="5" stroke-linecap="round"/>
          <circle cx="36" cy="32" r="18" fill="none" stroke="#3b9aff" stroke-width="2.5"/>
          <text x="68" y="34" fill="#9bc9ff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="11" letter-spacing="2">TV</text>
          <text x="68" y="52" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="20">APARECIDA</text>
        </svg>
      `);
    }

    // CAZÉTV
    if (slug.startsWith("cazetv")) {
      const num = slug.replace("cazetv", "");
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <polygon points="24,54 38,16 56,16 42,54" fill="#ffd400"/>
          <text x="128" y="46" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="26" font-style="italic">CAZÉ<tspan fill="#ffd400">TV</tspan>${num ? " " + num : ""}</text>
        </svg>
      `);
    }

    // ESPN
    if (slug.startsWith("espn")) {
      const num = slug.replace("espn", "");
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <rect x="18" y="16" width="184" height="42" rx="5" fill="#d90416"/>
          <line x1="18" y1="28" x2="202" y2="28" stroke="#141414" stroke-width="2.5"/>
          <text x="110" y="48" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="29" font-style="italic" letter-spacing="1.8">ESPN${num ? " " + num : ""}</text>
        </svg>
      `);
    }

    // SPORTV
    if (slug.startsWith("sportv")) {
      const num = slug.replace("sportv", "");
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 46L34 18h14L32 46z" fill="#29c76f"/>
          <text x="122" y="46" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="27">spor<tspan fill="#29c76f">tv</tspan>${num ? " " + num : ""}</text>
        </svg>
      `);
    }

    // PREMIERE
    if (slug.startsWith("premiere")) {
      const num = slug === "premiereclubes" ? "CLUBES" : slug.replace("premiere", "");
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <polygon points="34,14 40,26 53,28 43,37 46,50 34,43 22,50 25,37 15,28 28,26" fill="#00c853"/>
          <text x="134" y="38" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="22" letter-spacing="0.8">PREMIERE</text>
          <text x="134" y="54" text-anchor="middle" fill="#76ffad" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="11" letter-spacing="2">${num}</text>
        </svg>
      `);
    }

    // COMBATE
    if (slug === "combate") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <polygon points="24,18 44,18 54,37 44,56 24,56 14,37" fill="#e50914"/>
          <path d="M27 28l10 9-10 9" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
          <text x="134" y="45" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="23" font-style="italic" letter-spacing="1">COMBATE</text>
        </svg>
      `);
    }

    // GE TV
    if (slug === "getv") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="52" cy="37" r="22" fill="#06aa48"/>
          <text x="52" y="45" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="24">ge</text>
          <text x="110" y="46" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="26">TV</text>
        </svg>
      `);
    }

    // HBO
    if (slug.startsWith("hbo")) {
      const sub = slug === "hbo" ? "" : slug.replace("hbo", "").toUpperCase();
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <text x="92" y="${sub ? 42 : 49}" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="38" letter-spacing="1">HB</text>
          <circle cx="152" cy="${sub ? 29 : 36}" r="14" fill="none" stroke="#ffffff" stroke-width="7"/>
          <circle cx="152" cy="${sub ? 29 : 36}" r="4.5" fill="#ffffff"/>
          ${sub ? `<text x="110" y="61" text-anchor="middle" fill="#b794ff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="11" letter-spacing="2.5">${sub}</text>` : ""}
        </svg>
      `);
    }

    // WARNER TV (ESCUDO WB)
    if (slug === "warnertv") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 16c10-5 24-5 34 0v23c0 12-17 21-17 21S24 51 24 39z" fill="#0038a8" stroke="#ffd400" stroke-width="3"/>
          <text x="41" y="43" text-anchor="middle" fill="#ffd400" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="16">WB</text>
          <text x="72" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="22">WARNER TV</text>
        </svg>
      `);
    }

    // TELECINE
    if (slug.startsWith("telecine")) {
      const sub = slug.replace("telecine", "").toUpperCase();
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="18" width="180" height="4" rx="2" fill="#e50914"/>
          <text x="110" y="44" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="24" letter-spacing="2">TELECINE</text>
          <text x="110" y="60" text-anchor="middle" fill="#ff5c72" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="11" letter-spacing="2.6">${sub}</text>
        </svg>
      `);
    }

    // TNT
    if (slug.startsWith("tnt")) {
      const sub = slug === "tnt" ? "" : slug.replace("tnt", "").toUpperCase();
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="${sub ? 50 : 110}" cy="37" r="24" fill="#e50914" stroke="#ffffff" stroke-width="2.5"/>
          <text x="${sub ? 50 : 110}" y="44" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="20">TNT</text>
          ${sub ? `<text x="86" y="44" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="18" letter-spacing="1">${sub}</text>` : ""}
        </svg>
      `);
    }

    // AXN
    if (slug === "axn") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <polygon points="154,18 178,18 190,38 166,38" fill="#e50914"/>
          <polygon points="166,38 190,38 178,56 154,56" fill="#99000a"/>
          <text x="90" y="48" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="38" letter-spacing="3">AXN</text>
        </svg>
      `);
    }

    // SONY CHANNEL / MOVIES
    if (slug === "sonychannel" || slug === "sonymovies") {
      const sub = slug === "sonymovies" ? "MOVIES" : "CHANNEL";
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <text x="110" y="39" text-anchor="middle" fill="#ffffff" font-family="Georgia, serif" font-weight="700" font-size="31" letter-spacing="3">SONY</text>
          <text x="110" y="57" text-anchor="middle" fill="${slug === "sonymovies" ? "#ff4d57" : "#b8c7e0"}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="12" letter-spacing="3">${sub}</text>
        </svg>
      `);
    }

    // UNIVERSAL TV / STUDIO UNIVERSAL
    if (slug === "universaltv" || slug === "studiouniversal") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="44" cy="37" r="21" fill="none" stroke="#45a6ff" stroke-width="2.5"/>
          <ellipse cx="44" cy="37" rx="21" ry="8" fill="none" stroke="#ffffff" stroke-width="2"/>
          <ellipse cx="44" cy="37" rx="9" ry="21" fill="none" stroke="#45a6ff" stroke-width="1.8"/>
          <text x="76" y="${slug === "studiouniversal" ? 36 : 44}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="${slug === "studiouniversal" ? 17 : 20}" letter-spacing="0.8">${slug === "studiouniversal" ? "STUDIO" : "UNIVERSAL"}</text>
          <text x="76" y="${slug === "studiouniversal" ? 54 : 58}" fill="#45a6ff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="12" letter-spacing="2">${slug === "studiouniversal" ? "UNIVERSAL" : "TV"}</text>
        </svg>
      `);
    }

    // PARAMOUNT+
    if (slug.startsWith("paramountplus")) {
      const num = slug.replace("paramountplus", "");
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M22 52L42 18l20 34z" fill="#0077ff"/>
          <path d="M31 20a18 18 0 0 1 22 0" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-dasharray="3 3"/>
          <text x="136" y="44" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="19">Paramount<tspan fill="#3898ff">+</tspan>${num ? " " + num : ""}</text>
        </svg>
      `);
    }

    // CNN BRASIL
    if (slug === "cnnbrasil") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <text x="110" y="45" text-anchor="middle" fill="#e50914" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="38" letter-spacing="-1">CNN</text>
          <text x="110" y="60" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="11" letter-spacing="4">BRASIL</text>
        </svg>
      `);
    }

    // GLOBONEWS
    if (slug === "globonews") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="16" width="180" height="42" rx="6" fill="#99000f"/>
          <circle cx="38" cy="37" r="7" fill="#ffffff"/>
          <text x="120" y="44" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="22">GloboNews</text>
        </svg>
      `);
    }

    // CARTOON NETWORK
    if (slug === "cartoonnetwork") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <rect x="52" y="13" width="54" height="48" fill="#000000" stroke="#ffffff" stroke-width="2.5"/>
          <rect x="114" y="13" width="54" height="48" fill="#ffffff"/>
          <text x="79" y="48" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="30">C</text>
          <text x="141" y="48" text-anchor="middle" fill="#000000" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="30">N</text>
        </svg>
      `);
    }

    // DISCOVERY FAMILY
    if (slug.startsWith("discovery")) {
      const subMap = {
        discoverychannel: ["", "#3ca0ff"],
        discoverykids: ["KIDS", "#ffd400"],
        discoveryid: ["ID", "#ff3b3f"],
        discoveryheh: ["H&H", "#ff66b2"],
        discoveryturbo: ["TURBO", "#ff6b00"],
        discoveryscience: ["SCIENCE", "#56ccf2"],
        discoverytheater: ["THEATER", "#e0c078"],
        discoveryworld: ["WORLD", "#48e0c2"]
      };
      const [sub, cor] = subMap[slug] || ["", "#3ca0ff"];
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="32" cy="37" r="14" fill="${cor}"/>
          <path d="M22 37h20M32 23v28" stroke="#141414" stroke-width="1.6" opacity="0.6"/>
          <text x="54" y="${sub ? 39 : 44}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="24">Discovery</text>
          ${sub ? `<text x="54" y="56" fill="${cor}" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="13" letter-spacing="2.2">${sub}</text>` : ""}
        </svg>
      `);
    }

    // HISTORY / HISTORY 2
    if (slug === "history" || slug === "history2") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M28 14h12v18h18V14h12v44H58V40H40v18H28z" fill="#f5c542"/>
          <rect x="24" y="56" width="50" height="5" fill="#e50914"/>
          <text x="86" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="22" letter-spacing="1">${slug === "history2" ? "HISTORY 2" : "HISTORY"}</text>
        </svg>
      `);
    }

    // ANIMAL PLANET
    if (slug === "animalplanet") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="38" cy="37" r="18" fill="#18a558"/>
          <text x="66" y="34" fill="#36e083" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="18" letter-spacing="1">ANIMAL</text>
          <text x="66" y="53" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="18" letter-spacing="1">PLANET</text>
        </svg>
      `);
    }

    // DREAMWORKS
    if (slug === "dreamworks") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M44 16a20 20 0 1 0 18 29A15 15 0 1 1 44 16z" fill="#70c4ff"/>
          <text x="72" y="44" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="20">DreamWorks</text>
        </svg>
      `);
    }

    // GLOOB / GLOOBINHO
    if (slug === "gloob" || slug === "gloobinho") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="36" cy="37" r="18" fill="${slug === "gloobinho" ? "#9b5de5" : "#ff5400"}"/>
          <circle cx="42" cy="31" r="6" fill="#ffd400"/>
          <text x="64" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="26">${slug}</text>
        </svg>
      `);
    }

    // MULTISHOW
    if (slug === "multishow") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 50L26 22l12 18 12-18 8 28" fill="none" stroke="#ff1e7a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          <text x="68" y="45" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="22" letter-spacing="0.5">MULTISHOW</text>
        </svg>
      `);
    }

    // GNT
    if (slug === "gnt") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <circle cx="62" cy="37" r="18" fill="#ff4d5a"/>
          <text x="122" y="48" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="34" letter-spacing="2">GNT</text>
        </svg>
      `);
    }

    // CANAL BRASIL
    if (slug === "canal-brasil") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="20" width="26" height="34" rx="4" fill="#009c3b"/>
          <polygon points="33,24 43,37 33,50 23,37" fill="#ffdf00"/>
          <text x="58" y="44" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="21">CANAL BRASIL</text>
        </svg>
      `);
    }

    // CANAL OFF
    if (slug === "canaloff") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <path d="M22 46c12-16 26-16 38 0" fill="none" stroke="#00c2ff" stroke-width="5" stroke-linecap="round"/>
          <text x="132" y="47" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="27">CANAL <tspan fill="#00c2ff">OFF</tspan></text>
        </svg>
      `);
    }

    // BIS
    if (slug === "bis") {
      return svgEl(`
        <svg class="brand-svg" viewBox="0 0 220 74" xmlns="http://www.w3.org/2000/svg">
          <polygon points="48,16 74,56 22,56" fill="none" stroke="#a855f7" stroke-width="4"/>
          <text x="128" y="48" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-weight="900" font-size="34" letter-spacing="3">BIS</text>
        </svg>
      `);
    }

    // OUTRAS MARCAS CONHECIDAS COM CORES OFICIAIS LIMPAS
    const marcas = {
      amc: ["AMC", "#f5c518", "#ffffff", "MOVIES"],
      ae: ["A&E", "#ffffff", "#a3a3a3", "ENTERTAINMENT"],
      space: ["SPACE", "#63d2ff", "#ffffff", "FILMES"],
      cinemax: ["CINEMAX", "#ffb400", "#ffffff", ""],
      megapix: ["MEGAPIX", "#c07cff", "#ffffff", ""],
      studiouniversal: ["STUDIO", "#ffffff", "#45a6ff", "UNIVERSAL"],
      usa: ["USA", "#ffffff", "#ff3b47", "NETWORK"],
      lifetime: ["Lifetime", "#ff7ac3", "#ffffff", ""],
      bandnews: ["BandNews", "#ffffff", "#ff3b3f", "JORNALISMO"],
      jpnews: ["JOVEM PAN", "#ffffff", "#ff3b3f", "NEWS"],
      nsports: ["N SPORTS", "#48a9ff", "#ffffff", ""],
      xsports: ["XSPORTS", "#00e5ff", "#ffffff", ""],
      cartoonito: ["Cartoonito", "#54c5ff", "#ffd400", "KIDS"],
      tooncast: ["TOONCAST", "#ffd400", "#ffffff", ""],
      tvratimbum: ["RÁ TIM BUM", "#2ee59d", "#ffd400", "TV"],
      foodnetwork: ["Food Network", "#ff7043", "#ffffff", ""],
      hgtv: ["HGTV", "#44bba4", "#ffffff", "CASA & ESTILO"],
      tlc: ["TLC", "#ff477e", "#ffffff", ""],
      e: ["E!", "#ffffff", "#ff3b47", "ENTERTAINMENT"],
      adultswim: ["[adult swim]", "#ffffff", "#9e9e9e", ""],
      fashiontv: ["f tv", "#ffffff", "#d4af37", "FASHION"],
      arte1: ["ARTE 1", "#f3c677", "#ffffff", "CULTURA"],
      curta: ["CURTA!", "#ffb703", "#ffffff", ""],
      tvnovotempo: ["NOVO TEMPO", "#f4a261", "#ffffff", "TV"],
      tvgazeta: ["GAZETA", "#ffffff", "#4ea8de", "TV"]
    };

    if (marcas[slug]) {
      const [txt, cor1, cor2, sub] = marcas[slug];
      return gerarMarcaLimpa(txt, cor1, cor2, sub);
    }

    return gerarMarcaLimpa(
      nome.length > 15 ? nome.slice(0, 14) + "…" : nome,
      "#ffffff",
      "#9e9e9e",
      categoria || ""
    );
  }

  /* =====================================
     UTILITÁRIOS
  ===================================== */

  function gerarId() {
    if (window.crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "nel-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  }

  function validarEndereco(endereco) {
    try {
      const url = new URL(endereco);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }

  /* true quando a página é https e o endereço é http: o navegador bloqueia */
  function conteudoBloqueadoPorProtocolo(endereco) {
    return location.protocol === "https:" && /^http:\/\//i.test(endereco);
  }

  function debounce(fn, ms) {
    let temporizador;
    return (...argumentos) => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => fn(...argumentos), ms);
    };
  }

  function normalizarTexto(valor) {
    return String(valor || "")
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
  }

  function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  }

  /* =====================================
     FAVORITOS E RECENTES
  ===================================== */

  function carregarFavoritos() {
    try {
      return new Set(JSON.parse(localStorage.getItem(STORAGE_FAVORITOS) || "[]"));
    } catch {
      return new Set();
    }
  }

  function salvarFavoritos() {
    try {
      localStorage.setItem(STORAGE_FAVORITOS, JSON.stringify([...favoritos]));
    } catch (erro) {
      console.warn("Não foi possível salvar favoritos:", erro);
    }
  }

  function carregarRecentes() {
    try {
      const lista = JSON.parse(localStorage.getItem(STORAGE_RECENTES) || "[]");
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [];
    }
  }

  function registrarRecente(canalId) {
    recentes = [canalId, ...recentes.filter(id => id !== canalId)].slice(0, 12);
    try {
      localStorage.setItem(STORAGE_RECENTES, JSON.stringify(recentes));
    } catch {
      // Ignora erro de quota
    }
  }

  /* =====================================
     HERO BILLBOARD + DESTAQUES RÁPIDOS
  ===================================== */

  function listaDestaquesHero() {
    const slugsDestaque = [
      "globosp", "cazetv", "espn", "hbo", "telecinepremium", "sbt", "sportv", "cnnbrasil"
    ];

    const selecionados = slugsDestaque
      .map(slug => canais.find(c => c.slug === slug))
      .filter(Boolean);

    return selecionados.length ? selecionados : canais.slice(0, 8);
  }

  function canalDoHero() {
    const lista = listaDestaquesHero();
    if (!lista.length) return null;
    return lista[indiceHero % lista.length];
  }

  function atualizarHero() {
    const canal = canalDoHero();

    if (!canal) {
      heroBillboard.hidden = true;
      return;
    }

    heroBillboard.hidden = !playerSection.hidden;
    heroTitle.textContent = canal.nome;
    heroCategory.textContent = canal.categoria || "TV";
    heroDesc.textContent =
      `Assista a ${canal.nome} ao vivo na categoria ${canal.categoria || "TV"}. Use a lista rápida ao lado ou navegue pelas fileiras abaixo.`;

    heroLogoWrap.innerHTML = "";
    heroLogoWrap.appendChild(criarLogoCanal(canal));

    const estaFavoritado = favoritos.has(canal.id);
    heroFavButton.innerHTML = "";
    heroFavButton.append(
      criarElemento("span", "", estaFavoritado ? "✓" : "+"),
      criarElemento("span", "", estaFavoritado ? "Na Minha Lista" : "Minha Lista")
    );

    heroPreviewList.innerHTML = "";
    const destaques = listaDestaquesHero().slice(0, 4);
    destaques.forEach(item => {
      const mini = criarElemento("button", "hero-mini-card");
      mini.type = "button";
      mini.setAttribute("aria-label", `Assistir ${item.nome}`);
      mini.appendChild(criarLogoCanal(item));
      mini.appendChild(criarElemento("span", "", item.nome));
      mini.addEventListener("click", () => abrirCanal(item));
      heroPreviewList.appendChild(mini);
    });
  }

  heroPlayButton.addEventListener("click", () => {
    const canal = canalDoHero();
    if (canal) abrirCanal(canal);
  });

  heroFavButton.addEventListener("click", () => {
    const canal = canalDoHero();
    if (!canal) return;
    alternarFavorito(canal.id);
    atualizarHero();
  });

  heroNextButton.addEventListener("click", () => {
    indiceHero++;
    atualizarHero();
  });

  /* =====================================
     NAVEGAÇÃO ENTRE ABAS
  ===================================== */

  function ativarAba(aba) {
    abaAtual = aba;

    document.querySelectorAll(".nav-button").forEach(item => {
      item.classList.toggle("active", item.dataset.tab === aba);
    });

    $("tab-canais").classList.toggle("active", aba !== "m3u");
    $("tab-m3u").classList.toggle("active", aba === "m3u");

    if (aba === "favoritos") {
      selecionarCategoria("Favoritos");
    } else if (aba === "canais" && categoriaAtual === "Favoritos") {
      selecionarCategoria("Todos");
    }

    searchInput.placeholder = aba === "m3u"
      ? "Buscar na playlist..."
      : "Buscar canal, gênero ou playlist...";
  }

  document.querySelectorAll(".nav-button").forEach(botao => {
    botao.addEventListener("click", () => {
      ativarAba(botao.dataset.tab);
    });
  });

  $("brand-home").addEventListener("click", evento => {
    evento.preventDefault();
    ativarAba("canais");
    selecionarCategoria("Todos");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* =====================================
     MODO DE VISUALIZAÇÃO (FILEIRAS / GRADE)
  ===================================== */

  function atualizarBotoesVisualizacao() {
    viewRowsBtn.classList.toggle("active", modoVisualizacao === "rows");
    viewGridBtn.classList.toggle("active", modoVisualizacao === "grid");
    viewRowsBtn.setAttribute("aria-pressed", String(modoVisualizacao === "rows"));
    viewGridBtn.setAttribute("aria-pressed", String(modoVisualizacao === "grid"));
  }

  viewRowsBtn.addEventListener("click", () => {
    modoVisualizacao = "rows";
    atualizarBotoesVisualizacao();
    renderizarCanais();
  });

  viewGridBtn.addEventListener("click", () => {
    modoVisualizacao = "grid";
    atualizarBotoesVisualizacao();
    renderizarCanais();
  });

  /* =====================================
     CARDS E FILEIRAS NETFLIX
  ===================================== */

  function criarCardCanal(canal, comBarraProgresso = false) {
    const card = criarElemento("button", "nf-card");
    card.type = "button";
    card.dataset.cat = canal.categoria || "Outros";
    card.setAttribute("aria-label", `${canal.nome}, ${canal.categoria || "TV"}`);
    card.classList.toggle("selected", canalAtual?.id === canal.id);

    const top = criarElemento("div", "nf-card-top");
    top.appendChild(criarElemento("span", "nf-card-n", "N"));

    if (favoritos.has(canal.id)) {
      top.appendChild(criarElemento("span", "nf-card-star", "✓"));
    }

    const center = criarElemento("div", "nf-card-center");
    center.appendChild(criarLogoCanal(canal));

    const bottom = criarElemento("div", "nf-card-bottom");
    bottom.append(
      criarElemento("span", "nf-card-name", canal.nome),
      criarElemento("span", "nf-card-cat", canal.categoria || "TV")
    );

    bottom.dataset.epg = `${canal.slug || ""}|${canal.nome}`;
    card.append(top, center, bottom);

    if (comBarraProgresso) {
      card.appendChild(criarElemento("span", "nf-progress-bar"));
    }

    card.addEventListener("click", () => {
      abrirCanal(canal);
    });

    return card;
  }

  function criarFileiraNetflix(titulo, listaCanais, opcoes = {}) {
    if (!listaCanais.length) return null;

    const row = criarElemento("section", "nf-row");

    const header = criarElemento("div", "nf-row-header");
    header.appendChild(criarElemento("h2", "nf-row-title", titulo));

    if (opcoes.categoriaFiltro) {
      const verTudo = criarElemento("button", "nf-row-more", "Ver grade ›");
      verTudo.type = "button";
      verTudo.addEventListener("click", () => {
        selecionarCategoria(opcoes.categoriaFiltro);
      });
      header.appendChild(verTudo);
    }

    const viewport = criarElemento("div", "nf-row-viewport");
    const track = criarElemento("div", "nf-row-track");

    const fragmento = document.createDocumentFragment();
    listaCanais.forEach(canal => {
      fragmento.appendChild(criarCardCanal(canal, Boolean(opcoes.progresso)));
    });
    track.appendChild(fragmento);

    const btnLeft = criarElemento("button", "row-arrow left", "‹");
    btnLeft.type = "button";
    btnLeft.setAttribute("aria-label", "Rolar para esquerda");
    btnLeft.addEventListener("click", () => {
      track.scrollBy({ left: -track.clientWidth * 0.85, behavior: "smooth" });
    });

    const btnRight = criarElemento("button", "row-arrow right", "›");
    btnRight.type = "button";
    btnRight.setAttribute("aria-label", "Rolar para direita");
    btnRight.addEventListener("click", () => {
      track.scrollBy({ left: track.clientWidth * 0.85, behavior: "smooth" });
    });

    viewport.append(btnLeft, track, btnRight);
    row.append(header, viewport);
    return row;
  }

  function renderizarFileirasNetflix() {
    const rolagem = {};
    netflixRows.querySelectorAll(".nf-row").forEach(r => {
      rolagem[r.querySelector(".nf-row-title").textContent] = r.querySelector(".nf-row-track").scrollLeft;
    });
    netflixRows.innerHTML = "";

    const canaisRecentes = recentes
      .map(id => canais.find(c => c.id === id))
      .filter(Boolean);

    if (canaisRecentes.length) {
      const filaRecentes = criarFileiraNetflix(
        "Continuar assistindo",
        canaisRecentes,
        { progresso: true }
      );
      if (filaRecentes) netflixRows.appendChild(filaRecentes);
    }

    const canaisFavoritos = canais.filter(c => favoritos.has(c.id));
    if (canaisFavoritos.length) {
      const filaFav = criarFileiraNetflix("Minha Lista", canaisFavoritos, {
        categoriaFiltro: "Favoritos"
      });
      if (filaFav) netflixRows.appendChild(filaFav);
    }

    const ordemCategorias = [
      "TV Aberta",
      "Esportes",
      "Filmes & Séries",
      "Notícias",
      "Infantil",
      "Documentários",
      "Variedades",
      "Outros"
    ];

    ordemCategorias.forEach(cat => {
      const grupo = canais.filter(c => c.categoria === cat);
      if (!grupo.length) return;

      const fila = criarFileiraNetflix(cat, grupo, {
        categoriaFiltro: cat
      });
      if (fila) netflixRows.appendChild(fila);
    });

    netflixRows.querySelectorAll(".nf-row").forEach(r => {
      r.querySelector(".nf-row-track").scrollLeft = rolagem[r.querySelector(".nf-row-title").textContent] || 0;
    });
  }

  /* =====================================
     ZAP DOCK (TROCA RÁPIDA)
  ===================================== */

  function renderizarZapDock() {
    if (playerSection.hidden) return;

    const lista = canaisFiltrados();
    zapList.innerHTML = "";
    zapCount.textContent = String(lista.length);

    const fragmento = document.createDocumentFragment();
    lista.forEach(canal => {
      const item = criarElemento("button", "zap-item");
      item.type = "button";
      item.setAttribute("aria-label", `Trocar para ${canal.nome}`);
      item.classList.toggle("selected", canalAtual?.id === canal.id);

      const thumb = criarElemento("span", "zap-thumb");
      thumb.appendChild(criarLogoCanal(canal));

      const info = criarElemento("span", "zap-info");
      info.append(
        criarElemento("strong", "", canal.nome),
        criarElemento("small", "", canal.categoria || "TV")
      );

      info.dataset.epg = `${canal.slug || ""}|${canal.nome}`;
      item.append(thumb, info);
      item.addEventListener("click", () => abrirCanal(canal));
      fragmento.appendChild(item);
    });
    zapList.appendChild(fragmento);
  }

  /* =====================================
     CANAIS E FILTROS
  ===================================== */

  function criarCategorias() {
    const categorias = [
      ...new Set(canais.map(c => c.categoria || "Outros"))
    ].sort((a, b) => a.localeCompare(b, "pt-BR"));

    categoryList.innerHTML = "";

    categorias.forEach(categoria => {
      const botao = criarElemento("button", "category-button", categoria);
      botao.type = "button";
      botao.dataset.category = categoria;

      botao.addEventListener("click", () => {
        selecionarCategoria(categoria);
      });

      categoryList.appendChild(botao);
    });
  }

  function selecionarCategoria(categoria) {
    categoriaAtual = categoria;

    document.querySelectorAll("#category-pills .category-button").forEach(botao => {
      botao.classList.toggle("active", botao.dataset.category === categoria);
    });

    pageHeading.textContent =
      categoria === "Todos"
        ? "Todos os canais"
        : categoria === "Favoritos"
          ? "Minha Lista"
          : categoria;

    renderizarCanais();
    renderizarZapDock();
  }

  function canaisFiltrados() {
    const termo = normalizarTexto(searchInput.value);

    return canais.filter(canal => {
      const categoriaOk =
        categoriaAtual === "Todos" ||
        (categoriaAtual === "Favoritos" && favoritos.has(canal.id)) ||
        canal.categoria === categoriaAtual;

      const textoOk =
        !termo ||
        normalizarTexto(`${canal.nome} ${canal.categoria}`).includes(termo);

      return categoriaOk && textoOk;
    });
  }

  function renderizarCanais() {
    const termo = normalizarTexto(searchInput.value);
    const usarFileiras =
      modoVisualizacao === "rows" &&
      categoriaAtual === "Todos" &&
      !termo;

    if (usarFileiras) {
      netflixRows.hidden = false;
      catalogSection.hidden = true;
      renderizarFileirasNetflix();
      return;
    }

    netflixRows.hidden = true;
    catalogSection.hidden = false;

    const lista = canaisFiltrados();
    channelList.innerHTML = "";
    channelCount.textContent = String(lista.length);

    if (!lista.length) {
      const vazio = criarElemento(
        "p",
        "empty-list",
        canais.length
          ? "Nenhum canal encontrado para este filtro."
          : "Nenhum canal cadastrado."
      );
      channelList.appendChild(vazio);
      return;
    }

    const fragmento = document.createDocumentFragment();
    lista.forEach(canal => {
      fragmento.appendChild(criarCardCanal(canal));
    });
    channelList.appendChild(fragmento);
  }

  /* Busca com espera de 150 ms para não redesenhar a cada tecla */
  const atualizarBuscaCanais = debounce(() => {
    renderizarCanais();
    renderizarZapDock();
  }, 150);

  function mostrarErro(mensagem) {
    playerSlot.innerHTML = "";

    const erro = criarElemento("div", "player-placeholder error-state");
    erro.append(
      criarElemento("div", "play-symbol", "!"),
      criarElemento("h3", "", "Não foi possível carregar"),
      criarElemento("p", "", mensagem)
    );

    playerSlot.appendChild(erro);
    playerStatus.textContent = "Endereço indisponível";
    fullscreenButton.disabled = true;
  }

  function atualizarLinkExterno(endereco) {
    linkExterno.href = endereco;
    linkExterno.hidden = !validarEndereco(endereco);
  }

  function abrirCanal(canal) {
    canalAtual = canal;
    registrarRecente(canal.id);

    heroBillboard.hidden = true;
    playerSection.hidden = false;

    currentLogoBadge.innerHTML = "";
    currentLogoBadge.appendChild(criarLogoCanal(canal));
    currentTitle.textContent = canal.nome || "Canal";
    currentCategory.textContent = canal.categoria || "TV";
    $("epg-player").dataset.epg = `${canal.slug || ""}|${canal.nome}`;
    favoriteButton.disabled = false;

    atualizarBotaoFavorito();
    atualizarNavegacaoCanal();
    atualizarLinkExterno(canal.url);
    renderizarCanais();
    renderizarZapDock();

    playerSection.scrollIntoView({ behavior: "smooth", block: "nearest" });

    if (!validarEndereco(canal.url)) {
      mostrarErro("Confira o endereço cadastrado em links.js.");
      return;
    }

    if (conteudoBloqueadoPorProtocolo(canal.url)) {
      mostrarErro(MSG_HTTP);
      return;
    }

    playerSlot.innerHTML = "";

    const iframe = document.createElement("iframe");
    iframe.src = canal.url;
    iframe.title = canal.nome || "Canal de TV";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "no-referrer-when-downgrade";
    iframe.loading = "eager";

    /* Sites podem recusar exibição dentro de iframe (X-Frame-Options / CSP).
       Nesse caso o navegador mostra tela preta sem avisar o app, então o
       aviso sempre aponta para o botão "Abrir em nova aba". */
    iframe.addEventListener("load", () => {
      playerStatus.textContent =
        "Página carregada. Se a tela estiver preta, o site bloqueia a exibição aqui: use “Abrir em nova aba”.";
    });

    iframe.addEventListener("error", () => {
      playerStatus.textContent = "Erro ao carregar a página. Tente “Abrir em nova aba”.";
    });

    playerSlot.appendChild(iframe);

    playerStatus.textContent = "Conectando...";
    fullscreenButton.disabled = false;
  }

  function atualizarNavegacaoCanal() {
    const lista = canaisFiltrados();
    const desabilitar = lista.length < 2;
    prevChannelButton.disabled = desabilitar;
    nextChannelButton.disabled = desabilitar;
  }

  function trocarCanalRelativo(direcao) {
    const lista = canaisFiltrados();
    if (!lista.length) return;

    const indiceAtual = canalAtual
      ? lista.findIndex(c => c.id === canalAtual.id)
      : -1;

    const proximoIndice = indiceAtual === -1
      ? 0
      : (indiceAtual + direcao + lista.length) % lista.length;

    abrirCanal(lista[proximoIndice]);
  }

  prevChannelButton.addEventListener("click", () => trocarCanalRelativo(-1));
  nextChannelButton.addEventListener("click", () => trocarCanalRelativo(1));

  theaterButton.addEventListener("click", () => {
    modoCinema = !modoCinema;
    playerSection.classList.toggle("theater-mode", modoCinema);
    theaterButton.classList.toggle("active", modoCinema);
    theaterButton.setAttribute("aria-pressed", String(modoCinema));
  });

  function fecharPlayer() {
    playerSlot.innerHTML = "";
    playerSection.hidden = true;
    canalAtual = null;
    linkExterno.hidden = true;
    atualizarHero();
    renderizarCanais();
  }

  closePlayerButton.addEventListener("click", fecharPlayer);

  function alternarFavorito(canalId) {
    if (favoritos.has(canalId)) {
      favoritos.delete(canalId);
    } else {
      favoritos.add(canalId);
    }

    salvarFavoritos();
    atualizarBotaoFavorito();
    renderizarCanais();
  }

  function atualizarBotaoFavorito() {
    if (!canalAtual) return;

    const ativo = favoritos.has(canalAtual.id);
    favoriteButton.textContent = ativo ? "✓" : "+";
    favoriteButton.classList.toggle("is-favorite", ativo);
    favoriteButton.title = ativo
      ? "Remover da Minha Lista"
      : "Adicionar à Minha Lista";
    favoriteButton.setAttribute("aria-label", favoriteButton.title);
    favoriteButton.setAttribute("aria-pressed", String(ativo));
  }

  favoriteButton.addEventListener("click", () => {
    if (!canalAtual) return;
    alternarFavorito(canalAtual.id);
    atualizarHero();
  });

  async function alternarTelaCheia() {
    const alvo = abaAtual === "m3u"
      ? m3uPlayerSlot
      : (playerSlot.querySelector("iframe") || playerSlot);

    try {
      if (!document.fullscreenElement) {
        await alvo.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      playerStatus.textContent = "Tela cheia não permitida.";
    }
  }

  fullscreenButton.addEventListener("click", alternarTelaCheia);

  searchInput.addEventListener("input", () => {
    if (abaAtual === "m3u") {
      playlistSearch.value = searchInput.value;
      renderizarPlaylist();
    } else {
      atualizarBuscaCanais();
    }
  });

  document.querySelectorAll(
    '.category-button[data-category="Todos"], ' +
    '.category-button[data-category="Favoritos"]'
  ).forEach(botao => {
    botao.addEventListener("click", () => {
      selecionarCategoria(botao.dataset.category);
    });
  });

  document.addEventListener("keydown", evento => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (abaAtual !== "m3u" && !playerSection.hidden) {
      if (evento.key === "ArrowLeft") {
        evento.preventDefault();
        trocarCanalRelativo(-1);
      } else if (evento.key === "ArrowRight") {
        evento.preventDefault();
        trocarCanalRelativo(1);
      } else if (evento.key === "Escape") {
        fecharPlayer();
      } else if (evento.key.toLowerCase() === "f") {
        alternarTelaCheia();
      }
    }
  });

  /* =====================================
     ABAS INTERNAS DO IMPORTADOR M3U
  ===================================== */

  document.querySelectorAll(".import-tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const alvo = btn.dataset.importTab;

      document.querySelectorAll(".import-tab-btn").forEach(b => {
        b.classList.toggle("active", b === btn);
      });

      document.querySelectorAll(".import-tab-panel").forEach(painel => {
        const ativo = painel.dataset.importPanel === alvo;
        painel.classList.toggle("active", ativo);
        painel.hidden = !ativo;
      });
    });
  });

  /* =====================================
     INTERPRETADOR M3U
  ===================================== */

  function obterAtributo(linha, atributo) {
    const regex = new RegExp(atributo + '="([^"]*)"', "i");
    return linha.match(regex)?.[1] || "";
  }

  function interpretarM3U(conteudo, urlBase = "") {
    const linhas = String(conteudo || "")
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .map(linha => linha.trim());

    const resultado = [];
    let dadosAtuais = null;

    for (const linha of linhas) {
      if (!linha) continue;

      if (linha.startsWith("#EXTINF:")) {
        const virgula = linha.indexOf(",");
        const informacoes = virgula >= 0 ? linha.substring(0, virgula) : linha;
        const nome = virgula >= 0
          ? linha.substring(virgula + 1).trim()
          : "Canal sem nome";

        dadosAtuais = {
          nome: nome || "Canal sem nome",
          grupo: obterAtributo(informacoes, "group-title") || "Outros",
          logo: obterAtributo(informacoes, "tvg-logo"),
          id: obterAtributo(informacoes, "tvg-id")
        };

        continue;
      }

      if (linha.startsWith("#")) continue;
      if (!validarEndereco(linha) && !urlBase) continue;

      try {
        const endereco = urlBase ? new URL(linha, urlBase).href : linha;
        if (!validarEndereco(endereco)) continue;

        const dados = dadosAtuais || {
          nome: "Canal " + (resultado.length + 1),
          grupo: "Outros",
          logo: "",
          id: ""
        };

        resultado.push({
          ...dados,
          url: endereco,
          chave: "m3u-" + gerarId() + "-" + resultado.length
        });
      } catch {
        // Ignora endereços inválidos.
      }

      dadosAtuais = null;
    }

    return resultado;
  }

  /* =====================================
     ARMAZENAMENTO DAS PLAYLISTS
  ===================================== */

  function carregarPlaylistsSalvas() {
    try {
      const dados = JSON.parse(localStorage.getItem(STORAGE_PLAYLISTS) || "[]");
      return Array.isArray(dados) ? dados : [];
    } catch {
      return [];
    }
  }

  function salvarPlaylists() {
    try {
      localStorage.setItem(
        STORAGE_PLAYLISTS,
        JSON.stringify(
          playlists
            .filter(lista => lista.origem === "importada")
            .map(lista => ({
              id: lista.id,
              nome: lista.nome,
              descricao: lista.descricao || "",
              conteudo: lista.conteudo,
              urlBase: lista.urlBase || "",
              origem: "importada"
            }))
        )
      );
      return true;
    } catch (erro) {
      console.warn("Erro ao salvar playlists:", erro);
      return false;
    }
  }

  function adicionarPlaylist(nome, conteudo, origem, urlBase = "") {
    const canaisImportados = interpretarM3U(conteudo, urlBase);

    if (!canaisImportados.length) {
      importStatus.textContent =
        "Nenhum canal válido encontrado. Confira o conteúdo M3U.";
      return;
    }

    const playlist = {
      id: gerarId(),
      nome: nome || "Minha playlist",
      descricao: "",
      conteudo,
      urlBase,
      origem: "importada",
      canais: canaisImportados
    };

    playlists.push(playlist);
    const salvo = salvarPlaylists();

    renderizarSeletorPlaylists();
    selecionarPlaylist(playlist.id);

    importStatus.textContent = salvo
      ? `${canaisImportados.length} canais importados. Playlist salva no navegador.`
      : `${canaisImportados.length} canais importados, mas não foi possível salvar permanentemente.`;
  }

  function carregarPlaylistsIniciais() {
    const cadastradas = Array.isArray(window.PLAYLISTS_M3U)
      ? window.PLAYLISTS_M3U
      : [];

    const salvas = carregarPlaylistsSalvas();
    playlists = [];

    cadastradas.forEach((item, indice) => {
      if (!item || !item.conteudo) return;
      const conteudo = String(item.conteudo);
      const canaisImportados = interpretarM3U(conteudo);
      if (!canaisImportados.length) return;

      playlists.push({
        id: item.id || "links-" + indice,
        nome: item.nome || "Playlist " + (indice + 1),
        descricao: item.descricao || "",
        conteudo,
        origem: "links.js",
        canais: canaisImportados
      });
    });

    salvas.forEach(item => {
      if (!item || !item.conteudo) return;
      const canaisImportados = interpretarM3U(item.conteudo, item.urlBase || "");
      if (!canaisImportados.length) return;

      playlists.push({
        ...item,
        origem: "importada",
        canais: canaisImportados
      });
    });

    renderizarSeletorPlaylists();

    if (playlists.length) {
      selecionarPlaylist(playlists[0].id);
      importStatus.textContent = `${playlists.length} playlist(s) disponível(is).`;
    } else {
      playlistAtual = [];
      renderizarPlaylist();
      importStatus.textContent =
        "Importe um arquivo, URL ou conteúdo M3U para começar.";
    }
  }

  function renderizarSeletorPlaylists() {
    playlistSelector.innerHTML = "";

    if (!playlists.length) {
      playlistSelector.hidden = true;
      return;
    }

    playlistSelector.hidden = false;
    playlistSelector.appendChild(
      criarElemento("span", "playlist-selector-label", "PLAYLISTS:")
    );

    playlists.forEach(playlist => {
      const linha = criarElemento("div", "playlist-source-row");

      const botao = criarElemento(
        "button",
        "category-button playlist-source",
        "📡 " + playlist.nome
      );

      botao.type = "button";
      botao.classList.toggle("active", playlistSelecionada === playlist.id);
      botao.title = playlist.descricao || playlist.nome;
      botao.addEventListener("click", () => selecionarPlaylist(playlist.id));

      linha.appendChild(botao);

      if (playlist.origem === "importada") {
        const remover = criarElemento("button", "playlist-remove", "×");
        remover.type = "button";
        remover.title = "Excluir playlist";
        remover.setAttribute("aria-label", `Excluir playlist ${playlist.nome}`);
        remover.addEventListener("click", () => removerPlaylist(playlist.id));
        linha.appendChild(remover);
      }

      playlistSelector.appendChild(linha);
    });
  }

  function selecionarPlaylist(id) {
    const playlist = playlists.find(item => item.id === id);
    if (!playlist) return;

    playlistSelecionada = id;
    playlistAtual = playlist.canais || [];
    limitePlaylist = 200;
    playlistSearch.value = "";

    renderizarSeletorPlaylists();
    renderizarPlaylist();

    importStatus.textContent =
      `${playlist.nome}: ${playlistAtual.length} canais disponíveis.`;
  }

  function removerPlaylist(id) {
    const playlist = playlists.find(item => item.id === id);
    if (!playlist || playlist.origem !== "importada") return;

    const confirmar = window.confirm(
      `Deseja excluir a playlist "${playlist.nome}"?`
    );

    if (!confirmar) return;

    playlists = playlists.filter(item => item.id !== id);
    salvarPlaylists();

    if (playlistSelecionada === id) {
      playlistSelecionada = null;
      playlistAtual = [];

      if (playlists.length) {
        selecionarPlaylist(playlists[0].id);
      } else {
        renderizarPlaylist();
      }
    }

    renderizarSeletorPlaylists();
    importStatus.textContent = "Playlist excluída.";
  }

  playlistFile.addEventListener("change", async () => {
    const arquivo = playlistFile.files[0];
    if (!arquivo) return;

    try {
      importStatus.textContent = "Lendo arquivo...";
      const conteudo = await arquivo.text();
      adicionarPlaylist(arquivo.name, conteudo, "arquivo");
    } catch (erro) {
      importStatus.textContent = "Erro ao ler o arquivo: " + erro.message;
    }

    playlistFile.value = "";
  });

  $("load-url-button").addEventListener("click", async () => {
    const endereco = playlistUrl.value.trim();

    if (!validarEndereco(endereco)) {
      importStatus.textContent = "Informe uma URL HTTP ou HTTPS válida.";
      return;
    }

    importStatus.textContent = "Baixando playlist...";

    try {
      const resposta = await fetch(endereco, { method: "GET" });
      if (!resposta.ok) throw new Error("HTTP " + resposta.status);

      const conteudo = await resposta.text();
      adicionarPlaylist(
        "Playlist — " + new URL(endereco).hostname,
        conteudo,
        "url",
        endereco
      );
    } catch (erro) {
      importStatus.textContent =
        "Não foi possível importar. O servidor pode bloquear CORS ou exigir autorização. " +
        erro.message;
    }
  });

  $("load-text-button").addEventListener("click", () => {
    const conteudo = playlistText.value.trim();

    if (!conteudo) {
      importStatus.textContent = "Cole o conteúdo de uma playlist.";
      return;
    }

    adicionarPlaylist(
      "Playlist colada — " + new Date().toLocaleDateString("pt-BR"),
      conteudo,
      "texto"
    );
  });

  /* =====================================
     LISTAGEM DOS CANAIS M3U
  ===================================== */

  function slugAproximado(nome) {
    return normalizarTexto(nome)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "");
  }

  let limitePlaylist = 200;

  function renderizarPlaylist() {
    const termo = normalizarTexto(playlistSearch.value);

    const filtrados = playlistAtual.filter(canal => {
      return (
        normalizarTexto(canal.nome).includes(termo) ||
        normalizarTexto(canal.grupo).includes(termo)
      );
    });

    playlistList.innerHTML = "";
    playlistCount.textContent = String(playlistAtual.length);

    if (!filtrados.length) {
      const vazio = criarElemento(
        "p",
        "empty-list",
        playlistAtual.length
          ? "Nenhum canal encontrado."
          : "Selecione ou importe uma playlist."
      );
      playlistList.appendChild(vazio);
      return;
    }

    const fragmento = document.createDocumentFragment();

    filtrados.slice(0, limitePlaylist).forEach(canal => {
      const card = criarElemento("button", "nf-card");
      card.type = "button";
      card.dataset.cat = canal.grupo || "Outros";
      card.setAttribute("aria-label", `${canal.nome}, ${canal.grupo}`);
      card.classList.toggle("selected", canalPlaylistAtual?.chave === canal.chave);

      const top = criarElemento("div", "nf-card-top");
      top.appendChild(criarElemento("span", "nf-card-n", "N"));

      const center = criarElemento("div", "nf-card-center");
      center.appendChild(
        criarLogoCanal({
          slug: slugAproximado(canal.nome),
          nome: canal.nome,
          categoria: canal.grupo,
          logo: canal.logo
        })
      );

      const bottom = criarElemento("div", "nf-card-bottom");
      bottom.append(
        criarElemento("span", "nf-card-name", canal.nome),
        criarElemento("span", "nf-card-cat", canal.grupo)
      );

      bottom.dataset.epg = `${canal.id || ""}|${canal.nome}`;
      card.append(top, center, bottom);

      card.addEventListener("click", () => {
        reproduzirM3U(canal);
      });

      fragmento.appendChild(card);
    });

    playlistList.appendChild(fragmento);

    if (filtrados.length > limitePlaylist) {
      const mais = criarElemento("button", "secondary-button", "Mostrar mais canais");
      mais.type = "button";
      mais.addEventListener("click", () => { limitePlaylist += 200; renderizarPlaylist(); });
      playlistList.appendChild(mais);
    }
  }

  playlistSearch.addEventListener("input", debounce(renderizarPlaylist, 150));

  /* =====================================
     PLAYER M3U8 / HLS
  ===================================== */

  function destruirHLS() {
    if (hlsInstance) {
      hlsInstance.destroy();
      hlsInstance = null;
    }
  }

  function limparPlayerM3U() {
    destruirHLS();
    m3uVideo.pause();
    m3uVideo.onerror = null;
    m3uVideo.onplaying = null;
    m3uVideo.onwaiting = null;
    m3uVideo.onpause = null;
    m3uVideo.removeAttribute("src");
    m3uVideo.load();
  }

  function mostrarPlaceholderM3U(titulo, mensagem) {
    let placeholder = m3uPlayerSlot.querySelector(".m3u-placeholder");

    if (!placeholder) {
      placeholder = criarElemento("div", "player-placeholder m3u-placeholder");
      m3uPlayerSlot.insertBefore(placeholder, m3uVideo);
    }

    placeholder.innerHTML = "";
    placeholder.append(
      criarElemento("div", "play-symbol", "!"),
      criarElemento("h3", "", titulo),
      criarElemento("p", "", mensagem)
    );

    placeholder.hidden = false;
    m3uVideo.hidden = true;
  }

  function reproduzirM3U(canal) {
    reproduzirEndereco(canal.url, canal.nome, canal.chave);
    renderizarPlaylist();
    m3uPlayerSlot.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function reproduzirEndereco(endereco, nome, chave = "direto") {
    if (!validarEndereco(endereco)) {
      m3uPlayerStatus.textContent = "Endereço inválido.";
      return;
    }

    limparPlayerM3U();

    const bloqueadoHttp = conteudoBloqueadoPorProtocolo(endereco);

    playlistCurrentTitle.textContent = nome;
    canalPlaylistAtual = { nome, url: endereco, chave };

    const basePlaceholder = m3uPlayerSlot.querySelector(".player-placeholder");
    if (basePlaceholder) basePlaceholder.hidden = true;

    const erroPlaceholder = m3uPlayerSlot.querySelector(".m3u-placeholder");
    if (erroPlaceholder) erroPlaceholder.hidden = true;

    m3uVideo.hidden = false;
    m3uFullscreen.disabled = false;
    m3uPlayerStatus.textContent = bloqueadoHttp ? MSG_HTTP : "Conectando...";

    const mensagemFalha = () => bloqueadoHttp
      ? MSG_HTTP
      : "Falha na reprodução. Confira o endereço, o formato e as permissões do servidor.";

    m3uVideo.onerror = () => {
      m3uPlayerStatus.textContent = mensagemFalha();
    };

    m3uVideo.onplaying = () => {
      m3uPlayerStatus.textContent = "Reproduzindo transmissão.";
    };

    m3uVideo.onwaiting = () => {
      m3uPlayerStatus.textContent = "Carregando transmissão...";
    };

    m3uVideo.onpause = () => {
      if (!m3uVideo.ended) {
        m3uPlayerStatus.textContent = "Transmissão pausada.";
      }
    };

    const suporteNativo = m3uVideo.canPlayType("application/vnd.apple.mpegurl");

    if ((suporteNativo && !(window.Hls && Hls.isSupported())) || /\.mp4(\?|$)/i.test(endereco)) {
      m3uVideo.src = endereco;
      m3uVideo.play().catch(() => {
        m3uPlayerStatus.textContent = "Transmissão carregada. Pressione Play.";
      });
      return;
    }

    if (window.Hls && Hls.isSupported()) {
      const instancia = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30
      });

      hlsInstance = instancia;
      let tentativas = 0;
      instancia.loadSource(endereco);
      instancia.attachMedia(m3uVideo);

      instancia.on(Hls.Events.MANIFEST_PARSED, () => {
        m3uVideo.play().catch(() => {
          m3uPlayerStatus.textContent = "Transmissão carregada. Pressione Play.";
        });
      });

      instancia.on(Hls.Events.ERROR, (event, data) => {
        if (!data.fatal) return;

        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && ++tentativas <= 3) {
          m3uPlayerStatus.textContent = bloqueadoHttp
            ? MSG_HTTP
            : "Erro de rede. Confira a conexão, o endereço e as permissões CORS.";
          instancia.startLoad();
          return;
        }

        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          m3uPlayerStatus.textContent =
            "Erro de mídia. Tentando recuperar a transmissão...";
          instancia.recoverMediaError();
          return;
        }

        m3uPlayerStatus.textContent = mensagemFalha();
        instancia.destroy();

        if (hlsInstance === instancia) {
          hlsInstance = null;
        }
      });

      return;
    }

    mostrarPlaceholderM3U(
      "Formato não suportado",
      "Este navegador não possui suporte compatível para esta transmissão HLS."
    );
    m3uPlayerStatus.textContent = "HLS indisponível neste navegador.";
  }

  $("direct-stream-button").addEventListener("click", () => {
    const endereco = directStreamUrl.value.trim();

    if (!validarEndereco(endereco)) {
      m3uPlayerStatus.textContent = "Informe um endereço HTTP ou HTTPS válido.";
      return;
    }

    reproduzirEndereco(endereco, "Transmissão direta");
  });

  directStreamUrl.addEventListener("keydown", evento => {
    if (evento.key === "Enter") {
      $("direct-stream-button").click();
    }
  });

  m3uFullscreen.addEventListener("click", alternarTelaCheia);

  /* =====================================
     INSTALAÇÃO PWA E SERVICE WORKER
  ===================================== */

  const botaoInstalar = $("install-app-button");

  window.addEventListener("beforeinstallprompt", evento => {
    evento.preventDefault();
    instalacaoPendente = evento;
    if (botaoInstalar) botaoInstalar.hidden = false;
  });

  if (botaoInstalar) {
    botaoInstalar.addEventListener("click", async () => {
      if (!instalacaoPendente) return;
      instalacaoPendente.prompt();
      await instalacaoPendente.userChoice;
      instalacaoPendente = null;
      botaoInstalar.hidden = true;
    });
  }

  window.addEventListener("appinstalled", () => {
    instalacaoPendente = null;
    if (botaoInstalar) botaoInstalar.hidden = true;
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js")
        .catch(erro => console.error("Erro ao registrar PWA:", erro));
    });
  }

  /* =====================================
     ROTULOS DE ACESSIBILIDADE
  ===================================== */

  [
    [prevChannelButton, "Canal anterior"],
    [nextChannelButton, "Próximo canal"],
    [theaterButton, "Modo cinema"],
    [fullscreenButton, "Tela cheia"],
    [closePlayerButton, "Fechar player"],
    [heroNextButton, "Próximo destaque"],
    [m3uFullscreen, "Tela cheia do player M3U"],
    [searchInput, "Buscar canal"],
    [playlistSearch, "Filtrar na playlist"],
    [favoriteButton, "Adicionar à Minha Lista"]
  ].forEach(([elemento, rotulo]) => elemento.setAttribute("aria-label", rotulo));

  theaterButton.setAttribute("aria-pressed", "false");

  /* =====================================
     INICIALIZAÇÃO
  ===================================== */

  criarCategorias();
  atualizarHero();
  atualizarBotoesVisualizacao();
  selecionarCategoria("Todos");
  carregarPlaylistsIniciais();

})();