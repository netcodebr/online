"use strict";

(function () {
  const ARQUIVO = "cardapio/conteudo.json";

  const {
    obterToken,
    base64ParaTexto,
    textoParaBase64,
    mensagemErroGitHub,
    consultarCaminho,
    salvarCaminho
  } = window.GitHubAdmin;

  const $ = id => document.getElementById(id);

  const campos = $("camposTextos");
  const botaoSalvar = $("salvarTextos");
  const botaoRecarregar = $("recarregarTextos");
  const formulario = $("formTextos");
  const status = $("statusTextos");

  let dadosCarregados = null;
  let camposAtivos = [];
  let ocupado = false;

  // Grupos de campos fixos. As seções da privacidade são adicionadas depois.
  const GRUPOS = [
    {
      titulo: "Página inicial",
      campos: [
        { caminho: "index.sobretitulo", rotulo: "Sobretítulo" },
        { caminho: "index.tituloParte1", rotulo: "Título (primeira parte)" },
        { caminho: "index.tituloDestaque", rotulo: "Título (parte colorida)" },
        { caminho: "index.subtitulo", rotulo: "Subtítulo", multilinha: true },
        { caminho: "index.tituloCardapio", rotulo: "Título da seção do cardápio" }
      ]
    },
    {
      titulo: "Sobre nós e contato",
      campos: [
        { caminho: "sobre.etiqueta", rotulo: "Etiqueta do topo" },
        { caminho: "sobre.tituloParte1", rotulo: "Título (primeira parte)" },
        { caminho: "sobre.tituloDestaque", rotulo: "Título (parte colorida)" },
        { caminho: "sobre.introducao", rotulo: "Introdução", multilinha: true },
        { caminho: "sobre.estabelecimentoTitulo", rotulo: "Título: Nosso estabelecimento" },
        { caminho: "sobre.estabelecimentoTexto", rotulo: "Texto: Nosso estabelecimento", multilinha: true },
        { caminho: "sobre.cardapioTitulo", rotulo: "Título: Consulte o cardápio" },
        { caminho: "sobre.cardapioTexto", rotulo: "Texto: Consulte o cardápio", multilinha: true },
        { caminho: "sobre.ondeTitulo", rotulo: "Título: Onde estamos" },
        { caminho: "sobre.contatoEtiqueta", rotulo: "Etiqueta da seção de contato" },
        { caminho: "sobre.contatoTitulo", rotulo: "Título da seção de contato" },
        { caminho: "sobre.contatoTexto", rotulo: "Texto da seção de contato", multilinha: true }
      ]
    },
    {
      titulo: "Página de manutenção",
      campos: [
        { caminho: "manutencao.tituloParte1", rotulo: "Título (primeira parte)" },
        { caminho: "manutencao.tituloDestaque", rotulo: "Título (parte colorida)" },
        { caminho: "manutencao.descricao", rotulo: "Descrição", multilinha: true },
        { caminho: "manutencao.mensagem", rotulo: "Mensagem", multilinha: true },
        { caminho: "manutencao.botao", rotulo: "Texto do botão" }
      ]
    },
    {
      titulo: "Política de privacidade",
      campos: [
        { caminho: "privacidade.etiqueta", rotulo: "Etiqueta do topo" },
        { caminho: "privacidade.tituloParte1", rotulo: "Título (primeira parte)" },
        { caminho: "privacidade.tituloDestaque", rotulo: "Título (parte colorida)" },
        { caminho: "privacidade.introducao", rotulo: "Introdução", multilinha: true }
      ],
      secoes: true,
      rodape: [
        { caminho: "privacidade.atualizacao", rotulo: "Texto da última atualização" }
      ]
    }
  ];

  function mostrar(mensagem, tipo = "") {
    status.textContent = mensagem;
    status.className = `status ${tipo}`.trim();
  }

  function bloquear(valor) {
    ocupado = valor;
    botaoRecarregar.disabled = valor;
    botaoSalvar.disabled = valor || !dadosCarregados;
    campos.querySelectorAll("input, textarea").forEach(campo => {
      campo.disabled = valor;
    });
  }

  function obterValor(dados, caminho) {
    return caminho.split(".").reduce(
      (atual, chave) => (atual && typeof atual === "object" ? atual[chave] : undefined),
      dados
    );
  }

  function definirValor(dados, caminho, valor) {
    const partes = caminho.split(".");
    const ultimo = partes.pop();
    const alvo = partes.reduce((atual, chave) => atual[chave], dados);
    alvo[ultimo] = valor;
  }

  function criarCampo(item, valorAtual) {
    const bloco = document.createElement("div");
    bloco.className = "campo-informacao";

    const rotulo = document.createElement("label");
    rotulo.htmlFor = `campo-${item.caminho}`;
    rotulo.textContent = item.rotulo;

    const entrada = item.multilinha
      ? document.createElement("textarea")
      : document.createElement("input");

    entrada.id = `campo-${item.caminho}`;
    entrada.value = typeof valorAtual === "string" ? valorAtual : "";
    entrada.maxLength = item.multilinha ? 1500 : 300;
    entrada.dataset.caminho = item.caminho;

    if (!item.multilinha) {
      entrada.type = "text";
    } else {
      entrada.rows = 4;
    }

    bloco.append(rotulo, entrada);
    camposAtivos.push({ caminho: item.caminho, entrada, rotulo: item.rotulo });

    return bloco;
  }

  function criarTitulo(texto) {
    const titulo = document.createElement("h3");
    titulo.className = "rotulo";
    titulo.textContent = texto;
    return titulo;
  }

  function montarFormulario(dados) {
    campos.innerHTML = "";
    camposAtivos = [];

    GRUPOS.forEach(grupo => {
      campos.append(criarTitulo(grupo.titulo));

      grupo.campos.forEach(item => {
        campos.append(criarCampo(item, obterValor(dados, item.caminho)));
      });

      if (grupo.secoes) {
        const secoes = Array.isArray(dados.privacidade?.secoes)
          ? dados.privacidade.secoes
          : [];

        secoes.forEach((secao, indice) => {
          campos.append(
            criarCampo(
              { caminho: `privacidade.secoes.${indice}.titulo`, rotulo: `Seção ${indice + 1}: título` },
              secao?.titulo
            ),
            criarCampo(
              { caminho: `privacidade.secoes.${indice}.texto`, rotulo: `Seção ${indice + 1}: texto (use uma linha em branco para separar parágrafos)`, multilinha: true },
              secao?.texto
            )
          );
        });

        (grupo.rodape || []).forEach(item => {
          campos.append(criarCampo(item, obterValor(dados, item.caminho)));
        });
      }
    });
  }

  async function carregar() {
    if (ocupado) return;

    bloquear(true);
    mostrar("Carregando textos do GitHub...", "aviso");

    try {
      const arquivo = await consultarCaminho(ARQUIVO);

      if (!arquivo) {
        throw new Error("O arquivo conteudo.json ainda não existe no repositório.");
      }

      if (arquivo.type !== "file" || !arquivo.content) {
        throw new Error("O arquivo conteudo.json não contém dados válidos.");
      }

      let dados;

      try {
        dados = JSON.parse(base64ParaTexto(arquivo.content));
      } catch {
        throw new Error("O conteudo.json está com JSON inválido. Corrija no repositório.");
      }

      if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
        throw new Error("A estrutura do conteudo.json é inválida.");
      }

      dadosCarregados = dados;
      montarFormulario(dados);
      mostrar("Textos carregados com sucesso.", "sucesso");

    } catch (erro) {
      console.error("Erro ao carregar textos:", erro);
      mostrar(`Não foi possível carregar: ${mensagemErroGitHub(erro)}`, "erro");
    } finally {
      bloquear(false);
    }
  }

  function coletarNovosDados() {
    const novos = JSON.parse(JSON.stringify(dadosCarregados));

    for (const campo of camposAtivos) {
      const valor = campo.entrada.value.trim();

      if (!valor) {
        campo.entrada.focus();
        throw new Error(`O campo "${campo.rotulo}" não pode ficar vazio.`);
      }

      definirValor(novos, campo.caminho, valor);
    }

    return novos;
  }

  async function salvar(evento) {
    evento?.preventDefault();

    if (ocupado || !dadosCarregados) return;

    let novos;

    try {
      novos = coletarNovosDados();
    } catch (erro) {
      mostrar(erro.message, "erro");
      return;
    }

    if (!obterToken()) {
      mostrar("Você ainda não está conectado. Volte ao painel principal e conecte ao GitHub.", "erro");
      return;
    }

    bloquear(true);
    mostrar("Publicando textos...", "aviso");

    try {
      const existente = await consultarCaminho(ARQUIVO);

      await salvarCaminho(
        ARQUIVO,
        textoParaBase64(JSON.stringify(novos, null, 2) + "\n"),
        "Atualizando textos das páginas",
        existente?.sha || null
      );

      dadosCarregados = novos;
      mostrar("Textos salvos e publicados. Podem levar alguns minutos para aparecer no site.", "sucesso");

    } catch (erro) {
      console.error("Erro ao salvar textos:", erro);
      mostrar(`Erro ao salvar: ${mensagemErroGitHub(erro)}`, "erro");

    } finally {
      bloquear(false);
    }
  }

  formulario.addEventListener("submit", salvar);
  botaoRecarregar.addEventListener("click", carregar);

  carregar();
})();