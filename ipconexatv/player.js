
"use strict";

/* =========================================================
   NEXA TV - PLAYER
   Versão otimizada para estabilidade de reprodução
   HLS + MPEG-TS + mídia direta + playlist M3U
========================================================= */

const CONFIG = {
  ITENS_POR_PAGINA: 100,
  TIMEOUT_PLAYLIST: 60000,
  TIMEOUT_PLAYBACK: 45000,

  // Buffer HLS
  HLS_BUFFER_INICIAL: 45,
  HLS_BUFFER_MAXIMO: 120,
  HLS_BUFFER_ANTERIOR: 30,

  // Buffer MPEG-TS
  MPEGTS_BUFFER_INICIAL: 512 * 1024,

  // Diagnóstico
  ATIVAR_LOGS: true
};

/* =========================================================
   ELEMENTOS
========================================================= */

const elements = {
  video: document.getElementById("video"),
  videoContainer: document.getElementById("videoContainer"),
  playlistUrl: document.getElementById("playlistUrl"),
  playlistFile: document.getElementById("playlistFile"),
  connectButton: document.getElementById("connectButton"),
  playlistStatus: document.getElementById("playlistStatus"),
  playlistMessage: document.getElementById("playlistMessage"),
  searchInput: document.getElementById("searchInput"),
  categoryFilter: document.getElementById("categoryFilter"),
  channelList: document.getElementById("channelList"),
  channelCount: document.getElementById("channelCount"),
  visibleCount: document.getElementById("visibleCount"),
  loadMoreButton: document.getElementById("loadMoreButton"),
  nowPlaying: document.getElementById("nowPlaying"),
  streamType: document.getElementById("streamType"),
  playbackStatus: document.getElementById("playbackStatus"),
  playerError: document.getElementById("playerError"),
  playerPlaceholder: document.getElementById("playerPlaceholder"),
  loadingOverlay: document.getElementById("loadingOverlay"),
  loadingText: document.getElementById("loadingText"),
  fullscreenButton: document.getElementById("fullscreenButton")
};

/* =========================================================
   ESTADO
========================================================= */

let playlist = [];
let filteredPlaylist = [];
let visibleItems = CONFIG.ITENS_POR_PAGINA;

let hlsInstance = null;
let mpegtsInstance = null;

let currentChannel = null;
let playbackSession = 0;

let playbackTimeout = null;
let playlistAbortController = null;

let lastBufferLog = 0;

/* =========================================================
   DIAGNÓSTICO
========================================================= */

function log(...args) {
  if (CONFIG.ATIVAR_LOGS) {
    console.log("[NEXA TV]", ...args);
  }
}

function logError(...args) {
  console.error("[NEXA TV]", ...args);
}

/* =========================================================
   UTILITÁRIOS
========================================================= */

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[character];
  });
}

function setMessage(message, type = "info") {
  elements.playlistMessage.textContent = message;
  elements.playlistMessage.className = `message-box visible ${type}`;
}

function clearMessage() {
  elements.playlistMessage.textContent = "";
  elements.playlistMessage.className = "message-box";
}

function showError(message) {
  elements.playerError.textContent = message;
  elements.playerError.classList.add("visible");
}

function clearError() {
  elements.playerError.textContent = "";
  elements.playerError.classList.remove("visible");
}

function setLoading(active, message = "Carregando transmissão...") {
  elements.loadingText.textContent = message;
  elements.loadingOverlay.classList.toggle("visible", active);
}

function setPlaybackStatus(message) {
  elements.playbackStatus.textContent = message;
}

function setStreamType(type) {
  elements.streamType.textContent = type;

  elements.streamType.classList.toggle(
    "active",
    !["AGUARDANDO", "ERRO", "CONECTANDO"].includes(type)
  );
}

function isCurrentSession(session) {
  return session === playbackSession;
}

function isAbortError(error) {
  return Boolean(
    error &&
    (
      error.name === "AbortError" ||
      String(error.message || "").toLowerCase().includes("abort")
    )
  );
}

function getSafeUrl(value) {
  try {
    const url = new URL(value, window.location.href);

    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function clearPlaybackTimeout() {
  clearTimeout(playbackTimeout);
  playbackTimeout = null;
}

/* =========================================================
   LEITURA M3U
========================================================= */

function parseAttributes(line) {
  const attributes = {};

  const expression = /([\w-]+)\s*=\s*("[^"]*"|'[^']*'|[^\s,]*)/g;

  let match;

  while ((match = expression.exec(line)) !== null) {
    let value = match[2];

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    attributes[match[1].toLowerCase()] = value;
  }

  return attributes;
}

function parseM3U(content) {
  const lines = String(content || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);

  const result = [];

  let currentInfo = null;

  for (const originalLine of lines) {
    const line = originalLine.trim();

    if (!line) {
      continue;
    }

    if (line.startsWith("#EXTINF:")) {
      const commaPosition = line.indexOf(",");

      const metadata = commaPosition >= 0
        ? line.slice(0, commaPosition)
        : line;

      const name = commaPosition >= 0
        ? line.slice(commaPosition + 1).trim()
        : "Conteúdo sem nome";

      const durationMatch = metadata.match(
        /^#EXTINF:\s*(-?\d+(?:\.\d+)?)/i
      );

      const attributes = parseAttributes(metadata);

      currentInfo = {
        name: name || "Conteúdo sem nome",
        logo: attributes["tvg-logo"] || "",
        group: attributes["group-title"] || "Sem categoria",
        tvgId: attributes["tvg-id"] || "",
        tvgName: attributes["tvg-name"] || "",
        duration: durationMatch ? durationMatch[1] : "",
        attributes
      };

      continue;
    }

    if (line.startsWith("#")) {
      continue;
    }

    if (!currentInfo) {
      continue;
    }

    const url = getSafeUrl(line);

    if (!url) {
      currentInfo = null;
      continue;
    }

    result.push({
      id: result.length,
      name: currentInfo.name,
      logo: getSafeUrl(currentInfo.logo),
      group: currentInfo.group || "Sem categoria",
      tvgId: currentInfo.tvgId,
      tvgName: currentInfo.tvgName,
      duration: currentInfo.duration,
      url,
      attributes: currentInfo.attributes
    });

    currentInfo = null;
  }

  return result;
}

/* =========================================================
   IMPORTAR PLAYLIST POR URL
========================================================= */

window.connectPlaylist = async function connectPlaylist() {
  const url = elements.playlistUrl.value.trim();

  if (!url) {
    setMessage("Informe o endereço da playlist M3U.", "error");
    return;
  }

  let safeUrl;

  try {
    safeUrl = new URL(url);

    if (!["http:", "https:"].includes(safeUrl.protocol)) {
      throw new Error("Protocolo inválido.");
    }
  } catch {
    setMessage("Informe um endereço HTTP ou HTTPS válido.", "error");
    return;
  }

  if (playlistAbortController) {
    playlistAbortController.abort();
  }

  const controller = new AbortController();
  playlistAbortController = controller;

  const timeout = setTimeout(() => {
    controller.abort();
  }, CONFIG.TIMEOUT_PLAYLIST);

  elements.connectButton.disabled = true;
  elements.connectButton.textContent = "Conectando...";
  elements.playlistStatus.textContent = "Baixando playlist...";

  setMessage("Conectando ao servidor e lendo a playlist...", "info");

  try {
    const response = await fetch(safeUrl.href, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`O servidor respondeu com HTTP ${response.status}.`);
    }

    const content = await response.text();

    if (!content.trim()) {
      throw new Error("O servidor retornou uma playlist vazia.");
    }

    const firstContent = content
      .replace(/^\uFEFF/, "")
      .trimStart()
      .slice(0, 500)
      .toUpperCase();

    if (
      !firstContent.startsWith("#EXTM3U") &&
      !firstContent.includes("#EXTINF:")
    ) {
      throw new Error("O endereço não retornou uma playlist M3U válida.");
    }

    const parsed = parseM3U(content);

    if (!parsed.length) {
      throw new Error(
        "A playlist foi recebida, mas nenhum conteúdo válido foi encontrado."
      );
    }

    loadPlaylist(parsed, "Playlist compartilhada carregada com sucesso.");

    elements.playlistStatus.textContent =
      `${parsed.length.toLocaleString("pt-BR")} conteúdos carregados`;

    log("Playlist carregada:", parsed.length, "conteúdos.");

  } catch (error) {
    if (isAbortError(error)) {
      setMessage(
        "Conexão cancelada ou tempo limite excedido. Verifique o servidor.",
        "error"
      );
    } else {
      logError("Erro ao carregar playlist:", error);

      setMessage(
        `${error.message || "Não foi possível carregar a playlist."} Verifique também se o servidor permite CORS.`,
        "error"
      );
    }

    elements.playlistStatus.textContent = "Falha ao carregar playlist";

  } finally {
    clearTimeout(timeout);

    if (playlistAbortController === controller) {
      playlistAbortController = null;
    }

    elements.connectButton.disabled = false;
    elements.connectButton.textContent = "Conectar";
  }
};

/* =========================================================
   IMPORTAR ARQUIVO LOCAL
========================================================= */

async function importPlaylistFile(event) {
  const file = event.target.files?.[0];

  if (!file) {
    return;
  }

  clearMessage();

  elements.playlistStatus.textContent = "Lendo arquivo...";

  try {
    const content = await file.text();

    const firstContent = content
      .replace(/^\uFEFF/, "")
      .trimStart()
      .slice(0, 500)
      .toUpperCase();

    if (
      !firstContent.startsWith("#EXTM3U") &&
      !firstContent.includes("#EXTINF:")
    ) {
      throw new Error(
        "O arquivo selecionado não parece ser uma M3U válida."
      );
    }

    const parsed = parseM3U(content);

    if (!parsed.length) {
      throw new Error("Nenhum conteúdo válido foi encontrado.");
    }

    loadPlaylist(parsed, "Arquivo M3U importado com sucesso.");

    elements.playlistStatus.textContent =
      `${file.name} — ${parsed.length.toLocaleString("pt-BR")} conteúdos`;

  } catch (error) {
    logError("Erro ao importar arquivo:", error);

    elements.playlistStatus.textContent = "Falha ao importar arquivo";

    setMessage(
      error.message || "Não foi possível ler o arquivo.",
      "error"
    );

  } finally {
    elements.playlistFile.value = "";
  }
}

/* =========================================================
   CARREGAMENTO DA PLAYLIST
========================================================= */

function loadPlaylist(items, message) {
  destroyPlayer();

  playlist = items;
  filteredPlaylist = [...playlist];

  visibleItems = CONFIG.ITENS_POR_PAGINA;

  elements.searchInput.value = "";

  updateCategories();
  renderChannels();

  elements.channelCount.textContent =
    `${playlist.length.toLocaleString("pt-BR")} conteúdos`;

  elements.nowPlaying.textContent = "Nenhum conteúdo selecionado";
  elements.playerPlaceholder.classList.remove("hidden");

  setPlaybackStatus("Playlist pronta");
  setStreamType("AGUARDANDO");

  setMessage(message, "success");
}

/* =========================================================
   CATEGORIAS
========================================================= */

function updateCategories() {
  const categories = [
    ...new Set(
      playlist.map(item => item.group || "Sem categoria")
    )
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  elements.categoryFilter.innerHTML =
    '<option value="">Todas as categorias</option>';

  const fragment = document.createDocumentFragment();

  categories.forEach(category => {
    const option = document.createElement("option");

    option.value = category;
    option.textContent = category;

    fragment.appendChild(option);
  });

  elements.categoryFilter.appendChild(fragment);
}

/* =========================================================
   PESQUISA E FILTROS
========================================================= */

function filterPlaylist() {
  const search = normalizeText(elements.searchInput.value);
  const category = elements.categoryFilter.value;

  filteredPlaylist = playlist.filter(item => {
    const matchesSearch =
      !search ||
      normalizeText(item.name).includes(search) ||
      normalizeText(item.group).includes(search) ||
      normalizeText(item.tvgId).includes(search);

    const matchesCategory =
      !category || item.group === category;

    return matchesSearch && matchesCategory;
  });

  visibleItems = CONFIG.ITENS_POR_PAGINA;

  renderChannels();
}

/* =========================================================
   RENDERIZAÇÃO
========================================================= */

function renderChannels() {
  elements.channelList.innerHTML = "";

  const total = filteredPlaylist.length;
  const items = filteredPlaylist.slice(0, visibleItems);

  if (!total) {
    const empty = document.createElement("div");

    empty.className = "empty-list";

    empty.innerHTML = `
      <span>⌕</span>
      <strong>Nenhum conteúdo encontrado</strong>
      <p>Verifique os filtros ou carregue outra playlist.</p>
    `;

    elements.channelList.appendChild(empty);

    elements.visibleCount.textContent = "0 exibidos";
    elements.loadMoreButton.hidden = true;

    return;
  }

  const fragment = document.createDocumentFragment();

  items.forEach(item => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "channel-item";

    if (currentChannel && currentChannel.id === item.id) {
      button.classList.add("selected");
    }

    const logoContainer = document.createElement("span");
    logoContainer.className = "channel-logo";

    if (item.logo) {
      const image = document.createElement("img");

      image.src = item.logo;
      image.alt = "";
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";

      image.addEventListener("error", () => {
        image.remove();

        logoContainer.textContent =
          (item.name || "N").trim().charAt(0).toUpperCase();
      }, { once: true });

      logoContainer.appendChild(image);

    } else {
      logoContainer.textContent =
        (item.name || "N").trim().charAt(0).toUpperCase();
    }

    const info = document.createElement("span");
    info.className = "channel-info";

    const name = document.createElement("span");
    name.className = "channel-name";
    name.textContent = item.name;

    const category = document.createElement("span");
    category.className = "channel-category";
    category.textContent = item.group;

    info.appendChild(name);
    info.appendChild(category);

    const play = document.createElement("span");
    play.className = "channel-play";
    play.textContent = "▶";

    button.appendChild(logoContainer);
    button.appendChild(info);
    button.appendChild(play);

    button.addEventListener("click", () => {
      playStream(item);
    });

    fragment.appendChild(button);
  });

  elements.channelList.appendChild(fragment);

  elements.visibleCount.textContent =
    `${items.length.toLocaleString("pt-BR")} de ${total.toLocaleString("pt-BR")} exibidos`;

  elements.loadMoreButton.hidden = items.length >= total;
}

function loadMoreChannels() {
  visibleItems += CONFIG.ITENS_POR_PAGINA;
  renderChannels();
}

/* =========================================================
   LIMPEZA DO PLAYER
========================================================= */

function destroyPlayer() {
  clearPlaybackTimeout();

  // Invalida todos os eventos da reprodução anterior.
  playbackSession++;

  currentChannel = null;

  const oldHls = hlsInstance;
  const oldMpegts = mpegtsInstance;

  hlsInstance = null;
  mpegtsInstance = null;

  if (oldHls) {
    try {
      oldHls.stopLoad();
      oldHls.detachMedia();
      oldHls.destroy();
    } catch (error) {
      log("Falha ao limpar HLS:", error);
    }
  }

  if (oldMpegts) {
    try {
      oldMpegts.pause();
      oldMpegts.unload();
      oldMpegts.detachMediaElement();
      oldMpegts.destroy();
    } catch (error) {
      log("Falha ao limpar MPEG-TS:", error);
    }
  }

  try {
    elements.video.pause();
    elements.video.removeAttribute("src");
    elements.video.load();
  } catch (error) {
    log("Falha ao limpar vídeo:", error);
  }

  setLoading(false);
}

/* =========================================================
   IDENTIFICAÇÃO DO FORMATO
========================================================= */

function getStreamType(url) {
  try {
    const parsed = new URL(url);

    const pathname = parsed.pathname.toLowerCase();

    const output = (
      parsed.searchParams.get("output") ||
      ""
    ).toLowerCase();

    const format = (
      parsed.searchParams.get("format") ||
      ""
    ).toLowerCase();

    const type = (
      parsed.searchParams.get("type") ||
      ""
    ).toLowerCase();

    if (
      pathname.endsWith(".m3u8") ||
      output === "hls" ||
      format === "hls" ||
      type === "hls"
    ) {
      return "HLS";
    }

    if (
      pathname.endsWith(".ts") ||
      output === "mpegts" ||
      format === "mpegts" ||
      type === "mpegts"
    ) {
      return "MPEG-TS";
    }

    const extensions = [
      ".mp4",
      ".webm",
      ".mp3",
      ".aac",
      ".ogg",
      ".m4v",
      ".mov"
    ];

    if (extensions.some(extension => pathname.endsWith(extension))) {
      return "DIRETO";
    }

    return "AUTO";

  } catch {
    return "AUTO";
  }
}

/* =========================================================
   INICIAR REPRODUÇÃO
========================================================= */

async function playStream(channel) {
  if (!channel || !channel.url) {
    showError("Endereço de transmissão inválido.");
    return;
  }

  clearError();

  destroyPlayer();

  const session = playbackSession;

  currentChannel = channel;

  elements.nowPlaying.textContent = channel.name;
  elements.playerPlaceholder.classList.add("hidden");

  elements.video.preload = "auto";

  setLoading(true, "Preparando transmissão...");
  setPlaybackStatus("Conectando...");

  setStreamType("CONECTANDO");

  renderChannels();

  const type = getStreamType(channel.url);

  log("Iniciando:", channel.name);
  log("Formato detectado:", type);

  startPlaybackWatchdog(session);

  try {
    if (type === "HLS") {
      await playHLS(channel.url, session);

    } else if (type === "MPEG-TS") {
      await playMPEGTS(channel.url, session);

    } else if (type === "DIRETO") {
      await playDirect(channel.url, session);

    } else {
      await playAuto(channel.url, session);
    }

  } catch (error) {
    if (!isCurrentSession(session)) {
      return;
    }

    if (isAbortError(error)) {
      log("Solicitação de reprodução interrompida.");
      return;
    }

    logError("Erro na reprodução:", error);

    handlePlaybackError(error, session);
  }
}

/* =========================================================
   WATCHDOG DE CARREGAMENTO
========================================================= */

function startPlaybackWatchdog(session) {
  clearPlaybackTimeout();

  playbackTimeout = setTimeout(() => {
    if (!isCurrentSession(session)) {
      return;
    }

    const video = elements.video;

    if (
      video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA &&
      currentChannel
    ) {
      setLoading(false);
      setPlaybackStatus("Demora na transmissão");

      showError(
        "O conteúdo não está entregando dados suficientes para iniciar. Verifique a conexão ou a disponibilidade do servidor."
      );
    }

  }, CONFIG.TIMEOUT_PLAYBACK);
}

/* =========================================================
   HLS OTIMIZADO PARA ESTABILIDADE
========================================================= */

async function playHLS(url, session) {
  if (!isCurrentSession(session)) {
    return;
  }

  setStreamType("HLS");
  setLoading(true, "Preparando transmissão HLS...");

  if (window.Hls && Hls.isSupported()) {

    const hls = new Hls({
      enableWorker: true,

      // Prioriza estabilidade em vez de baixa latência.
      lowLatencyMode: false,

      // Buffer maior.
      backBufferLength: CONFIG.HLS_BUFFER_ANTERIOR,
      maxBufferLength: CONFIG.HLS_BUFFER_INICIAL,
      maxMaxBufferLength: CONFIG.HLS_BUFFER_MAXIMO,
      maxBufferSize: 60 * 1000 * 1000,

      // Evita atrasos excessivos de sincronização.
      liveSyncDurationCount: 4,
      liveMaxLatencyDurationCount: 12,

      // Mais tempo para servidores lentos.
      manifestLoadingTimeOut: 30000,
      manifestLoadingMaxRetry: 4,
      levelLoadingTimeOut: 30000,
      levelLoadingMaxRetry: 4,
      fragLoadingTimeOut: 45000,
      fragLoadingMaxRetry: 6,

      startFragPrefetch: true
    });

    hlsInstance = hls;

    hls.on(Hls.Events.MEDIA_ATTACHED, () => {
      if (!isCurrentSession(session)) {
        return;
      }

      log("HLS conectado ao elemento de vídeo.");

      hls.loadSource(url);
    });

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if (!isCurrentSession(session)) {
        return;
      }

      log("Manifesto HLS carregado.");

      setLoading(false);
      setPlaybackStatus("Transmissão disponível");

      attemptPlay(session);
    });

    hls.on(Hls.Events.FRAG_BUFFERED, () => {
      if (!isCurrentSession(session)) {
        return;
      }

      clearPlaybackTimeout();
    });

    hls.on(Hls.Events.ERROR, (event, data) => {
      if (!isCurrentSession(session)) {
        return;
      }

      if (!data) {
        return;
      }

      if (!data.fatal) {
        if (
          data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR
        ) {
          log("HLS aguardando mais dados do servidor.");
        }

        return;
      }

      logError("Erro fatal HLS:", data);

      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        setPlaybackStatus("Recuperando conexão");

        try {
          hls.startLoad();
        } catch (error) {
          handlePlaybackError(error, session);
        }

        return;
      }

      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        setPlaybackStatus("Recuperando mídia");

        try {
          hls.recoverMediaError();
        } catch (error) {
          handlePlaybackError(error, session);
        }

        return;
      }

      handlePlaybackError(
        new Error(
          "Ocorreu uma falha fatal na transmissão HLS."
        ),
        session
      );
    });

    hls.attachMedia(elements.video);

    return;
  }

  if (
    elements.video.canPlayType("application/vnd.apple.mpegurl")
  ) {
    elements.video.src = url;
    elements.video.load();

    elements.video.addEventListener("loadedmetadata", () => {
      if (!isCurrentSession(session)) {
        return;
      }

      setLoading(false);
      attemptPlay(session);
    }, { once: true });

    return;
  }

  throw new Error(
    "Este navegador não oferece suporte à reprodução HLS."
  );
}

/* =========================================================
   MPEG-TS OTIMIZADO PARA ESTABILIDADE
========================================================= */

async function playMPEGTS(url, session) {
  if (!isCurrentSession(session)) {
    return;
  }

  setStreamType("MPEG-TS");

  setLoading(
    true,
    "Preparando transmissão MPEG-TS..."
  );

  if (
    !window.mpegts ||
    !mpegts.isSupported()
  ) {
    throw new Error(
      "Este navegador não oferece suporte à reprodução MPEG-TS."
    );
  }

  const player = mpegts.createPlayer({
    type: "mpegts",
    isLive: true,
    url,
    cors: true
  }, {

    enableWorker: true,

    // Fundamental para evitar interrupções por falta de dados.
    enableStashBuffer: true,

    // Aumenta o buffer inicial para conexões oscilantes.
    stashInitialSize: CONFIG.MPEGTS_BUFFER_INICIAL,

    // Não descarta o buffer antecipadamente.
    lazyLoad: false,

    // Limpeza automática de dados antigos.
    autoCleanupSourceBuffer: true,
    autoCleanupMaxBackwardDuration: 60,
    autoCleanupMinBackwardDuration: 30,

    // Evita perseguição agressiva da latência.
    liveBufferLatencyChasing: false,

    // Ajuste de sincronização de áudio.
    fixAudioTimestampGap: true,

    accurateSeek: false
  });

  mpegtsInstance = player;

  player.on(
    mpegts.Events.ERROR,
    (errorType, errorDetail, errorInfo) => {
      if (!isCurrentSession(session)) {
        return;
      }

      logError(
        "Erro MPEG-TS:",
        errorType,
        errorDetail,
        errorInfo
      );

      handlePlaybackError(
        new Error(
          `Falha na transmissão MPEG-TS: ${errorDetail || errorType || "erro desconhecido"}`
        ),
        session
      );
    }
  );

  player.on(mpegts.Events.LOADING_COMPLETE, () => {
    if (!isCurrentSession(session)) {
      return;
    }

    clearPlaybackTimeout();

    setLoading(false);
    setPlaybackStatus("Transmissão finalizada");
  });

  player.on(mpegts.Events.MEDIA_INFO, info => {
    if (!isCurrentSession(session)) {
      return;
    }

    log("Informações de mídia:", info);
  });

  player.on(mpegts.Events.STATISTICS_INFO, statistics => {
    if (!isCurrentSession(session)) {
      return;
    }

    const now = Date.now();

    // Evita excesso de mensagens no console.
    if (now - lastBufferLog < 10000) {
      return;
    }

    lastBufferLog = now;

    log("Estatísticas MPEG-TS:", {
      velocidade: statistics.speed,
      velocidadeMedia: statistics.averageSpeed,
      quadrosDecodificados: statistics.decodedFrames,
      quadrosDescartados: statistics.droppedFrames
    });
  });

  player.attachMediaElement(elements.video);

  player.load();

  try {
    await player.play();

    if (!isCurrentSession(session)) {
      return;
    }

    setLoading(false);
    setPlaybackStatus("Reproduzindo");

    log("MPEG-TS iniciado com sucesso.");

  } catch (error) {
    if (!isCurrentSession(session)) {
      return;
    }

    if (isAbortError(error)) {
      log("Reprodução MPEG-TS interrompida.");
      return;
    }

    throw error;
  }
}

/* =========================================================
   REPRODUÇÃO DIRETA
========================================================= */

async function playDirect(url, session) {
  if (!isCurrentSession(session)) {
    return;
  }

  setStreamType("DIRETO");

  setLoading(true, "Abrindo mídia...");

  elements.video.src = url;
  elements.video.load();

  await attemptPlay(session);
}

/* =========================================================
   DETECÇÃO AUTOMÁTICA
========================================================= */

async function playAuto(url, session) {
  if (!isCurrentSession(session)) {
    return;
  }

  setStreamType("AUTO");

  setLoading(true, "Detectando transmissão...");

  /*
    Endereços sem extensão conhecida são tratados como
    mídia direta. A detecção automática não consegue
    descobrir todos os formatos apenas pela URL.
  */

  elements.video.src = url;
  elements.video.load();

  try {
    await attemptPlay(session);

  } catch (error) {
    if (!isCurrentSession(session)) {
      return;
    }

    if (isAbortError(error)) {
      return;
    }

    throw new Error(
      "Não foi possível reproduzir este endereço. Verifique se ele aponta para um stream individual."
    );
  }
}

/* =========================================================
   SOLICITAÇÃO DE REPRODUÇÃO
========================================================= */

async function attemptPlay(session) {
  if (!isCurrentSession(session)) {
    return;
  }

  try {
    await elements.video.play();

    if (!isCurrentSession(session)) {
      return;
    }

    setLoading(false);
    setPlaybackStatus("Reproduzindo");

    clearError();
    clearPlaybackTimeout();

  } catch (error) {
    if (!isCurrentSession(session)) {
      return;
    }

    if (isAbortError(error)) {
      log("Solicitação de reprodução interrompida.");
      return;
    }

    if (error.name === "NotAllowedError") {
      setLoading(false);
      setPlaybackStatus("Aguardando interação");

      showError(
        "O navegador bloqueou a reprodução automática. Clique no botão de reprodução do vídeo."
      );

      return;
    }

    throw error;
  }
}

/* =========================================================
   TRATAMENTO DE ERROS
========================================================= */

function handlePlaybackError(error, session) {
  if (!isCurrentSession(session)) {
    return;
  }

  if (isAbortError(error)) {
    log("AbortError ignorado.");
    return;
  }

  clearPlaybackTimeout();

  setLoading(false);
  setPlaybackStatus("Falha na reprodução");
  setStreamType("ERRO");

  logError("Erro no player:", error);

  showError(
    error.message ||
    "Não foi possível reproduzir este conteúdo."
  );
}

/* =========================================================
   EVENTOS DO VÍDEO
========================================================= */

elements.video.addEventListener("loadstart", () => {
  if (!currentChannel) {
    return;
  }

  setLoading(true, "Iniciando transmissão...");
});

elements.video.addEventListener("waiting", () => {
  if (!currentChannel) {
    return;
  }

  setLoading(true, "Aguardando dados da transmissão...");
  setPlaybackStatus("Carregando buffer...");
});

elements.video.addEventListener("stalled", () => {
  if (!currentChannel) {
    return;
  }

  log("O navegador informou interrupção temporária no recebimento de dados.");
});

elements.video.addEventListener("playing", () => {
  if (!currentChannel) {
    return;
  }

  clearPlaybackTimeout();

  setLoading(false);
  clearError();

  setPlaybackStatus("Reproduzindo");
});

elements.video.addEventListener("canplay", () => {
  if (!currentChannel) {
    return;
  }

  setLoading(false);
});

elements.video.addEventListener("pause", () => {
  if (!currentChannel) {
    return;
  }

  if (!elements.video.ended) {
    setPlaybackStatus("Pausado");
  }
});

elements.video.addEventListener("ended", () => {
  if (!currentChannel) {
    return;
  }

  clearPlaybackTimeout();

  setLoading(false);
  setPlaybackStatus("Transmissão finalizada");
});

elements.video.addEventListener("error", () => {
  if (!currentChannel) {
    return;
  }

  const error = elements.video.error;

  if (!error) {
    return;
  }

  const messages = {
    1: "A reprodução foi interrompida.",
    2: "Erro de rede ao receber os dados do conteúdo.",
    3: "Erro ao decodificar o vídeo ou áudio. O codec pode não ser compatível.",
    4: "Formato ou endereço de mídia não suportado pelo navegador."
  };

  const message = messages[error.code] ||
    "Ocorreu um erro desconhecido na reprodução.";

  handlePlaybackError(
    new Error(message),
    playbackSession
  );
});

/* =========================================================
   DIAGNÓSTICO DO BUFFER
========================================================= */

function getBufferSeconds() {
  const video = elements.video;

  if (!video.buffered || video.buffered.length === 0) {
    return 0;
  }

  const currentTime = video.currentTime;

  for (let i = 0; i < video.buffered.length; i++) {
    const start = video.buffered.start(i);
    const end = video.buffered.end(i);

    if (currentTime >= start && currentTime <= end) {
      return Math.max(0, end - currentTime);
    }
  }

  return 0;
}

elements.video.addEventListener("waiting", () => {
  const buffer = getBufferSeconds();

  log(
    "Buffer disponível no momento da pausa:",
    buffer.toFixed(2),
    "segundos"
  );
});

elements.video.addEventListener("playing", () => {
  const buffer = getBufferSeconds();

  log(
    "Buffer disponível após iniciar:",
    buffer.toFixed(2),
    "segundos"
  );
});

/* =========================================================
   TELA CHEIA
========================================================= */

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      if (elements.videoContainer.requestFullscreen) {
        await elements.videoContainer.requestFullscreen();

      } else if (elements.video.webkitEnterFullscreen) {
        elements.video.webkitEnterFullscreen();
      }

    } else {
      await document.exitFullscreen();
    }

  } catch (error) {
    logError("Erro ao abrir tela cheia:", error);
  }
}

/* =========================================================
   INICIALIZAÇÃO
========================================================= */

function initializePlayer() {
  elements.connectButton.addEventListener(
    "click",
    connectPlaylist
  );

  elements.playlistUrl.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      connectPlaylist();
    }
  });

  elements.playlistFile.addEventListener(
    "change",
    importPlaylistFile
  );

  elements.searchInput.addEventListener(
    "input",
    filterPlaylist
  );

  elements.categoryFilter.addEventListener(
    "change",
    filterPlaylist
  );

  elements.loadMoreButton.addEventListener(
    "click",
    loadMoreChannels
  );

  elements.fullscreenButton.addEventListener(
    "click",
    toggleFullscreen
  );

  elements.video.addEventListener(
    "dblclick",
    toggleFullscreen
  );

  log("Nexa TV inicializado.");

  log(
    "HLS disponível:",
    Boolean(window.Hls && Hls.isSupported())
  );

  log(
    "MPEG-TS disponível:",
    Boolean(window.mpegts && mpegts.isSupported())
  );
}

initializePlayer();
