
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

  let categoriaAtual = "Todos";
  let canalAtual = null;
  let playlistAtual = [];
  let canalPlaylistAtual = null;
  let hlsInstance = null;

  let favoritos = carregarFavoritos();


  /* =====================================
     FAVORITOS
  ===================================== */

  function carregarFavoritos() {
    try {
      return new Set(
        JSON.parse(localStorage.getItem("nel-favoritos") || "[]")
      );
    } catch {
      return new Set();
    }
  }


  function salvarFavoritos() {
    try {
      localStorage.setItem(
        "nel-favoritos",
        JSON.stringify([...favoritos])
      );
    } catch {}
  }


  /* =====================================
     VALIDAÇÃO DE ENDEREÇOS
  ===================================== */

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


  /* =====================================
     NAVEGAÇÃO ENTRE ABAS
  ===================================== */

  document.querySelectorAll(".nav-button").forEach(botao => {

    botao.addEventListener("click", () => {

      const aba = botao.dataset.tab;

      document.querySelectorAll(".nav-button")
        .forEach(item => {
          item.classList.toggle("active", item === botao);
        });

      document.querySelectorAll(".tab-content")
        .forEach(item => {
          item.classList.remove("active");
        });

      $("tab-" + aba).classList.add("active");

      $("channels-sidebar").hidden = aba !== "canais";
      $("playlist-sidebar").hidden = aba !== "m3u";

      if (aba === "canais") {
        pageHeading.textContent =
          categoriaAtual === "Todos"
            ? "Todos os canais"
            : categoriaAtual === "Favoritos"
              ? "Meus favoritos"
              : categoriaAtual;
      } else {
        pageHeading.textContent = "M3U / M3U8";
      }

    });

  });


  /* =====================================
     CATEGORIAS DOS CANAIS
  ===================================== */

  function criarCategorias() {

    const categorias = [
      ...new Set(canais.map(c => c.categoria || "Outros"))
    ].sort();

    categoryList.innerHTML = "";

    categorias.forEach(categoria => {

      const botao = document.createElement("button");

      botao.className = "category-button";
      botao.dataset.category = categoria;
      botao.textContent = categoria;

      botao.addEventListener("click", () => {
        selecionarCategoria(categoria);
      });

      categoryList.appendChild(botao);

    });

  }


  function selecionarCategoria(categoria) {

    categoriaAtual = categoria;

    document.querySelectorAll(".category-button")
      .forEach(botao => {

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

    const termo = searchInput.value
      .trim()
      .toLocaleLowerCase("pt-BR");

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
        `${canal.nome} ${canal.categoria}`
          .toLocaleLowerCase("pt-BR")
          .includes(termo);

      return categoriaOk && textoOk;

    });

  }


  function renderizarCanais() {

    const lista = canaisFiltrados();

    channelList.innerHTML = "";
    channelCount.textContent = String(lista.length);

    if (!lista.length) {

      const vazio = document.createElement("p");

      vazio.className = "empty-list";
      vazio.textContent = canais.length
        ? "Nenhum canal encontrado."
        : "Nenhum canal cadastrado.";

      channelList.appendChild(vazio);
      return;

    }

    lista.forEach(canal => {

      const botao = document.createElement("button");

      botao.type = "button";

      botao.className =
        "channel-item" +
        (canalAtual?.id === canal.id ? " selected" : "");

      const inicial = document.createElement("span");
      inicial.className = "channel-avatar";
      inicial.textContent =
        (canal.nome || "?").trim().charAt(0).toUpperCase();

      const dados = document.createElement("span");
      dados.className = "channel-data";

      const nome = document.createElement("strong");
      nome.textContent = canal.nome || "Canal sem nome";

      const categoria = document.createElement("small");
      categoria.textContent = canal.categoria || "Outros";

      dados.append(nome, categoria);

      const estrela = document.createElement("span");
      estrela.className = "item-star";
      estrela.textContent =
        favoritos.has(canal.id) ? "★" : "";

      botao.append(inicial, dados, estrela);

      botao.addEventListener("click", () => {
        abrirCanal(canal);
      });

      channelList.appendChild(botao);

    });

  }


  /* =====================================
     PLAYER DOS CANAIS TRADICIONAIS
  ===================================== */

  function mostrarErro(mensagem) {

    playerSlot.innerHTML = "";

    const erro = document.createElement("div");
    erro.className = "player-placeholder error-state";

    const simbolo = document.createElement("div");
    simbolo.className = "play-symbol";
    simbolo.textContent = "!";

    const titulo = document.createElement("h3");
    titulo.textContent = "Não foi possível carregar";

    const texto = document.createElement("p");
    texto.textContent = mensagem;

    erro.append(simbolo, titulo, texto);
    playerSlot.appendChild(erro);

    playerStatus.textContent = "Endereço indisponível";
    fullscreenButton.disabled = true;

  }


  function abrirCanal(canal) {

    canalAtual = canal;

    currentTitle.textContent = canal.nome;

    favoriteButton.disabled = false;

    atualizarBotaoFavorito();
    renderizarCanais();

    if (!validarEndereco(canal.url)) {

      mostrarErro("Confira o endereço em links.js.");
      return;

    }

    playerSlot.innerHTML = "";

    const iframe = document.createElement("iframe");

    iframe.src = canal.url;
    iframe.title = canal.nome;

    iframe.allow =
      "autoplay; encrypted-media; picture-in-picture; fullscreen";

    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "no-referrer-when-downgrade";
    iframe.loading = "eager";

    iframe.addEventListener("load", () => {

      playerStatus.textContent =
        "Página carregada — transmissão depende do provedor";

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

      playerStatus.textContent =
        "Tela cheia não permitida.";

    }

  });


  searchInput.addEventListener("input", renderizarCanais);


  document.querySelectorAll(
    ".category-button[data-category]"
  ).forEach(botao => {

    botao.addEventListener("click", () => {
      selecionarCategoria(botao.dataset.category);
    });

  });


  /* =====================================
     LEITURA DE PLAYLIST M3U
  ===================================== */

  function obterAtributo(linha, atributo) {

    const regex = new RegExp(
      atributo + '="([^"]*)"',
      "i"
    );

    return linha.match(regex)?.[1] || "";

  }


  function interpretarM3U(conteudo, urlBase = "") {

    const linhas = conteudo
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

      if (dadosAtuais) {

        try {

          const endereco = urlBase
            ? new URL(linha, urlBase).href
            : linha;

          if (validarEndereco(endereco)) {

            resultado.push({

              ...dadosAtuais,

              url: endereco,

              chave: `m3u-${resultado.length + 1}`

            });

          }

        } catch {}

        dadosAtuais = null;

      }

    }

    return resultado;

  }


  /* =====================================
     IMPORTAÇÃO DE ARQUIVO
  ===================================== */

  playlistFile.addEventListener("change", async () => {

    const arquivo = playlistFile.files[0];

    if (!arquivo) return;

    try {

      const conteudo = await arquivo.text();

      const lista = interpretarM3U(conteudo);

      carregarPlaylist(lista, arquivo.name);

    } catch {

      importStatus.textContent =
        "Erro ao ler o arquivo.";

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

      const lista = interpretarM3U(conteudo, endereco);

      carregarPlaylist(lista, "Playlist remota");

    } catch (erro) {

      importStatus.textContent =
        "Não foi possível importar. Verifique o endereço, a conexão e a permissão CORS do servidor. " +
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

    const lista = interpretarM3U(conteudo);

    carregarPlaylist(lista, "Playlist colada");

  });


  /* =====================================
     ATUALIZAR PLAYLIST
  ===================================== */

  function carregarPlaylist(lista, origem) {

    playlistAtual = lista;

    playlistSearch.value = "";

    renderizarPlaylist();

    if (lista.length) {

      importStatus.textContent =
        `${lista.length} canais importados de ${origem}.`;

    } else {

      importStatus.textContent =
        "Nenhum canal válido encontrado. Verifique o formato M3U.";

    }

  }


  /* =====================================
     LISTAGEM DA PLAYLIST
  ===================================== */

  function renderizarPlaylist() {

    const termo = playlistSearch.value
      .trim()
      .toLocaleLowerCase("pt-BR");

    const filtrados = playlistAtual.filter(canal => {

      return (
        canal.nome.toLocaleLowerCase("pt-BR").includes(termo) ||
        canal.grupo.toLocaleLowerCase("pt-BR").includes(termo)
      );

    });

    playlistList.innerHTML = "";

    playlistCount.textContent =
      String(filtrados.length);

    if (!filtrados.length) {

      const vazio = document.createElement("p");

      vazio.className = "empty-list";

      vazio.textContent = playlistAtual.length
        ? "Nenhum canal encontrado."
        : "Importe uma playlist para começar.";

      playlistList.appendChild(vazio);
      return;

    }

    filtrados.forEach(canal => {

      const botao = document.createElement("button");

      botao.type = "button";

      botao.className =
        "channel-item playlist-item" +
        (canalPlaylistAtual?.chave === canal.chave
          ? " selected"
          : "");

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

      const dados = document.createElement("span");
      dados.className = "channel-data";

      const nome = document.createElement("strong");
      nome.textContent = canal.nome;

      const grupo = document.createElement("small");
      grupo.textContent = canal.grupo;

      dados.append(nome, grupo);

      botao.appendChild(dados);

      botao.addEventListener("click", () => {
        reproduzirM3U(canal);
      });

      playlistList.appendChild(botao);

    });

  }


  function criarAvatar(nome) {

    const avatar = document.createElement("span");

    avatar.className = "channel-avatar";

    avatar.textContent =
      (nome || "?").trim().charAt(0).toUpperCase();

    return avatar;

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
    m3uVideo.removeAttribute("src");
    m3uVideo.load();

  }


  function mostrarPlaceholderM3U(titulo, mensagem) {

    let placeholder =
      m3uPlayerSlot.querySelector(".m3u-placeholder");

    if (!placeholder) {

      placeholder = document.createElement("div");

      placeholder.className =
        "player-placeholder m3u-placeholder";

      m3uPlayerSlot.insertBefore(
        placeholder,
        m3uVideo
      );

    }

    placeholder.innerHTML = "";

    const simbolo = document.createElement("div");
    simbolo.className = "play-symbol";
    simbolo.textContent = "!";

    const tituloElemento = document.createElement("h3");
    tituloElemento.textContent = titulo;

    const texto = document.createElement("p");
    texto.textContent = mensagem;

    placeholder.append(
      simbolo,
      tituloElemento,
      texto
    );

    placeholder.hidden = false;
    m3uVideo.hidden = true;

  }


  function reproduzirM3U(canal) {

    canalPlaylistAtual = canal;

    reproduzirEndereco(canal.url, canal.nome);

    renderizarPlaylist();

  }


  function reproduzirEndereco(endereco, nome) {

    if (!validarEndereco(endereco)) {

      m3uPlayerStatus.textContent =
        "Endereço inválido.";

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
        "Falha na reprodução. Verifique o endereço, formato, CORS ou permissões.";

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
        m3uPlayerStatus.textContent = "Transmissão pausada.";
      }

    };

    const suporteNativo =
      m3uVideo.canPlayType(
        "application/vnd.apple.mpegurl"
      );

    if (suporteNativo) {

      m3uVideo.src = endereco;

      m3uVideo.play().catch(() => {

        m3uPlayerStatus.textContent =
          "Pronto para reproduzir. Pressione Play.";

      });

      return;

    }

    if (window.Hls && Hls.isSupported()) {

      hlsInstance = new Hls({

        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30

      });

      hlsInstance.loadSource(endereco);
      hlsInstance.attachMedia(m3uVideo);

      hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {

        m3uVideo.play().catch(() => {

          m3uPlayerStatus.textContent =
            "Transmissão carregada. Pressione Play.";

        });

      });

      hlsInstance.on(Hls.Events.ERROR, (event, data) => {

        if (data.fatal) {

          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {

            m3uPlayerStatus.textContent =
              "Erro de rede. Verifique o endereço e a disponibilidade.";

          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {

            m3uPlayerStatus.textContent =
              "Erro de mídia. Tentando recuperar...";

            hlsInstance.recoverMediaError();

          } else {

            m3uPlayerStatus.textContent =
              "Não foi possível reproduzir esta transmissão.";

            destruirHLS();

          }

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

    reproduzirEndereco(endereco, "Transmissão direta");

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

  let instalacaoPendente = null;

  window.addEventListener("beforeinstallprompt", evento => {

    evento.preventDefault();

    instalacaoPendente = evento;

    const botao = $("install-app-button");

    if (botao) {
      botao.hidden = false;
    }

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

  renderizarPlaylist();

})();
