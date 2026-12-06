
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
  const currentTitle = $("current-title");
  const playerSlot = $("player-slot");
  const playerStatus = $("player-status");
  const favoriteButton = $("favorite-button");
  const fullscreenButton = $("fullscreen-button");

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
  const STORAGE_PLAYLISTS = "nel-playlists";

  let categoriaAtual = "Todos";
  let canalAtual = null;

  let playlists = [];
  let playlistSelecionada = null;
  let playlistAtual = [];
  let canalPlaylistAtual = null;

  let hlsInstance = null;
  let instalacaoPendente = null;

  let favoritos = carregarFavoritos();

  /* =====================================
     UTILITÁRIOS
  ===================================== */

  function gerarId() {
    if (window.crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }

    return "nel-" + Date.now() + "-" +
      Math.random().toString(36).slice(2);
  }

  function validarEndereco(endereco) {
    try {
      const url = new URL(endereco);

      return (
        url.protocol === "https:" ||
        url.protocol === "http:"
      );
    } catch {
      return false;
    }
  }

  function normalizarTexto(valor) {
    return String(valor || "")
      .trim()
      .toLocaleLowerCase("pt-BR");
  }

  function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;
    if (texto !== undefined) elemento.textContent = texto;

    return elemento;
  }

  /* =====================================
     FAVORITOS
  ===================================== */

  function carregarFavoritos() {
    try {
      return new Set(
        JSON.parse(
          localStorage.getItem(STORAGE_FAVORITOS) || "[]"
        )
      );
    } catch {
      return new Set();
    }
  }

  function salvarFavoritos() {
    try {
      localStorage.setItem(
        STORAGE_FAVORITOS,
        JSON.stringify([...favoritos])
      );
    } catch (erro) {
      console.warn("Não foi possível salvar favoritos:", erro);
    }
  }

  /* =====================================
     NAVEGAÇÃO ENTRE ABAS
  ===================================== */

  document.querySelectorAll(".nav-button").forEach(botao => {
    botao.addEventListener("click", () => {
      const aba = botao.dataset.tab;

      document.querySelectorAll(".nav-button").forEach(item => {
        item.classList.toggle("active", item === botao);
      });

      document.querySelectorAll(".tab-content").forEach(item => {
        item.classList.remove("active");
      });

      const destino = $("tab-" + aba);

      if (destino) destino.classList.add("active");

      $("channels-sidebar").hidden = aba !== "canais";
      $("playlist-sidebar").hidden = aba !== "m3u";

      pageHeading.textContent = aba === "canais"
        ? (
            categoriaAtual === "Todos"
              ? "Todos os canais"
              : categoriaAtual === "Favoritos"
                ? "Meus favoritos"
                : categoriaAtual
          )
        : "M3U / M3U8";
    });
  });

  /* =====================================
     CANAIS TRADICIONAIS
  ===================================== */

  function criarCategorias() {
    const categorias = [
      ...new Set(
        canais.map(c => c.categoria || "Outros")
      )
    ].sort();

    categoryList.innerHTML = "";

    categorias.forEach(categoria => {
      const botao = criarElemento(
        "button",
        "category-button",
        categoria
      );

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

    document.querySelectorAll(".category-button").forEach(botao => {
      botao.classList.toggle(
        "active",
        botao.dataset.category === categoria
      );
    });

    pageHeading.textContent =
      categoria === "Todos"
        ? "Todos os canais"
        : categoria === "Favoritos"
          ? "Meus favoritos"
          : categoria;

    renderizarCanais();
  }

  function canaisFiltrados() {
    const termo = normalizarTexto(searchInput.value);

    return canais.filter(canal => {
      const categoriaOk =
        categoriaAtual === "Todos" ||
        (
          categoriaAtual === "Favoritos" &&
          favoritos.has(canal.id)
        ) ||
        canal.categoria === categoriaAtual;

      const textoOk =
        !termo ||
        normalizarTexto(
          `${canal.nome} ${canal.categoria}`
        ).includes(termo);

      return categoriaOk && textoOk;
    });
  }

  function renderizarCanais() {
    const lista = canaisFiltrados();

    channelList.innerHTML = "";
    channelCount.textContent = String(lista.length);

    if (!lista.length) {
      const vazio = criarElemento(
        "p",
        "empty-list",
        canais.length
          ? "Nenhum canal encontrado."
          : "Nenhum canal cadastrado."
      );

      channelList.appendChild(vazio);
      return;
    }

    lista.forEach(canal => {
      const botao = criarElemento("button", "channel-item");

      botao.type = "button";

      botao.classList.toggle(
        "selected",
        canalAtual?.id === canal.id
      );

      const inicial = criarElemento(
        "span",
        "channel-avatar",
        (canal.nome || "?").trim().charAt(0).toUpperCase()
      );

      const dados = criarElemento("span", "channel-data");

      const nome = criarElemento(
        "strong",
        "",
        canal.nome || "Canal sem nome"
      );

      const categoria = criarElemento(
        "small",
        "",
        canal.categoria || "Outros"
      );

      dados.append(nome, categoria);

      const estrela = criarElemento(
        "span",
        "item-star",
        favoritos.has(canal.id) ? "★" : ""
      );

      botao.append(inicial, dados, estrela);

      botao.addEventListener("click", () => {
        abrirCanal(canal);
      });

      channelList.appendChild(botao);
    });
  }

  function mostrarErro(mensagem) {
    playerSlot.innerHTML = "";

    const erro = criarElemento(
      "div",
      "player-placeholder error-state"
    );

    erro.append(
      criarElemento("div", "play-symbol", "!"),
      criarElemento("h3", "", "Não foi possível carregar"),
      criarElemento("p", "", mensagem)
    );

    playerSlot.appendChild(erro);

    playerStatus.textContent = "Endereço indisponível";
    fullscreenButton.disabled = true;
  }

  function abrirCanal(canal) {
    canalAtual = canal;

    currentTitle.textContent = canal.nome || "Canal";
    favoriteButton.disabled = false;

    atualizarBotaoFavorito();
    renderizarCanais();

    if (!validarEndereco(canal.url)) {
      mostrarErro("Confira o endereço cadastrado em links.js.");
      return;
    }

    playerSlot.innerHTML = "";

    const iframe = document.createElement("iframe");

    iframe.src = canal.url;
    iframe.title = canal.nome || "Canal de TV";

    iframe.allow =
      "autoplay; encrypted-media; picture-in-picture; fullscreen";

    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "no-referrer-when-downgrade";
    iframe.loading = "eager";

    iframe.addEventListener("load", () => {
      playerStatus.textContent =
        "Página carregada — transmissão depende do provedor.";
    });

    iframe.addEventListener("error", () => {
      playerStatus.textContent = "Erro ao carregar a página.";
    });

    playerSlot.appendChild(iframe);

    playerStatus.textContent = "Conectando...";
    fullscreenButton.disabled = false;
  }

  function atualizarBotaoFavorito() {
    if (!canalAtual) return;

    const ativo = favoritos.has(canalAtual.id);

    favoriteButton.textContent = ativo ? "★" : "☆";

    favoriteButton.classList.toggle(
      "is-favorite",
      ativo
    );

    favoriteButton.title = ativo
      ? "Remover dos favoritos"
      : "Adicionar aos favoritos";
  }

  favoriteButton.addEventListener("click", () => {
    if (!canalAtual) return;

    if (favoritos.has(canalAtual.id)) {
      favoritos.delete(canalAtual.id);
    } else {
      favoritos.add(canalAtual.id);
    }

    salvarFavoritos();
    atualizarBotaoFavorito();
    renderizarCanais();
  });

  fullscreenButton.addEventListener("click", async () => {
    const iframe = playerSlot.querySelector("iframe");
    const alvo = iframe || playerSlot;

    try {
      if (!document.fullscreenElement) {
        await alvo.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      playerStatus.textContent = "Tela cheia não permitida.";
    }
  });

  searchInput.addEventListener("input", renderizarCanais);

  document.querySelectorAll(
    '.category-button[data-category="Todos"], ' +
    '.category-button[data-category="Favoritos"]'
  ).forEach(botao => {
    botao.addEventListener("click", () => {
      selecionarCategoria(botao.dataset.category);
    });
  });

  /* =====================================
     INTERPRETADOR M3U
  ===================================== */

  function obterAtributo(linha, atributo) {
    const regex = new RegExp(
      atributo + '="([^"]*)"',
      "i"
    );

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

        const informacoes = virgula >= 0
          ? linha.substring(0, virgula)
          : linha;

        const nome = virgula >= 0
          ? linha.substring(virgula + 1).trim()
          : "Canal sem nome";

        dadosAtuais = {
          nome: nome || "Canal sem nome",

          grupo:
            obterAtributo(informacoes, "group-title") ||
            "Outros",

          logo:
            obterAtributo(informacoes, "tvg-logo"),

          id:
            obterAtributo(informacoes, "tvg-id")
        };

        continue;
      }

      if (linha.startsWith("#")) continue;

      if (!validarEndereco(linha) && !urlBase) continue;

      try {
        const endereco = urlBase
          ? new URL(linha, urlBase).href
          : linha;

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
      const dados = JSON.parse(
        localStorage.getItem(STORAGE_PLAYLISTS) || "[]"
      );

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
    const canaisImportados = interpretarM3U(
      conteudo,
      urlBase
    );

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

  /* =====================================
     PLAYLISTS CADASTRADAS NO LINKS.JS
  ===================================== */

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

      const canaisImportados = interpretarM3U(
        item.conteudo,
        item.urlBase || ""
      );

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

      importStatus.textContent =
        `${playlists.length} playlist(s) disponível(is).`;
    } else {
      playlistAtual = [];
      renderizarPlaylist();

      importStatus.textContent =
        "Importe um arquivo, URL ou conteúdo M3U para começar.";
    }
  }

  /* =====================================
     SELETOR DE VÁRIAS PLAYLISTS
  ===================================== */

  const playlistSelector = document.createElement("div");

  playlistSelector.id = "playlist-selector";
  playlistSelector.className = "playlist-selector";

  const playlistHeading = $("playlist-sidebar")
    .querySelector(".playlist-heading");

  $("playlist-sidebar").insertBefore(
    playlistSelector,
    playlistHeading
  );

  function renderizarSeletorPlaylists() {
    playlistSelector.innerHTML = "";

    if (!playlists.length) {
      playlistSelector.hidden = true;
      return;
    }

    playlistSelector.hidden = false;

    const titulo = criarElemento(
      "div",
      "sidebar-heading",
      "MINHAS PLAYLISTS"
    );

    playlistSelector.appendChild(titulo);

    playlists.forEach(playlist => {
      const linha = criarElemento(
        "div",
        "playlist-source-row"
      );

      const botao = criarElemento(
        "button",
        "category-button playlist-source",
        "📡 " + playlist.nome
      );

      botao.type = "button";

      botao.classList.toggle(
        "active",
        playlistSelecionada === playlist.id
      );

      botao.title = playlist.descricao || playlist.nome;

      botao.addEventListener("click", () => {
        selecionarPlaylist(playlist.id);
      });

      linha.appendChild(botao);

      if (playlist.origem === "importada") {
        const remover = criarElemento(
          "button",
          "playlist-remove",
          "×"
        );

        remover.type = "button";
        remover.title = "Excluir playlist";

        remover.addEventListener("click", () => {
          removerPlaylist(playlist.id);
        });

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

  /* =====================================
     IMPORTAÇÃO DE ARQUIVO
  ===================================== */

  playlistFile.addEventListener("change", async () => {
    const arquivo = playlistFile.files[0];

    if (!arquivo) return;

    try {
      importStatus.textContent = "Lendo arquivo...";

      const conteudo = await arquivo.text();

      adicionarPlaylist(
        arquivo.name,
        conteudo,
        "arquivo"
      );
    } catch (erro) {
      importStatus.textContent =
        "Erro ao ler o arquivo: " + erro.message;
    }

    playlistFile.value = "";
  });

  /* =====================================
     IMPORTAÇÃO POR URL
  ===================================== */

  $("load-url-button").addEventListener("click", async () => {
    const endereco = playlistUrl.value.trim();

    if (!validarEndereco(endereco)) {
      importStatus.textContent =
        "Informe uma URL HTTP ou HTTPS válida.";
      return;
    }

    importStatus.textContent = "Baixando playlist...";

    try {
      const resposta = await fetch(endereco, {
        method: "GET"
      });

      if (!resposta.ok) {
        throw new Error("HTTP " + resposta.status);
      }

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

  /* =====================================
     IMPORTAÇÃO DE TEXTO
  ===================================== */

  $("load-text-button").addEventListener("click", () => {
    const conteudo = playlistText.value.trim();

    if (!conteudo) {
      importStatus.textContent =
        "Cole o conteúdo de uma playlist.";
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

  function renderizarPlaylist() {
    const termo = normalizarTexto(playlistSearch.value);

    const filtrados = playlistAtual.filter(canal => {
      return (
        normalizarTexto(canal.nome).includes(termo) ||
        normalizarTexto(canal.grupo).includes(termo)
      );
    });

    playlistList.innerHTML = "";

    // Mostra o total da playlist, não apenas os resultados da busca.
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

    filtrados.forEach(canal => {
      const botao = criarElemento("button", "channel-item playlist-item");

      botao.type = "button";

      botao.classList.toggle(
        "selected",
        canalPlaylistAtual?.chave === canal.chave
      );

      if (canal.logo && validarEndereco(canal.logo)) {
        const logo = document.createElement("img");

        logo.className = "channel-logo";
        logo.src = canal.logo;
        logo.alt = "";
        logo.loading = "lazy";

        logo.onerror = () => {
          logo.replaceWith(criarAvatar(canal.nome));
        };

        botao.appendChild(logo);
      } else {
        botao.appendChild(criarAvatar(canal.nome));
      }

      const dados = criarElemento("span", "channel-data");

      dados.append(
        criarElemento("strong", "", canal.nome),
        criarElemento("small", "", canal.grupo)
      );

      botao.appendChild(dados);

      botao.addEventListener("click", () => {
        reproduzirM3U(canal);
      });

      playlistList.appendChild(botao);
    });
  }

  function criarAvatar(nome) {
    return criarElemento(
      "span",
      "channel-avatar",
      (nome || "?").trim().charAt(0).toUpperCase()
    );
  }

  playlistSearch.addEventListener("input", renderizarPlaylist);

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
    let placeholder =
      m3uPlayerSlot.querySelector(".m3u-placeholder");

    if (!placeholder) {
      placeholder = criarElemento(
        "div",
        "player-placeholder m3u-placeholder"
      );

      m3uPlayerSlot.insertBefore(
        placeholder,
        m3uVideo
      );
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
    canalPlaylistAtual = canal;

    reproduzirEndereco(
      canal.url,
      canal.nome
    );

    renderizarPlaylist();
  }

  function reproduzirEndereco(endereco, nome) {
    if (!validarEndereco(endereco)) {
      m3uPlayerStatus.textContent = "Endereço inválido.";
      return;
    }

    limparPlayerM3U();

    playlistCurrentTitle.textContent = nome;

    canalPlaylistAtual = {
      nome,
      url: endereco,
      chave: "direto"
    };

    const placeholder =
      m3uPlayerSlot.querySelector(".m3u-placeholder");

    if (placeholder) {
      placeholder.hidden = true;
    }

    m3uVideo.hidden = false;
    m3uFullscreen.disabled = false;

    m3uPlayerStatus.textContent = "Conectando...";

    m3uVideo.onerror = () => {
      m3uPlayerStatus.textContent =
        "Falha na reprodução. Confira o endereço, o formato e as permissões do servidor.";
    };

    m3uVideo.onplaying = () => {
      m3uPlayerStatus.textContent =
        "Reproduzindo transmissão.";
    };

    m3uVideo.onwaiting = () => {
      m3uPlayerStatus.textContent =
        "Carregando transmissão...";
    };

    m3uVideo.onpause = () => {
      if (!m3uVideo.ended) {
        m3uPlayerStatus.textContent =
          "Transmissão pausada.";
      }
    };

    const suporteNativo = m3uVideo.canPlayType(
      "application/vnd.apple.mpegurl"
    );

    if (suporteNativo) {
      m3uVideo.src = endereco;

      m3uVideo.play().catch(() => {
        m3uPlayerStatus.textContent =
          "Transmissão carregada. Pressione Play.";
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

      instancia.loadSource(endereco);
      instancia.attachMedia(m3uVideo);

      instancia.on(Hls.Events.MANIFEST_PARSED, () => {
        m3uVideo.play().catch(() => {
          m3uPlayerStatus.textContent =
            "Transmissão carregada. Pressione Play.";
        });
      });

      instancia.on(Hls.Events.ERROR, (event, data) => {
        if (!data.fatal) return;

        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          m3uPlayerStatus.textContent =
            "Erro de rede. Confira a conexão, o endereço e as permissões CORS.";

          instancia.startLoad();
          return;
        }

        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          m3uPlayerStatus.textContent =
            "Erro de mídia. Tentando recuperar a transmissão...";

          instancia.recoverMediaError();
          return;
        }

        m3uPlayerStatus.textContent =
          "Não foi possível reproduzir esta transmissão.";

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

    m3uPlayerStatus.textContent =
      "HLS indisponível neste navegador.";
  }

  /* =====================================
     REPRODUÇÃO DIRETA
  ===================================== */

  $("direct-stream-button").addEventListener("click", () => {
    const endereco = directStreamUrl.value.trim();

    if (!validarEndereco(endereco)) {
      m3uPlayerStatus.textContent =
        "Informe um endereço HTTP ou HTTPS válido.";
      return;
    }

    reproduzirEndereco(
      endereco,
      "Transmissão direta"
    );
  });

  directStreamUrl.addEventListener("keydown", evento => {
    if (evento.key === "Enter") {
      $("direct-stream-button").click();
    }
  });

  /* =====================================
     TELA CHEIA M3U
  ===================================== */

  m3uFullscreen.addEventListener("click", async () => {
    try {
      if (!document.fullscreenElement) {
        await m3uPlayerSlot.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      m3uPlayerStatus.textContent =
        "Tela cheia não permitida pelo navegador.";
    }
  });

  /* =====================================
     INSTALAÇÃO PWA
  ===================================== */

  window.addEventListener("beforeinstallprompt", evento => {
    evento.preventDefault();

    instalacaoPendente = evento;

    const botao = $("install-app-button");

    if (botao) botao.hidden = false;
  });

  const botaoInstalar = $("install-app-button");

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

    if (botaoInstalar) {
      botaoInstalar.hidden = true;
    }
  });

  /* =====================================
     SERVICE WORKER
  ===================================== */

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js")
        .catch(erro => {
          console.error("Erro ao registrar PWA:", erro);
        });
    });
  }

  /* =====================================
     INICIALIZAÇÃO
  ===================================== */

  criarCategorias();

  selecionarCategoria("Todos");

  carregarPlaylistsIniciais();

  console.log("Canais carregados:", canais.length);
  console.log("Playlists disponíveis:", playlists.length);

})();
