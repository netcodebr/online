
(() => {
  "use strict";

  const canais = Array.isArray(window.CANAIS)
    ? window.CANAIS
    : [];

  const $ = id => document.getElementById(id);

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

  let categoriaAtual = "Todos";
  let canalAtual = null;
  let favoritos = carregarFavoritos();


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
        : "Nenhum link cadastrado em links.js.";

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

    playerStatus.textContent =
      "Endereço inválido ou indisponível";

    fullscreenButton.disabled = true;
  }


  function abrirCanal(canal) {
    canalAtual = canal;

    currentTitle.textContent = canal.nome;

    favoriteButton.disabled = false;

    atualizarBotaoFavorito();
    renderizarCanais();

    if (!validarEndereco(canal.url)) {
      mostrarErro(
        "Confira o endereço deste canal em links.js."
      );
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
        "Página carregada — a transmissão depende do provedor";
    });

    playerSlot.appendChild(iframe);

    playerStatus.textContent = "Conectando ao endereço...";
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

    favoriteButton.setAttribute(
      "aria-label",
      favoriteButton.title
    );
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
        "Tela cheia não permitida pelo navegador ou provedor.";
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


  criarCategorias();
  selecionarCategoria("Todos");

})();
