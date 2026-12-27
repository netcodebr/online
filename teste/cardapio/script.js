"use strict";

/* =====================================================
   1. CARDÁPIO, STATUS, NOTIFICAÇÕES E MANUTENÇÃO
   (roda apenas na página inicial)
===================================================== */

(function cardapioPrincipal() {
  const URL_CARDAPIO = "./cardapio.json";
  const PASTA_IMAGENS = "./img/";
  const URL_NOTIFICACAO = "./notificacao.json?v=3";
  const URL_INFORMACOES = "./informacoes.json?v=1";
  const URL_MANUTENCAO = "./manutencao.json?v=1";

  const CHAVE_NOTIFICACAO = "chaves_burguer_notificacao_exibida";

  let ultimoFocoLightbox = null;
  let ultimoFocoNotificacao = null;

  function mostrarMensagem(texto) {
    const elemento = document.getElementById("mensagem");

    if (elemento) {
      elemento.textContent = texto;
    }
  }

  /* ==============================
     FUSO HORÁRIO (SÃO PAULO)
  ============================== */

  function partesHorarioSaoPaulo(agora = new Date()) {
    const partes = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(agora);

    const mapa = Object.fromEntries(partes.map(p => [p.type, p.value]));
    const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

    return {
      dia: dias[mapa.weekday],
      hora: Number(mapa.hour),
      minuto: Number(mapa.minute),
      dataISO: `${mapa.year}-${mapa.month}-${mapa.day}`
    };
  }

  /* ==============================
     MODO DE MANUTENÇÃO
  ============================== */

  async function verificarManutencao() {
    try {
      const resposta = await fetch(URL_MANUTENCAO, {
        cache: "no-store"
      });

      if (!resposta.ok) return false;

      const dados = await resposta.json();

      return dados?.ativo === true;

    } catch (erro) {
      console.warn("Não foi possível consultar o modo de manutenção:", erro);

      // Se não conseguir consultar, mantém o cardápio disponível.
      return false;
    }
  }

  /* ==============================
     LIGHTBOX (AMPLIAR PÁGINA)
  ============================== */

  function fecharLightbox() {
    const modal = document.getElementById("modalLightbox");
    const imagem = document.getElementById("lightboxImagem");

    if (!modal || modal.hidden) return;

    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");

    if (imagem) {
      imagem.src = "";
      imagem.alt = "";
    }

    document.body.classList.remove("lightbox-aberta");

    if (ultimoFocoLightbox && typeof ultimoFocoLightbox.focus === "function") {
      ultimoFocoLightbox.focus();
    }
    ultimoFocoLightbox = null;
  }

  function abrirLightbox(src, alt, legendaTexto = "") {
    const modal = document.getElementById("modalLightbox");
    const imagem = document.getElementById("lightboxImagem");
    const legenda = document.getElementById("lightboxLegenda");
    const fechar = document.getElementById("fecharLightbox");

    if (!modal || !imagem || !legenda || !fechar) {
      window.open(src, "_blank", "noopener");
      return;
    }

    ultimoFocoLightbox = document.activeElement;

    imagem.src = src;
    imagem.alt = alt;
    legenda.textContent = legendaTexto || alt;

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("lightbox-aberta");

    fechar.onclick = fecharLightbox;
    modal.onclick = evento => {
      if (evento.target === modal) {
        fecharLightbox();
      }
    };
    fechar.focus();
  }

  /* ==============================
     CARDÁPIO
  ============================== */

  function criarCard(pagina, indice) {
    const card = document.createElement("article");
    card.className = "card-cardapio item-cardapio";

    const imagem = document.createElement("img");

    imagem.src = PASTA_IMAGENS + encodeURIComponent(pagina.arquivo);
    imagem.alt = pagina.nome || `Página ${indice + 1}`;
    imagem.loading = indice < 2 ? "eager" : "lazy";
    imagem.decoding = "async";

    imagem.onerror = function () {
      card.innerHTML = "";

      const erro = document.createElement("div");
      erro.className = "erro-imagem";
      erro.textContent = "Não foi possível carregar esta imagem.";

      card.appendChild(erro);
    };

    if (pagina.versao) {
      imagem.src += `?v=${encodeURIComponent(pagina.versao)}`;
    }

    // Toque na página para ampliar no modal (mantém href para acessibilidade)
    const ampliar = document.createElement("a");
    ampliar.href = imagem.src;
    ampliar.target = "_blank";
    ampliar.rel = "noopener";
    ampliar.setAttribute("aria-label", `Ampliar ${imagem.alt}`);
    ampliar.addEventListener("click", evento => {
      evento.preventDefault();
      abrirLightbox(imagem.src, imagem.alt, pagina.nome || "");
    });
    ampliar.appendChild(imagem);
    card.appendChild(ampliar);

    if (pagina.nome) {
      const informacoes = document.createElement("div");
      informacoes.className = "item-info";

      const titulo = document.createElement("h3");
      titulo.textContent = pagina.nome;

      informacoes.appendChild(titulo);
      card.appendChild(informacoes);
    }

    return card;
  }

  async function carregarCardapio() {
    const area = document.getElementById("cardapio");

    if (!area) return;

    try {
      const resposta = await fetch(URL_CARDAPIO, {
        cache: "no-store"
      });

      if (!resposta.ok) {
        throw new Error("Não foi possível acessar o cardápio.");
      }

      const dados = await resposta.json();

      const paginas = Array.isArray(dados)
        ? dados
        : dados?.paginas;

      if (!Array.isArray(paginas)) {
        throw new Error("O arquivo do cardápio está inválido.");
      }

      area.innerHTML = "";

      const validas = paginas.filter(pagina =>
        pagina &&
        typeof pagina.arquivo === "string" &&
        /\.(png|webp|jpg|jpeg)$/i.test(pagina.arquivo) &&
        /^[a-zA-Z0-9._-]+$/.test(pagina.arquivo)
      );

      if (!validas.length) {
        mostrarMensagem("Nosso cardápio está sendo atualizado.");
        return;
      }

      mostrarMensagem("");

      validas.forEach((pagina, indice) => {
        area.appendChild(criarCard(pagina, indice));
      });

    } catch (erro) {
      console.error("Erro ao carregar cardápio:", erro);

      mostrarMensagem(
        "Não foi possível carregar o cardápio. Tente novamente mais tarde."
      );
    }
  }

  /* ==============================
     ABERTO OU FECHADO
  ============================== */

  const DIAS_SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

  // Retorna true (aberto), false (fechado) ou null (texto não reconhecido)
  function lojaAberta(dias, horario, agora = new Date()) {
    const limparTexto = texto => texto.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/-feira/g, "").trim();

    const horas = limparTexto(horario)
      .match(/^(?:das )?(\d{1,2})(?:[h:](\d{2})?)?\s*(?:as|a|-)\s*(\d{1,2})(?:[h:](\d{2})?)?$/);

    if (!horas) return null;

    let ativos;
    const textoDias = limparTexto(dias);

    if (textoDias === "todos os dias") {
      ativos = [0, 1, 2, 3, 4, 5, 6];
    } else {
      const faixa = textoDias.match(/^(?:de )?(\w+) (?:a|ate) (\w+)$/);
      if (!faixa) return null;

      const inicio = DIAS_SEMANA.indexOf(faixa[1]);
      const fim = DIAS_SEMANA.indexOf(faixa[2]);
      if (inicio < 0 || fim < 0) return null;

      const total = (fim - inicio + 7) % 7 + 1;
      ativos = Array.from({ length: total }, (_, i) => (inicio + i) % 7);
    }

    const sp = partesHorarioSaoPaulo(agora);
    const dia = sp.dia;
    const minuto = sp.hora * 60 + sp.minuto;
    const abre = Number(horas[1]) * 60 + Number(horas[2] || 0);
    const fecha = Number(horas[3]) * 60 + Number(horas[4] || 0);

    if (abre < fecha) {
      return ativos.includes(dia) && minuto >= abre && minuto < fecha;
    }

    // Passa da meia-noite: a madrugada pertence ao dia anterior
    return (ativos.includes(dia) && minuto >= abre) ||
      (ativos.includes((dia + 6) % 7) && minuto < fecha);
  }

  function atualizarStatusLoja(dias, horario) {
    const status = document.querySelector(".status-loja");
    const texto = document.getElementById("textoStatus");
    const aberta = lojaAberta(dias, horario);

    if (!status || !texto || aberta === null) return;

    texto.textContent = aberta ? "Aberto agora" : "Fechado agora";
    status.classList.toggle("fechada", !aberta);
  }

  /* ==============================
     INFORMAÇÕES DA LOJA
  ============================== */

  function criarLinkInstagram(valor) {
    const texto = String(valor || "").trim();

    if (!texto) return "";

    let url;

    if (/^https?:\/\//i.test(texto)) {
      url = texto;
    } else {
      const usuario = texto.replace(/^@/, "");

      if (!/^[a-zA-Z0-9._]+$/.test(usuario)) {
        return "";
      }

      url = `https://www.instagram.com/${usuario}/`;
    }

    try {
      const endereco = new URL(url);

      if (
        endereco.protocol !== "https:" ||
        !["instagram.com", "www.instagram.com"].includes(endereco.hostname)
      ) {
        return "";
      }

      return endereco.href;
    } catch {
      return "";
    }
  }

  function criarLinkWhatsApp(valor) {
    const numero = String(valor || "").replace(/\D/g, "");

    if (numero.length < 12 || numero.length > 15) {
      return "";
    }

    return `https://wa.me/${numero}`;
  }

  function exibirElemento(id, visivel) {
    const elemento = document.getElementById(id);

    if (elemento) {
      elemento.hidden = !visivel;
    }
  }

  async function carregarInformacoesLoja() {
    const secao = document.getElementById("informacoesLoja");

    if (!secao) return;

    try {
      const resposta = await fetch(URL_INFORMACOES, {
        cache: "no-store"
      });

      if (!resposta.ok) {
        throw new Error("Não foi possível carregar as informações da loja.");
      }

      const dados = await resposta.json();

      const dias = String(dados.dias || "").trim();
      const horario = String(dados.horario || "").trim();
      const endereco = String(dados.endereco || "").trim();

      const instagram = criarLinkInstagram(dados.instagram);
      const whatsapp = criarLinkWhatsApp(dados.whatsapp);

      const diasElemento = document.getElementById("diasFuncionamento");
      const horarioElemento = document.getElementById("horarioFuncionamento");

      const linkInstagram = document.getElementById("linkInstagram");
      const linkWhatsApp = document.getElementById("linkWhatsApp");
      const linkMapa = document.getElementById("linkMapa");

      const enderecoElemento = document.getElementById("enderecoLoja");

      diasElemento.textContent = dias;
      horarioElemento.textContent = horario;

      exibirElemento("diasFuncionamento", Boolean(dias));
      exibirElemento("horarioFuncionamento", Boolean(horario));

      if (instagram) {
        linkInstagram.href = instagram;
        linkInstagram.hidden = false;
      } else {
        linkInstagram.hidden = true;
      }

      if (whatsapp) {
        linkWhatsApp.href = whatsapp;
        linkWhatsApp.hidden = false;
      } else {
        linkWhatsApp.hidden = true;
      }

      if (endereco) {
        enderecoElemento.textContent = endereco;

        linkMapa.href =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(endereco);

        linkMapa.hidden = false;
      } else {
        linkMapa.hidden = true;
      }

      const botaoPedir = document.getElementById("botaoPedir");

      if (botaoPedir && whatsapp) {
        botaoPedir.href = `${whatsapp}?text=${encodeURIComponent("Olá! Quero fazer um pedido.")}`;
        botaoPedir.hidden = false;
        document.body.classList.add("com-botao-pedir");
      }

      atualizarStatusLoja(dias, horario);
      setInterval(() => atualizarStatusLoja(dias, horario), 60000);

      const temFuncionamento = Boolean(dias || horario);
      const temContato = Boolean(instagram || whatsapp || endereco);

      exibirElemento("grupoFuncionamento", temFuncionamento);
      exibirElemento("grupoContato", temContato);

      secao.hidden = !temFuncionamento && !temContato;

    } catch (erro) {
      console.warn("Erro ao carregar informações da loja:", erro);
      secao.hidden = true;
    }
  }

  /* ==============================
     NOTIFICAÇÕES
  ============================== */

  function criarIdentificadorNotificacao(dados) {
    return JSON.stringify({
      titulo: String(dados.titulo || "").trim(),
      mensagem: String(dados.mensagem || "").trim(),
      validade: String(dados.validade || "").trim()
    });
  }

  function notificacaoJaExibida(identificador) {
    try {
      return localStorage.getItem(CHAVE_NOTIFICACAO) === identificador;
    } catch (erro) {
      console.warn("Não foi possível consultar o armazenamento.", erro);
      return false;
    }
  }

  function registrarNotificacaoExibida(identificador) {
    try {
      localStorage.setItem(CHAVE_NOTIFICACAO, identificador);
      return true;
    } catch (erro) {
      console.warn("Não foi possível registrar a notificação.", erro);
      return false;
    }
  }

  function fecharNotificacao(restaurarFoco = true) {
    const modal = document.getElementById("modalNotificacao");

    if (!modal || modal.hidden) return;

    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");

    document.body.classList.remove("notificacao-aberta");

    if (
      restaurarFoco &&
      ultimoFocoNotificacao &&
      typeof ultimoFocoNotificacao.focus === "function"
    ) {
      ultimoFocoNotificacao.focus();
    }
    ultimoFocoNotificacao = null;
  }

  async function carregarNotificacao() {
    try {
      const resposta = await fetch(URL_NOTIFICACAO, {
        cache: "no-store"
      });

      if (!resposta.ok) return null;

      const dados = await resposta.json();

      if (!dados || dados.ativo !== true) {
        return null;
      }

      const textoTitulo = String(dados.titulo || "").trim();
      const textoMensagem = String(dados.mensagem || "").trim();
      const validade = String(dados.validade || "").trim();

      if (!textoTitulo || !textoMensagem) {
        return null;
      }

      if (validade) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(validade)) {
          return null;
        }

        const dataValidade = new Date(`${validade}T00:00:00`);
        const hojeSaoPaulo = partesHorarioSaoPaulo().dataISO;

        if (
          Number.isNaN(dataValidade.getTime()) ||
          hojeSaoPaulo > validade
        ) {
          return null;
        }
      }

      const identificador = criarIdentificadorNotificacao({
        titulo: textoTitulo,
        mensagem: textoMensagem,
        validade
      });

      if (notificacaoJaExibida(identificador)) {
        return null;
      }

      return {
        identificador,
        titulo: textoTitulo,
        mensagem: textoMensagem
      };

    } catch (erro) {
      console.warn("Não foi possível carregar a notificação:", erro);
      return null;
    }
  }

  function exibirNotificacao(notificacao) {
    const modal = document.getElementById("modalNotificacao");
    const titulo = document.getElementById("notificacaoTituloPublico");
    const mensagem = document.getElementById("notificacaoMensagemPublica");
    const fechar = document.getElementById("fecharNotificacao");
    const confirmar = document.getElementById("confirmarNotificacao");

    if (!modal || !titulo || !mensagem || !fechar || !confirmar) {
      return;
    }

    ultimoFocoNotificacao = document.activeElement;

    titulo.textContent = notificacao.titulo;
    mensagem.textContent = notificacao.mensagem;

    registrarNotificacaoExibida(notificacao.identificador);

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");

    document.body.classList.add("notificacao-aberta");

    fechar.onclick = () => fecharNotificacao(true);

    confirmar.onclick = () => {
      fecharNotificacao(false);

      document.getElementById("titulo-cardapio")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

    modal.onclick = evento => {
      if (evento.target === modal) {
        fecharNotificacao(true);
      }
    };

    confirmar.focus();
  }

  /* ==============================
     TECLA ESCAPE (MODAIS)
  ============================== */

  document.addEventListener("keydown", evento => {
    if (evento.key !== "Escape") return;

    fecharLightbox();
    fecharNotificacao(true);
  });

  /* ==============================
     INICIALIZAÇÃO (SÓ NA PÁGINA INICIAL)
  ============================== */

  document.addEventListener("DOMContentLoaded", async () => {
    if (!document.getElementById("cardapio")) return;

    const promessaManutencao = verificarManutencao();
    const promessaCardapio = carregarCardapio();
    const promessaInformacoes = carregarInformacoesLoja();
    const promessaNotificacao = carregarNotificacao();

    const manutencaoAtiva = await promessaManutencao;

    if (manutencaoAtiva) {
      window.location.replace("./manutencao.html");
      return;
    }

    document.documentElement.classList.remove("verificando");

    await Promise.all([promessaCardapio, promessaInformacoes]);

    const notificacao = await promessaNotificacao;
    if (notificacao) {
      exibirNotificacao(notificacao);
    }
  });
})();

/* =====================================================
   2. DADOS INSTITUCIONAIS
   (roda apenas nas páginas internas: sobre, contato)
===================================================== */

(async function atualizarDadosInstitucionais() {
  if (!document.body.classList.contains("pagina-interna")) return;

  function formatarTelefone(numero) {
    const digitos = String(numero || "").replace(/\D/g, "");

    if (digitos.length === 13 && digitos.startsWith("55")) {
      return `+55 ${digitos.slice(2, 4)} ${digitos.slice(4, 9)}-${digitos.slice(9)}`;
    }

    if (digitos.length === 12 && digitos.startsWith("55")) {
      return `+55 ${digitos.slice(2, 4)} ${digitos.slice(4, 8)}-${digitos.slice(8)}`;
    }

    return digitos ? `+${digitos}` : "";
  }

  function resolverInstagram(valor) {
    const texto = String(valor || "").trim();
    if (!texto) return null;

    let usuario = "";
    let href = "";

    if (/^https?:\/\//i.test(texto)) {
      try {
        const url = new URL(texto);
        if (
          url.protocol === "https:" &&
          ["instagram.com", "www.instagram.com", "m.instagram.com"].includes(url.hostname)
        ) {
          href = url.href;
          const partes = url.pathname.split("/").filter(Boolean);
          usuario = partes[0] ? `@${partes[0]}` : "Instagram";
        }
      } catch {
        return null;
      }
    } else {
      const limpo = texto.replace(/^@/, "");
      if (/^[a-zA-Z0-9._]+$/.test(limpo)) {
        usuario = `@${limpo}`;
        href = `https://www.instagram.com/${limpo}/`;
      }
    }

    return href ? { usuario, href } : null;
  }

  try {
    const resposta = await fetch("./informacoes.json?v=1", {
      cache: "no-store"
    });

    if (!resposta.ok) return;

    const dados = await resposta.json();
    if (!dados || typeof dados !== "object") return;

    const whatsappDigitos = String(dados.whatsapp || "").replace(/\D/g, "");
    if (whatsappDigitos.length >= 12 && whatsappDigitos.length <= 15) {
      const urlWhatsApp = `https://wa.me/${whatsappDigitos}`;
      const linkNumero = document.getElementById("contatoWhatsAppLink");
      const botaoWhatsApp = document.getElementById("contatoWhatsAppBotao");

      if (linkNumero) {
        linkNumero.href = urlWhatsApp;
        linkNumero.textContent = formatarTelefone(whatsappDigitos);
      }

      if (botaoWhatsApp) {
        botaoWhatsApp.href = urlWhatsApp;
      }
    }

    const ig = resolverInstagram(dados.instagram);
    const linkInstagram = document.getElementById("contatoInstagramLink");
    if (ig && linkInstagram) {
      linkInstagram.href = ig.href;
      linkInstagram.textContent = ig.usuario;
    }

    const endereco = String(dados.endereco || "").trim();
    if (endereco) {
      const textoEndereco = document.getElementById("contatoEnderecoTexto");
      const linkMapa = document.getElementById("contatoMapaBotao");
      const sobreEndereco = document.getElementById("sobreEnderecoTexto");

      if (textoEndereco) textoEndereco.textContent = `${endereco}.`;
      if (sobreEndereco) sobreEndereco.textContent = `${endereco}.`;
      if (linkMapa) {
        linkMapa.href =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(endereco);
      }
    }

    const dias = String(dados.dias || "").trim();
    const horario = String(dados.horario || "").trim();
    const textoFuncionamento = document.getElementById("contatoFuncionamentoTexto");
    if (textoFuncionamento && (dias || horario)) {
      textoFuncionamento.textContent = [dias, horario].filter(Boolean).join(", ") + ".";
    }
  } catch (erro) {
    console.warn("Não foi possível atualizar os dados institucionais:", erro);
  }
})();

/* =====================================================
   3. TEMAS SAZONAIS
   (roda em todas as páginas do site)
===================================================== */

(function temasSazonais() {
  // Gera o fundo do topo/hero: um brilho colorido sobre um degradê.
  const heroi = (brilho, topo, base) =>
    `radial-gradient(ellipse 70% 60% at top, ${brilho}, transparent 70%), ` +
    `linear-gradient(180deg, ${topo} 0%, ${base} 100%)`;

  const TEMAS = Object.freeze({
    // ===== LANCHES =====
    hamburguer: {
      nome: "Hambúrguer Clássico",
      destaque: "#f9a825",
      destaqueHover: "#ffc947",
      destaqueSuave: "rgba(249, 168, 37, 0.16)",
      destaqueBorda: "rgba(249, 168, 37, 0.5)",
      fundo: "#120e08",
      superficie: "#1d170f",
      superficie2: "#271f14",
      cabecalho: "rgba(18, 14, 8, 0.9)",
      heroi: heroi("rgba(249, 168, 37, 0.28)", "#2a1f12", "#120e08"),
      faixa: "linear-gradient(90deg, #8d5524 0 20%, #f9a825 20% 40%, #66bb6a 40% 60%, #ef5350 60% 80%, #8d5524 80% 100%)",
      efeito: { simbolos: ["🍔", "🍟"], cor: null, quantidade: 12 }
    },

    bacon: {
      nome: "Bacon Crocante",
      destaque: "#ef5350",
      destaqueHover: "#ff7b78",
      destaqueSuave: "rgba(239, 83, 80, 0.16)",
      destaqueBorda: "rgba(239, 83, 80, 0.5)",
      fundo: "#140a09",
      superficie: "#1f1210",
      superficie2: "#2a1a17",
      cabecalho: "rgba(20, 10, 9, 0.9)",
      heroi: heroi("rgba(239, 83, 80, 0.26)", "#2b1613", "#140a09"),
      faixa: "repeating-linear-gradient(90deg, #ef5350 0 40px, #8d3b2a 40px 80px)",
      efeito: { simbolos: ["🥓"], cor: null, quantidade: 12 }
    },

    churrasco: {
      nome: "Churrasco na Brasa",
      destaque: "#ff6f00",
      destaqueHover: "#ff8f3a",
      destaqueSuave: "rgba(255, 111, 0, 0.16)",
      destaqueBorda: "rgba(255, 111, 0, 0.5)",
      fundo: "#120806",
      superficie: "#1e110b",
      superficie2: "#2a1811",
      cabecalho: "rgba(18, 8, 6, 0.9)",
      heroi: heroi("rgba(255, 111, 0, 0.3)", "#2c1409", "#120806"),
      faixa: "linear-gradient(90deg, #3e2723, #ff6f00, #ffb300, #ff6f00, #3e2723)",
      efeito: { simbolos: ["🔥", "🍖"], cor: null, quantidade: 14 }
    },

    "frango-crocante": {
      nome: "Frango Crocante",
      destaque: "#ffb300",
      destaqueHover: "#ffc83d",
      destaqueSuave: "rgba(255, 179, 0, 0.16)",
      destaqueBorda: "rgba(255, 179, 0, 0.5)",
      fundo: "#151008",
      superficie: "#201810",
      superficie2: "#2a2014",
      cabecalho: "rgba(21, 16, 8, 0.9)",
      heroi: heroi("rgba(255, 179, 0, 0.26)", "#2a200f", "#151008"),
      faixa: "linear-gradient(90deg, #a0522d, #ffb300, #ffe082, #ffb300, #a0522d)",
      efeito: { simbolos: ["🍗"], cor: null, quantidade: 10 }
    },

    cheddar: {
      nome: "Cheddar Cremoso",
      destaque: "#ffa000",
      destaqueHover: "#ffb74d",
      destaqueSuave: "rgba(255, 160, 0, 0.16)",
      destaqueBorda: "rgba(255, 160, 0, 0.5)",
      fundo: "#151007",
      superficie: "#201809",
      superficie2: "#2a200f",
      cabecalho: "rgba(21, 16, 7, 0.9)",
      heroi: heroi("rgba(255, 160, 0, 0.28)", "#2b1f08", "#151007"),
      faixa: "linear-gradient(90deg, #ff8f00, #ffd54f, #ff8f00, #ffd54f, #ff8f00)",
      efeito: { simbolos: ["🧀"], cor: null, quantidade: 10 }
    },

    picante: {
      nome: "Pimenta e Jalapeño",
      destaque: "#ff3d00",
      destaqueHover: "#ff6a3d",
      destaqueSuave: "rgba(255, 61, 0, 0.16)",
      destaqueBorda: "rgba(255, 61, 0, 0.5)",
      fundo: "#120605",
      superficie: "#1e0c0a",
      superficie2: "#2a1210",
      cabecalho: "rgba(18, 6, 5, 0.9)",
      heroi: heroi("rgba(255, 61, 0, 0.32)", "#2e0e08", "#120605"),
      faixa: "linear-gradient(90deg, #2e7d32, #ff3d00, #ffea00, #ff3d00, #2e7d32)",
      efeito: { simbolos: ["🌶️", "🔥"], cor: null, quantidade: 14 }
    },

    vegetariano: {
      nome: "Verde da Horta",
      destaque: "#7cb342",
      destaqueHover: "#9ccc65",
      destaqueSuave: "rgba(124, 179, 66, 0.16)",
      destaqueBorda: "rgba(124, 179, 66, 0.5)",
      fundo: "#0a120b",
      superficie: "#111b12",
      superficie2: "#18251a",
      cabecalho: "rgba(10, 18, 11, 0.9)",
      heroi: heroi("rgba(124, 179, 66, 0.28)", "#14261a", "#0a120b"),
      faixa: "linear-gradient(90deg, #33691e, #7cb342, #dce775, #7cb342, #33691e)",
      efeito: { simbolos: ["🥬", "🥕", "🍅"], cor: null, quantidade: 12 }
    },

    milkshake: {
      nome: "Milkshake Gelado",
      destaque: "#4dd0e1",
      destaqueHover: "#80deea",
      destaqueSuave: "rgba(77, 208, 225, 0.16)",
      destaqueBorda: "rgba(77, 208, 225, 0.5)",
      fundo: "#0a1215",
      superficie: "#11191d",
      superficie2: "#182329",
      cabecalho: "rgba(10, 18, 21, 0.9)",
      heroi: heroi("rgba(77, 208, 225, 0.26)", "#122a31", "#0a1215"),
      faixa: "linear-gradient(90deg, #f8bbd0, #fff8e1, #4dd0e1, #fff8e1, #f8bbd0)",
      efeito: { simbolos: ["🥤", "🍓", "🍦"], cor: null, quantidade: 12 }
    },

    // ===== PROMOÇÕES =====
    promocao: {
      nome: "Promoção Relâmpago",
      destaque: "#ffea00",
      destaqueHover: "#fff176",
      destaqueSuave: "rgba(255, 234, 0, 0.16)",
      destaqueBorda: "rgba(255, 234, 0, 0.6)",
      fundo: "#120303",
      superficie: "#1e0707",
      superficie2: "#2a0c0c",
      cabecalho: "rgba(18, 3, 3, 0.92)",
      heroi: heroi("rgba(255, 23, 68, 0.38)", "#3a0808", "#120303"),
      faixa: "repeating-linear-gradient(45deg, #ffea00 0 18px, #d50000 18px 36px)",
      efeito: { simbolos: ["⚡", "💥", "🔥"], cor: "#ffea00", quantidade: 16 }
    },

    combo: {
      nome: "Combo Dobrado",
      destaque: "#ff9800",
      destaqueHover: "#ffb74d",
      destaqueSuave: "rgba(255, 152, 0, 0.16)",
      destaqueBorda: "rgba(255, 152, 0, 0.55)",
      fundo: "#100b06",
      superficie: "#1b130b",
      superficie2: "#251a0f",
      cabecalho: "rgba(16, 11, 6, 0.9)",
      heroi: heroi("rgba(255, 152, 0, 0.3)", "#2a1a08", "#100b06"),
      faixa: "linear-gradient(90deg, #ff9800, #ffeb3b, #ff5722, #ffeb3b, #ff9800)",
      efeito: { simbolos: ["🍔", "🍟", "🥤"], cor: null, quantidade: 14 }
    },

    "black-friday": {
      nome: "Black Friday",
      destaque: "#ffd600",
      destaqueHover: "#ffe54d",
      destaqueSuave: "rgba(255, 214, 0, 0.14)",
      destaqueBorda: "rgba(255, 214, 0, 0.55)",
      fundo: "#000000",
      superficie: "#0d0d0d",
      superficie2: "#161616",
      cabecalho: "rgba(0, 0, 0, 0.94)",
      heroi: heroi("rgba(255, 214, 0, 0.2)", "#101010", "#000000"),
      faixa: "linear-gradient(90deg, #000 0 30%, #ffd600 30% 70%, #000 70% 100%)",
      efeito: { simbolos: ["🏷️", "💰", "%"], cor: "#ffd600", quantidade: 14 }
    },

    // ===== DATAS =====
    natal: {
      nome: "Natal",
      destaque: "#e53935",
      destaqueHover: "#ff5252",
      destaqueSuave: "rgba(229, 57, 53, 0.16)",
      destaqueBorda: "rgba(229, 57, 53, 0.5)",
      fundo: "#0b1510",
      superficie: "#132119",
      superficie2: "#1a2c22",
      cabecalho: "rgba(11, 21, 16, 0.88)",
      heroi: heroi("rgba(46, 125, 50, 0.38)", "#17301f", "#0b1510"),
      faixa: "linear-gradient(90deg, #c62828 0 33%, #ffffff 33% 66%, #2e7d32 66% 100%)",
      efeito: { simbolos: ["❄", "❅", "❆"], cor: "#ffffff", quantidade: 30 }
    },

    "ano-novo": {
      nome: "Ano Novo",
      destaque: "#d4af37",
      destaqueHover: "#f5d76e",
      destaqueSuave: "rgba(212, 175, 55, 0.16)",
      destaqueBorda: "rgba(212, 175, 55, 0.5)",
      fundo: "#07080c",
      superficie: "#101218",
      superficie2: "#181b24",
      cabecalho: "rgba(7, 8, 12, 0.9)",
      heroi: heroi("rgba(212, 175, 55, 0.28)", "#161923", "#07080c"),
      faixa: "linear-gradient(90deg, #8d6e1f, #f5d76e, #d4af37, #f5d76e, #8d6e1f)",
      efeito: { simbolos: ["✦", "✧", "★"], cor: "#f5d76e", quantidade: 26 }
    },

    pascoa: {
      nome: "Páscoa",
      destaque: "#f48fb1",
      destaqueHover: "#f8bbd0",
      destaqueSuave: "rgba(244, 143, 177, 0.16)",
      destaqueBorda: "rgba(244, 143, 177, 0.5)",
      fundo: "#14110f",
      superficie: "#1d1816",
      superficie2: "#251e1b",
      cabecalho: "rgba(20, 17, 15, 0.9)",
      heroi:
        "radial-gradient(ellipse 60% 60% at 30% 0%, rgba(244, 143, 177, 0.25), transparent 70%), " +
        "radial-gradient(ellipse 60% 60% at 75% 0%, rgba(129, 199, 132, 0.22), transparent 70%), " +
        "linear-gradient(180deg, #221b18 0%, #14110f 100%)",
      faixa: "linear-gradient(90deg, #f48fb1, #fff59d, #81c784, #90caf9)",
      efeito: { simbolos: ["🌸", "🌷", "🌼"], cor: null, quantidade: 14 }
    },

    "festa-junina": {
      nome: "Festa Junina",
      destaque: "#ff7043",
      destaqueHover: "#ff8a65",
      destaqueSuave: "rgba(255, 112, 67, 0.16)",
      destaqueBorda: "rgba(255, 112, 67, 0.5)",
      fundo: "#140d08",
      superficie: "#1f150e",
      superficie2: "#281b12",
      cabecalho: "rgba(20, 13, 8, 0.9)",
      heroi: heroi("rgba(255, 202, 40, 0.25)", "#2a1a0e", "#140d08"),
      faixa:
        "repeating-linear-gradient(90deg, #ffca28 0 60px, #ff7043 60px 120px, " +
        "#66bb6a 120px 180px, #42a5f5 180px 240px)",
      efeito: { simbolos: ["✨", "⭐"], cor: "#ffca28", quantidade: 18 }
    },

    halloween: {
      nome: "Halloween",
      destaque: "#ff9100",
      destaqueHover: "#ffab40",
      destaqueSuave: "rgba(255, 145, 0, 0.16)",
      destaqueBorda: "rgba(255, 145, 0, 0.5)",
      fundo: "#0c0710",
      superficie: "#150d1a",
      superficie2: "#1d1325",
      cabecalho: "rgba(12, 7, 16, 0.9)",
      heroi: heroi("rgba(156, 39, 176, 0.3)", "#1e0f2a", "#0c0710"),
      faixa: "repeating-linear-gradient(90deg, #ff9100 0 30px, #1a1a1a 30px 60px, #7b1fa2 60px 90px, #1a1a1a 90px 120px)",
      efeito: { simbolos: ["🎃", "🦇", "👻"], cor: null, quantidade: 12 }
    },

    "dia-dos-namorados": {
      nome: "Dia dos Namorados",
      destaque: "#ec407a",
      destaqueHover: "#f06292",
      destaqueSuave: "rgba(236, 64, 122, 0.16)",
      destaqueBorda: "rgba(236, 64, 122, 0.5)",
      fundo: "#130810",
      superficie: "#1d0f18",
      superficie2: "#271521",
      cabecalho: "rgba(19, 8, 16, 0.9)",
      heroi: heroi("rgba(236, 64, 122, 0.3)", "#2c0f20", "#130810"),
      faixa: "linear-gradient(90deg, #ad1457, #ff80ab, #ec407a, #ff80ab, #ad1457)",
      efeito: { simbolos: ["❤️", "💕"], cor: null, quantidade: 14 }
    },

    carnaval: {
      nome: "Carnaval",
      destaque: "#e040fb",
      destaqueHover: "#ea80fc",
      destaqueSuave: "rgba(224, 64, 251, 0.16)",
      destaqueBorda: "rgba(224, 64, 251, 0.5)",
      fundo: "#0c0712",
      superficie: "#160d1d",
      superficie2: "#1f1428",
      cabecalho: "rgba(12, 7, 18, 0.9)",
      heroi: heroi("rgba(224, 64, 251, 0.3)", "#250f33", "#0c0712"),
      faixa: "linear-gradient(90deg, #e040fb, #00e676, #ffd600, #00b0ff, #e040fb)",
      efeito: { simbolos: ["🎭", "🎉", "🎊"], cor: null, quantidade: 16 }
    },

    "dia-dos-pais": {
      nome: "Dia dos Pais",
      destaque: "#42a5f5",
      destaqueHover: "#64b5f6",
      destaqueSuave: "rgba(66, 165, 245, 0.16)",
      destaqueBorda: "rgba(66, 165, 245, 0.5)",
      fundo: "#070b12",
      superficie: "#0e1521",
      superficie2: "#152032",
      cabecalho: "rgba(7, 11, 18, 0.9)",
      heroi: heroi("rgba(66, 165, 245, 0.28)", "#0f1f35", "#070b12"),
      faixa: "linear-gradient(90deg, #0d47a1, #42a5f5, #bbdefb, #42a5f5, #0d47a1)",
      efeito: { simbolos: ["👔", "🍔", "🎁"], cor: null, quantidade: 10 }
    }
  });

  // Variáveis lidas pelo style.css (index) e pelo institucional.css (páginas internas).
  const VARIAVEIS_NOMES = Object.freeze([
    "--destaque",
    "--dourado",
    "--destaque-hover",
    "--destaque-suave",
    "--borda-destaque",
    "--fundo",
    "--superficie",
    "--superficie-2",
    "--fundo-card"
  ]);

  const ESTILOS_BASE = `
    @keyframes tema-cair {
      from { transform: translate3d(0, -10vh, 0); }
      to { transform: translate3d(var(--sway, 0px), 115vh, 0); }
    }
    #tema-efeitos {
      position: fixed;
      inset: 0;
      z-index: 1;
      overflow: hidden;
      pointer-events: none;
    }
    .tema-particula {
      position: absolute;
      top: 0;
      opacity: 0.6;
      line-height: 1;
      animation: tema-cair linear infinite;
      will-change: transform;
      user-select: none;
    }
  `;

  const reduzirMovimento = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const aleatorio = (min, max) => Math.random() * (max - min) + min;

  function montarEstilosTema(id, tema) {
    return `
      html[data-tema="${id}"] .topo,
      html[data-tema="${id}"] .rodape {
        background: ${tema.cabecalho};
      }
      html[data-tema="${id}"] .topo::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 5px;
        background: ${tema.faixa};
      }
      html[data-tema="${id}"] .apresentacao,
      html[data-tema="${id}"] .notificacao-modal {
        background: ${tema.heroi};
      }
    `;
  }

  function obterEstiloTema() {
    let estilo = document.getElementById("tema-estilos");
    if (!estilo) {
      estilo = document.createElement("style");
      estilo.id = "tema-estilos";
      document.head.append(estilo);
    }
    return estilo;
  }

  function limparTema() {
    const raiz = document.documentElement;
    VARIAVEIS_NOMES.forEach(nome => raiz.style.removeProperty(nome));
    raiz.removeAttribute("data-tema");

    const estilo = document.getElementById("tema-estilos");
    if (estilo) estilo.remove();

    const efeitos = document.getElementById("tema-efeitos");
    if (efeitos) efeitos.remove();
  }

  function criarEfeitos(efeito) {
    if (!efeito || reduzirMovimento()) return;

    const container = document.createElement("div");
    container.id = "tema-efeitos";
    container.setAttribute("aria-hidden", "true");

    const total = window.innerWidth < 600
      ? Math.round(efeito.quantidade / 2)
      : efeito.quantidade;

    for (let i = 0; i < total; i++) {
      const particula = document.createElement("span");
      particula.className = "tema-particula";
      particula.textContent = efeito.simbolos[i % efeito.simbolos.length];
      particula.style.left = `${aleatorio(0, 100)}%`;
      particula.style.fontSize = `${aleatorio(10, 20)}px`;
      particula.style.animationDuration = `${aleatorio(9, 18)}s`;
      particula.style.animationDelay = `-${aleatorio(0, 18)}s`;
      particula.style.setProperty("--sway", `${aleatorio(-40, 40)}px`);

      if (efeito.cor) particula.style.color = efeito.cor;

      container.append(particula);
    }

    document.body.append(container);
  }

  function aplicar(id) {
    limparTema();

    const tema = TEMAS[id];

    if (!tema) {
      document.dispatchEvent(new CustomEvent("tema-aplicado", { detail: { id: "nenhum" } }));
      return;
    }

    const raiz = document.documentElement;
    raiz.setAttribute("data-tema", id);

    const variaveis = {
      "--destaque": tema.destaque,
      "--dourado": tema.destaque,
      "--destaque-hover": tema.destaqueHover,
      "--destaque-suave": tema.destaqueSuave,
      "--borda-destaque": tema.destaqueBorda,
      "--fundo": tema.fundo,
      "--superficie": tema.superficie,
      "--superficie-2": tema.superficie2,
      "--fundo-card": tema.superficie
    };

    Object.entries(variaveis).forEach(([nome, valor]) => {
      raiz.style.setProperty(nome, valor);
    });

    const estilo = obterEstiloTema();
    estilo.textContent = ESTILOS_BASE + montarEstilosTema(id, tema);

    criarEfeitos(tema.efeito);

    document.dispatchEvent(new CustomEvent("tema-aplicado", { detail: { id } }));
  }

  function normalizar(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-");
  }

  // Aceita o ID ("ano-novo") e, por segurança, o nome ("Ano Novo").
  function resolverId(valor) {
    const id = normalizar(valor);
    if (TEMAS[id]) return id;

    const porNome = Object.keys(TEMAS).find(
      chave => normalizar(TEMAS[chave].nome) === id
    );

    return porNome || "nenhum";
  }

  async function carregarTema() {
    try {
      const resposta = await fetch(`./temas.json?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (!resposta.ok) return;

      const config = await resposta.json();
      aplicar(resolverId(config?.ativo));
    } catch (erro) {
      console.warn("Não foi possível carregar o tema sazonal:", erro);
    }
  }

  window.TemasSazonais = Object.freeze({ TEMAS, aplicar });

  carregarTema();
})();

/* =====================================================
   4. TEXTOS EDITÁVEIS (conteudo.json)
   Aplica os textos do painel nas páginas.
   Usa textContent, então nada vira HTML.
===================================================== */

(function textosEditaveis() {
  const URL_CONTEUDO = "./conteudo.json";

  function obterValor(dados, caminho) {
    return caminho.split(".").reduce(
      (atual, chave) => (atual && typeof atual === "object" ? atual[chave] : undefined),
      dados
    );
  }

  function aplicarTextos(dados) {
    document.querySelectorAll("[data-texto]").forEach(elemento => {
      const valor = obterValor(dados, elemento.dataset.texto);

      if (typeof valor === "string") {
        elemento.textContent = valor;
      }
    });
  }

  function renderizarPrivacidade(dados) {
    const area = document.getElementById("secoes-privacidade");
    const secoes = obterValor(dados, "privacidade.secoes");

    if (!area || !Array.isArray(secoes)) return;

    area.innerHTML = "";

    secoes.forEach(secao => {
      if (!secao || typeof secao !== "object") return;

      const bloco = document.createElement("section");
      bloco.className = "secao";

      const titulo = document.createElement("h2");
      titulo.textContent = String(secao.titulo || "");
      bloco.append(titulo);

      String(secao.texto || "")
        .split(/\n\s*\n/)
        .map(paragrafo => paragrafo.trim())
        .filter(Boolean)
        .forEach(paragrafo => {
          const p = document.createElement("p");
          p.textContent = paragrafo;
          bloco.append(p);
        });

      area.append(bloco);
    });
  }

  async function carregarTextos() {
    try {
      const resposta = await fetch(`${URL_CONTEUDO}?t=${Date.now()}`, {
        cache: "no-store"
      });

      if (!resposta.ok) return;

      const dados = await resposta.json();
      if (!dados || typeof dados !== "object") return;

      aplicarTextos(dados);
      renderizarPrivacidade(dados);

    } catch (erro) {
      console.warn("Não foi possível carregar os textos do site:", erro);
    }
  }

  carregarTextos();
})();