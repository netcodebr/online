
const CATALOG_URL = "./data/catalog.json";

const video = document.getElementById("video");
const placeholder = document.getElementById("placeholder");

let allChannels = [];
let selectedChannel = null;
let hls = null;

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function safeLogo(url) {
  try {
    const parsed = new URL(url);

    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch (error) {}

  return "";
}

function formatarData(data) {
  if (!data) return "--";

  const date = new Date(data);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleString("pt-BR");
}

async function loadCatalog() {
  $("channels").innerHTML =
    '<p class="mensagem">Carregando catálogo...</p>';

  try {
    const response = await fetch(
      CATALOG_URL + "?t=" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Não foi possível carregar data/catalog.json");
    }

    const data = await response.json();

    allChannels = Array.isArray(data.channels)
      ? data.channels
      : [];

    const summary = data.summary || {};

    $("total").textContent = summary.channels_total ?? allChannels.length;
    $("online").textContent = summary.online ?? 0;
    $("cats").textContent = summary.categories_total ?? 0;
    $("updated").textContent = formatarData(data.updated_at);

    carregarCategorias(data.categories || {});
    renderChannels();
    renderSources(data.sources || []);

    await loadHistory();

  } catch (error) {
    console.error(error);

    $("channels").innerHTML =
      '<p class="mensagem">Erro ao carregar o catálogo. Confira se data/catalog.json existe e contém JSON válido.</p>';

    $("playerError").textContent = error.message;
  }
}

function carregarCategorias(categorias) {
  const select = $("category");
  const atual = select.value;

  select.innerHTML =
    '<option value="">Todas as categorias</option>';

  Object.keys(categorias)
    .sort((a, b) => a.localeCompare(b, "pt-BR"))
    .forEach(nome => {
      const option = document.createElement("option");

      option.value = nome;
      option.textContent = nome + " (" + categorias[nome] + ")";

      select.appendChild(option);
    });

  select.value = atual;
}

function renderChannels() {
  const pesquisa = $("search").value.toLowerCase().trim();
  const categoria = $("category").value;
  const status = $("status").value;

  const filtrados = allChannels.filter(canal => {
    const nome = String(canal.name || "").toLowerCase();
    const grupo = String(canal.group || "");

    const combinaPesquisa =
      nome.includes(pesquisa) ||
      grupo.toLowerCase().includes(pesquisa);

    const combinaCategoria =
      !categoria || grupo === categoria;

    const combinaStatus =
      !status || canal.status === status;

    return combinaPesquisa && combinaCategoria && combinaStatus;
  });

  $("count").textContent =
    filtrados.length + " resultados";

  if (!filtrados.length) {
    $("channels").innerHTML =
      '<p class="mensagem">Nenhum canal encontrado.</p>';
    return;
  }

  $("channels").innerHTML = filtrados
    .slice(0, 1000)
    .map(canal => {
      const logo = safeLogo(canal.logo);

      const imagem = logo
        ? `<img src="${escapeHTML(logo)}" alt="" loading="lazy" onerror="this.parentElement.textContent='📺'">`
        : "📺";

      const selecionado =
        selectedChannel?.id === canal.id
          ? " selecionado"
          : "";

      return `
        <div class="canal${selecionado}"
             data-id="${escapeHTML(canal.id)}"
             role="button"
             tabindex="0">
          <div class="logo">${imagem}</div>

          <div class="canal-info">
            <strong>${escapeHTML(canal.name)}</strong>
            <small>${escapeHTML(canal.group || "Sem categoria")}</small>
          </div>

          <span class="status-dot ${escapeHTML(canal.status || "")}"></span>
        </div>
      `;
    })
    .join("");

  document.querySelectorAll(".canal").forEach(element => {
    const executar = () => playChannel(element.dataset.id);

    element.addEventListener("click", executar);

    element.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        executar();
      }
    });
  });
}

function playChannel(id) {
  const canal = allChannels.find(item => item.id === id);

  if (!canal || !canal.url) return;

  selectedChannel = canal;

  $("nowPlaying").textContent = canal.name;
  $("nowGroup").textContent = canal.group || "Sem categoria";
  $("playerError").textContent = "";

  placeholder.style.display = "none";

  if (hls) {
    hls.destroy();
    hls = null;
  }

  video.pause();
  video.removeAttribute("src");
  video.load();

  const url = canal.url;

  if (window.Hls && Hls.isSupported()) {
    hls = new Hls();

    hls.loadSource(url);
    hls.attachMedia(video);

    hls.on(Hls.Events.ERROR, (event, data) => {
      if (data.fatal) {
        $("playerError").textContent =
          "Não foi possível reproduzir este canal. A transmissão pode estar indisponível ou bloquear o player.";

        hls.destroy();
        hls = null;
      }
    });

  } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = url;

  } else {
    $("playerError").textContent =
      "Seu navegador não oferece suporte a este formato.";
    return;
  }

  video.play().catch(error => {
    $("playerError").textContent =
      "Clique no botão de reprodução do vídeo para iniciar.";
  });

  renderChannels();
}

function renderSources(sources) {
  if (!sources.length) {
    $("sources").innerHTML =
      "<p>Nenhuma fonte cadastrada.</p>";
    return;
  }

  $("sources").innerHTML = sources.map(source => `
    <p>
      <strong>${escapeHTML(source.status)}</strong>
      — ${escapeHTML(source.channels)} canais
      <br>
      ${escapeHTML(source.url)}
    </p>
  `).join("");
}

async function loadHistory() {
  try {
    const response = await fetch(
      "./data/history.json?t=" + Date.now(),
      { cache: "no-store" }
    );

    if (!response.ok) throw new Error("Histórico indisponível");

    const history = await response.json();

    if (!Array.isArray(history) || !history.length) {
      $("history").innerHTML =
        "<p>Nenhuma atualização registrada.</p>";
      return;
    }

    $("history").innerHTML = history.map(item => `
      <p>
        ${escapeHTML(formatarData(item.date))}
        — ${escapeHTML(item.channels)} canais
        — ${escapeHTML(item.online)} online
      </p>
    `).join("");

  } catch (error) {
    $("history").innerHTML =
      "<p>Histórico ainda não disponível.</p>";
  }
}

$("search").addEventListener("input", renderChannels);
$("category").addEventListener("change", renderChannels);
$("status").addEventListener("change", renderChannels);

$("btnAtualizar").addEventListener("click", loadCatalog);

video.addEventListener("error", () => {
  $("playerError").textContent =
    "Erro na reprodução. Verifique a disponibilidade e as permissões da transmissão.";
});

loadCatalog();
