
"use strict";

/* =========================================
   SPTRANS BUS EXPLORER
   Aplicação principal
========================================= */

const state = {
  routes: [],
  stops: [],

  routeById: new Map(),
  stopById: new Map(),

  view: "lines",
  search: "",

  selectedRoute: null,
  selectedStop: null,

  directionIndex: 0,

  favorites: new Set(),

  map: null,
  mapLayer: null,
  mapMarkers: null,

  dataLoaded: false
};


/* =========================================
   ELEMENTOS E UTILITÁRIOS
========================================= */

const $ = selector => document.querySelector(selector);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function getDataUrl() {
  return new URL("./data.json", window.location.href);
}

function showMessage(message) {
  const results = $("#results");

  if (results) {
    results.innerHTML = `
      <div class="no-results">
        ${escapeHTML(message)}
      </div>
    `;
  }
}


/* =========================================
   FAVORITOS
========================================= */

function loadFavorites() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("sptrans-favorites") || "[]"
    );

    state.favorites = new Set(
      Array.isArray(saved) ? saved : []
    );

  } catch (error) {
    console.warn("Não foi possível carregar favoritos:", error);
    state.favorites = new Set();
  }
}

function saveFavorites() {
  localStorage.setItem(
    "sptrans-favorites",
    JSON.stringify([...state.favorites])
  );
}

function isFavorite(type, id) {
  return state.favorites.has(`${type}:${id}`);
}

function toggleFavorite(type, id) {
  const key = `${type}:${id}`;

  if (state.favorites.has(key)) {
    state.favorites.delete(key);
  } else {
    state.favorites.add(key);
  }

  saveFavorites();
  renderResults();

  if (
    type === "route" &&
    state.selectedRoute?.id === id
  ) {
    renderRouteDetails(state.selectedRoute);
  }

  if (
    type === "stop" &&
    state.selectedStop?.id === id
  ) {
    renderStopDetails(state.selectedStop);
  }
}


/* =========================================
   CARREGAMENTO DOS DADOS
========================================= */

async function loadData() {
  try {
    const dataUrl = getDataUrl();

    console.log("=================================");
    console.log("SPTrans Bus Explorer");
    console.log("Carregando dados:", dataUrl.href);
    console.log("=================================");

    const response = await fetch(dataUrl.href, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(
        `Erro HTTP ${response.status}: ${dataUrl.href}`
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.routes)) {
      throw new Error("O arquivo data.json não possui uma lista válida de linhas.");
    }

    if (!Array.isArray(data.stops)) {
      throw new Error("O arquivo data.json não possui uma lista válida de paradas.");
    }

    state.routes = data.routes;
    state.stops = data.stops;

    state.routeById = new Map(
      state.routes.map(route => [String(route.id), route])
    );

    state.stopById = new Map(
      state.stops.map(stop => [String(stop.id), stop])
    );

    state.dataLoaded = true;

    updateStatistics(data.metadata);

    initializeMap();
    renderResults();

    console.log("Dados carregados com sucesso!");
    console.log("Linhas:", state.routes.length);
    console.log("Paradas:", state.stops.length);

  } catch (error) {
    console.error("Erro ao carregar dados:", error);

    const results = $("#results");

    if (results) {
      results.innerHTML = `
        <div class="no-results">
          <strong>Não foi possível carregar os dados.</strong>

          <p>${escapeHTML(error.message)}</p>

          <p>
            Verifique se o arquivo data.json está na mesma
            pasta de index.html e app.js.
          </p>

          <p>
            Caminho esperado:
            ${escapeHTML(getDataUrl().href)}
          </p>

          <button
            class="action-button"
            id="retryLoad"
            type="button"
          >
            Tentar novamente
          </button>
        </div>
      `;
    }

    const count = $("#resultCount");

    if (count) {
      count.textContent = "Erro ao carregar dados.";
    }
  }
}

function updateStatistics(metadata = {}) {
  const totalRoutes = $("#totalRoutes");
  const totalStops = $("#totalStops");
  const dataDate = $("#dataDate");

  if (totalRoutes) {
    totalRoutes.textContent = formatNumber(state.routes.length);
  }

  if (totalStops) {
    totalStops.textContent = formatNumber(state.stops.length);
  }

  if (dataDate) {
    if (metadata.generatedAt) {
      const date = new Date(metadata.generatedAt);

      dataDate.textContent = Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("pt-BR");
    } else {
      dataDate.textContent = "—";
    }
  }
}


/* =========================================
   MAPA
========================================= */

function initializeMap() {
  const mapElement = $("#map");

  if (!mapElement) return;

  if (!window.L) {
    mapElement.textContent =
      "Não foi possível carregar o mapa. Verifique sua conexão.";
    return;
  }

  if (state.map) {
    state.map.invalidateSize();
    return;
  }

  state.map = L.map("map").setView(
    [-23.5505, -46.6333],
    11
  );

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19
    }
  ).addTo(state.map);

  state.mapLayer = L.layerGroup().addTo(state.map);
}

function clearMap() {
  if (state.mapLayer) {
    state.mapLayer.clearLayers();
  }
}

function showStopsOnMap(stopIds) {
  if (!state.map || !state.mapLayer) return;

  clearMap();

  const validStops = stopIds
    .map(id => state.stopById.get(String(id)))
    .filter(stop =>
      stop &&
      Number.isFinite(Number(stop.lat)) &&
      Number.isFinite(Number(stop.lon)) &&
      Number(stop.lat) !== 0 &&
      Number(stop.lon) !== 0
    );

  if (!validStops.length) {
    console.warn("Nenhuma parada com coordenadas válidas.");
    return;
  }

  const coordinates = [];

  validStops.forEach(stop => {
    const position = [
      Number(stop.lat),
      Number(stop.lon)
    ];

    coordinates.push(position);

    L.marker(position)
      .bindPopup(`
        <strong>${escapeHTML(stop.name)}</strong>
        <br>
        Código: ${escapeHTML(stop.code || stop.id)}
      `)
      .addTo(state.mapLayer);
  });

  if (coordinates.length > 1) {
    L.polyline(coordinates, {
      color: "#0284c7",
      weight: 4,
      opacity: 0.8
    }).addTo(state.mapLayer);
  }

  if (coordinates.length === 1) {
    state.map.setView(coordinates[0], 16);
  } else {
    state.map.fitBounds(coordinates, {
      padding: [30, 30]
    });
  }

  setTimeout(() => {
    state.map.invalidateSize();
  }, 100);
}

function showStopOnMap(stop) {
  if (!state.map || !state.mapLayer) return;

  const lat = Number(stop.lat);
  const lon = Number(stop.lon);

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !lat || !lon) {
    return;
  }

  clearMap();

  L.marker([lat, lon])
    .bindPopup(escapeHTML(stop.name))
    .addTo(state.mapLayer)
    .openPopup();

  state.map.setView([lat, lon], 16);

  setTimeout(() => {
    state.map.invalidateSize();
  }, 100);
}


/* =========================================
   NAVEGAÇÃO
========================================= */

function setView(view) {
  if (!["lines", "stops", "favorites"].includes(view)) {
    return;
  }

  state.view = view;

  state.selectedRoute = null;
  state.selectedStop = null;
  state.directionIndex = 0;

  document.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle(
      "active",
      tab.dataset.view === view
    );
  });

  const details = $("#details");

  if (details) {
    details.innerHTML = `
      <div class="details-empty">
        <div class="empty-icon">🚌</div>
        <h2>Selecione uma linha ou parada</h2>
        <p>As informações aparecerão aqui.</p>
      </div>
    `;
  }

  clearMap();
  renderResults();
}


/* =========================================
   PESQUISA E FILTROS
========================================= */

function getFilteredResults() {
  const query = normalize(state.search);

  if (
    state.view === "lines" ||
    state.view === "favorites"
  ) {
    return state.routes.filter(route => {
      const favorite = isFavorite("route", route.id);

      const directions = (route.directions || [])
        .map(direction => direction.label || "")
        .join(" ");

      const text = normalize([
        route.number,
        route.name,
        route.description,
        directions
      ].join(" "));

      const matches = !query || text.includes(query);

      if (state.view === "favorites") {
        return favorite && matches;
      }

      return matches;
    });
  }

  return state.stops.filter(stop => {
    const favorite = isFavorite("stop", stop.id);

    const routeNumbers = (stop.routes || [])
      .map(id => {
        const route = state.routeById.get(String(id));
        return route?.number || "";
      })
      .join(" ");

    const text = normalize([
      stop.name,
      stop.code,
      stop.id,
      routeNumbers
    ].join(" "));

    const matches = !query || text.includes(query);

    return matches &&
      (state.view !== "favorites" || favorite);
  });
}


/* =========================================
   LISTA DE RESULTADOS
========================================= */

function renderResults() {
  if (!state.dataLoaded) return;

  const results = getFilteredResults();

  const count = $("#resultCount");

  if (count) {
    count.textContent =
      `${formatNumber(results.length)} resultado(s)`;
  }

  const container = $("#results");

  if (!container) return;

  if (!results.length) {
    container.innerHTML = `
      <div class="no-results">
        Nenhum resultado encontrado.
      </div>
    `;
    return;
  }

  if (
    state.view === "lines" ||
    state.view === "favorites"
  ) {
    renderRouteList(results);
  } else {
    renderStopList(results);
  }
}

function renderRouteList(routes) {
  const container = $("#results");

  container.innerHTML = routes.map(route => `
    <div class="result-card ${
      state.selectedRoute?.id === route.id ? "selected" : ""
    }">

      <button
        class="result-card-main"
        type="button"
        data-open-route="${escapeHTML(route.id)}"
        style="
          display:flex;
          align-items:center;
          gap:13px;
          flex:1;
          min-width:0;
          border:0;
          padding:0;
          background:transparent;
          color:inherit;
          text-align:left;
          cursor:pointer;
        "
      >

        <span class="route-number">
          ${escapeHTML(route.number || route.id)}
        </span>

        <span class="result-info">
          <strong>
            ${escapeHTML(route.name || "Nome não informado")}
          </strong>

          <small>
            ${(route.directions || []).length} sentido(s) cadastrado(s)
          </small>
        </span>

      </button>

      <button
        class="favorite-button ${
          isFavorite("route", route.id) ? "active" : ""
        }"
        data-favorite-route="${escapeHTML(route.id)}"
        title="Adicionar ou remover favorito"
        type="button"
      >
        ★
      </button>

    </div>
  `).join("");
}

function renderStopList(stops) {
  const container = $("#results");

  container.innerHTML = stops.map(stop => `
    <div class="result-card ${
      state.selectedStop?.id === stop.id ? "selected" : ""
    }">

      <button
        class="result-card-main"
        type="button"
        data-open-stop="${escapeHTML(stop.id)}"
        style="
          display:flex;
          align-items:center;
          gap:13px;
          flex:1;
          min-width:0;
          border:0;
          padding:0;
          background:transparent;
          color:inherit;
          text-align:left;
          cursor:pointer;
        "
      >

        <span class="route-number">📍</span>

        <span class="result-info">
          <strong>${escapeHTML(stop.name)}</strong>

          <small>
            ${(stop.routes || []).length} linha(s) associada(s)
            · Código ${escapeHTML(stop.code || stop.id)}
          </small>
        </span>

      </button>

      <button
        class="favorite-button ${
          isFavorite("stop", stop.id) ? "active" : ""
        }"
        data-favorite-stop="${escapeHTML(stop.id)}"
        title="Adicionar ou remover favorito"
        type="button"
      >
        ★
      </button>

    </div>
  `).join("");
}


/* =========================================
   DETALHES DAS LINHAS
========================================= */

function renderRouteDetails(route) {
  if (!route) return;

  state.selectedRoute = route;
  state.selectedStop = null;

  const directions = route.directions || [];

  if (state.directionIndex >= directions.length) {
    state.directionIndex = 0;
  }

  const direction = directions[state.directionIndex];

  const stops = direction
    ? direction.stopIds
        .map(id => state.stopById.get(String(id)))
        .filter(Boolean)
    : [];

  const container = $("#details");

  if (!container) return;

  container.innerHTML = `
    <div class="details">

      <div class="detail-header">

        <div>
          <span class="detail-number">
            ${escapeHTML(route.number || route.id)}
          </span>

          <h2>
            ${escapeHTML(route.name || "Linha sem descrição")}
          </h2>

          <p>
            ${escapeHTML(route.description || "Informações da linha")}
          </p>
        </div>

        <button
          class="favorite-button ${
            isFavorite("route", route.id) ? "active" : ""
          }"
          data-favorite-route="${escapeHTML(route.id)}"
          type="button"
          title="Adicionar ou remover favorito"
        >
          ★
        </button>

      </div>

      <div class="detail-actions">
        <span class="action-button">
          ${directions.length} sentido(s)
        </span>

        <span class="action-button">
          ${stops.length} paradas neste itinerário
        </span>
      </div>

      ${
        directions.length
          ? `
            <label for="directionSelect">
              Escolha o sentido:
            </label>

            <select id="directionSelect">
              ${directions.map((item, index) => `
                <option
                  value="${index}"
                  ${index === state.directionIndex ? "selected" : ""}
                >
                  ${escapeHTML(item.label)}
                </option>
              `).join("")}
            </select>
          `
          : `
            <p>
              Não há itinerários disponíveis para esta linha.
            </p>
          `
      }

      <div class="detail-actions">
        <button
          class="action-button"
          id="showRouteMap"
          type="button"
          ${direction ? "" : "disabled"}
        >
          Visualizar no mapa
        </button>
      </div>

      <h3>Itinerário e paradas</h3>

      <div class="stop-list">

        ${
          stops.length
            ? stops.map((stop, index) => `
              <button
                class="stop-item"
                type="button"
                data-open-stop="${escapeHTML(stop.id)}"
              >

                <span class="stop-index">
                  ${index + 1}
                </span>

                <span class="stop-name">
                  ${escapeHTML(stop.name)}
                </span>

                <span>›</span>

              </button>
            `).join("")
            : `
              <p>Nenhuma parada encontrada.</p>
            `
        }

      </div>

    </div>
  `;

  $("#directionSelect")?.addEventListener("change", event => {
    state.directionIndex = Number(event.target.value);
    renderRouteDetails(route);
  });

  $("#showRouteMap")?.addEventListener("click", () => {
    const selectedDirection = directions[state.directionIndex];

    if (selectedDirection) {
      showStopsOnMap(selectedDirection.stopIds);
    }
  });
}


/* =========================================
   DETALHES DAS PARADAS
========================================= */

function renderStopDetails(stop) {
  if (!stop) return;

  state.selectedStop = stop;
  state.selectedRoute = null;

  const routes = (stop.routes || [])
    .map(id => state.routeById.get(String(id)))
    .filter(Boolean);

  const hasCoordinates =
    Number.isFinite(Number(stop.lat)) &&
    Number.isFinite(Number(stop.lon)) &&
    Number(stop.lat) !== 0 &&
    Number(stop.lon) !== 0;

  const container = $("#details");

  if (!container) return;

  container.innerHTML = `
    <div class="details">

      <div class="detail-header">

        <div>
          <span class="detail-number">
            📍 PARADA
          </span>

          <h2>${escapeHTML(stop.name)}</h2>

          <p>
            Código GTFS:
            ${escapeHTML(stop.code || stop.id)}
          </p>
        </div>

        <button
          class="favorite-button ${
            isFavorite("stop", stop.id) ? "active" : ""
          }"
          data-favorite-stop="${escapeHTML(stop.id)}"
          type="button"
          title="Adicionar ou remover favorito"
        >
          ★
        </button>

      </div>

      <div class="detail-actions">

        <span class="action-button">
          ${routes.length} linha(s) associada(s)
        </span>

        ${
          hasCoordinates
            ? `
              <a
                class="action-button"
                href="https://www.openstreetmap.org/?mlat=${Number(stop.lat)}&mlon=${Number(stop.lon)}#map=18/${Number(stop.lat)}/${Number(stop.lon)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir localização
              </a>
            `
            : ""
        }

      </div>

      <h3>Linhas que passam nesta parada</h3>

      <div class="stop-list">

        ${
          routes.length
            ? routes.map(route => `
              <button
                class="stop-item"
                type="button"
                data-open-route="${escapeHTML(route.id)}"
              >

                <span class="stop-index">
                  🚌
                </span>

                <span class="stop-name">
                  <strong>
                    ${escapeHTML(route.number || route.id)}
                  </strong>

                  · ${escapeHTML(route.name)}
                </span>

                <span>›</span>

              </button>
            `).join("")
            : `
              <p>
                Não foram encontradas linhas associadas.
              </p>
            `
        }

      </div>

    </div>
  `;

  showStopOnMap(stop);
}


/* =========================================
   EVENTOS
========================================= */

document.addEventListener("click", event => {

  // Navegação das abas
  const tab = event.target.closest("[data-view]");

  if (tab) {
    setView(tab.dataset.view);
    return;
  }

  // Abrir linha
  const openRoute = event.target.closest("[data-open-route]");

  if (openRoute) {
    const route = state.routeById.get(
      String(openRoute.dataset.openRoute)
    );

    if (route) {
      state.directionIndex = 0;
      renderRouteDetails(route);
      renderResults();
    }

    return;
  }

  // Abrir parada
  const openStop = event.target.closest("[data-open-stop]");

  if (openStop) {
    const stop = state.stopById.get(
      String(openStop.dataset.openStop)
    );

    if (stop) {
      renderStopDetails(stop);
      renderResults();
    }

    return;
  }

  // Favoritar linha
  const favoriteRoute = event.target.closest(
    "[data-favorite-route]"
  );

  if (favoriteRoute) {
    toggleFavorite(
      "route",
      String(favoriteRoute.dataset.favoriteRoute)
    );

    return;
  }

  // Favoritar parada
  const favoriteStop = event.target.closest(
    "[data-favorite-stop]"
  );

  if (favoriteStop) {
    toggleFavorite(
      "stop",
      String(favoriteStop.dataset.favoriteStop)
    );

    return;
  }

  // Tentar carregar novamente
  if (event.target.closest("#retryLoad")) {
    loadData();
  }
});


/* =========================================
   CAMPO DE PESQUISA
========================================= */

$("#searchInput")?.addEventListener("input", event => {
  state.search = event.target.value;
  renderResults();
});

$("#clearSearch")?.addEventListener("click", () => {
  const input = $("#searchInput");

  if (input) {
    input.value = "";
  }

  state.search = "";
  renderResults();
});


/* =========================================
   INICIALIZAÇÃO
========================================= */

loadFavorites();
loadData();

/* =========================================
   SPTRANS OLHO VIVO - TEMPO REAL
========================================= */

const LIVE_API = "https://api.olhovivo.sptrans.com.br/v2.1";

let liveToken = null;
let liveTimer = null;
let liveLayer = null;
let liveMarkers = new Map();
let liveBusy = false;

/* Interface de conexão */

function installLivePanel() {
  if ($("#livePanel")) return;

  const mapElement = $("#map");
  if (!mapElement) return;

  mapElement.insertAdjacentHTML("beforebegin", `
    <section id="livePanel" style="
      background: #111827;
      color: white;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 14px;
    ">

      <div style="
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        flex-wrap:wrap;
      ">
        <strong style="font-size:16px">
          🚌 Rastreamento ao vivo
        </strong>

        <span id="liveStatus" style="
          color:#fbbf24;
          font-size:12px;
        ">
          Desconectado
        </span>
      </div>

      <p style="font-size:13px;color:#94a3b8">
        Conecte sua conta Olho Vivo para visualizar os
        ônibus em circulação em São Paulo.
      </p>

      <div id="liveLogin" style="
        display:flex;
        gap:8px;
        flex-wrap:wrap;
      ">
        <input
          id="liveTokenInput"
          type="password"
          autocomplete="off"
          placeholder="Digite seu token SPTrans"
          style="
            flex:1;
            min-width:180px;
            padding:11px;
            border-radius:7px;
            border:1px solid #475569;
            background:#1e293b;
            color:white;
          "
        >

        <button
          id="liveConnect"
          type="button"
          style="
            padding:11px 16px;
            border:0;
            border-radius:7px;
            background:#16a34a;
            color:white;
            font-weight:bold;
            cursor:pointer;
          "
        >
          Conectar
        </button>
      </div>

      <div id="liveConnected" style="display:none">
        <div style="
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:10px;
          flex-wrap:wrap;
        ">
          <span id="liveCount">
            0 veículos encontrados
          </span>

          <button
            id="liveDisconnect"
            type="button"
            style="
              padding:9px 13px;
              border:0;
              border-radius:7px;
              background:#dc2626;
              color:white;
              cursor:pointer;
            "
          >
            Desconectar
          </button>
        </div>

        <p id="liveUpdated" style="
          color:#94a3b8;
          font-size:12px;
          margin-bottom:0;
        ">
          Aguardando primeira atualização...
        </p>
      </div>

      <p id="liveError" style="
        color:#fca5a5;
        font-size:13px;
        margin-bottom:0;
      "></p>

    </section>
  `);

  $("#liveConnect").addEventListener("click", connectLive);
  $("#liveDisconnect").addEventListener("click", disconnectLive);
}

/* Mensagens de status */

function setLiveStatus(message, color = "#fbbf24") {
  const element = $("#liveStatus");

  if (!element) return;

  element.textContent = message;
  element.style.color = color;
}

/* Autenticação */

async function connectLive() {
  const input = $("#liveTokenInput");
  const button = $("#liveConnect");
  const error = $("#liveError");

  const token = input?.value.trim();

  if (!token) {
    error.textContent = "Digite seu token da SPTrans.";
    return;
  }

  button.disabled = true;
  button.textContent = "Conectando...";
  error.textContent = "";

  try {
    const url = new URL(
      `${LIVE_API}/Login/Autenticar`
    );

    url.searchParams.set("token", token);

    const response = await fetch(url.href, {
      method: "POST",
      credentials: "include"
    });

    if (!response.ok) {
      throw new Error(
        `Erro HTTP ${response.status} na autenticação.`
      );
    }

    const result = (await response.text())
      .trim()
      .replace(/^"|"$/g, "")
      .toLowerCase();

    if (result !== "true") {
      throw new Error(
        "Token inválido ou autenticação recusada pela SPTrans."
      );
    }

    liveToken = token;

    input.value = "";

    $("#liveLogin").style.display = "none";
    $("#liveConnected").style.display = "block";

    setLiveStatus("Conectado", "#4ade80");

    await updateLivePositions();

    liveTimer = setInterval(
      updateLivePositions,
      15000
    );

  } catch (error) {
    console.error("Erro Olho Vivo:", error);

    error.textContent =
      error.message.includes("Failed to fetch")
        ? "Falha de conexão. Pode ser bloqueio CORS da API ou problema de rede. Consulte o console."
        : error.message;

    setLiveStatus("Falha na conexão", "#f87171");

  } finally {
    button.disabled = false;
    button.textContent = "Conectar";
  }
}

/* Buscar posições dos ônibus */

async function updateLivePositions() {
  if (!liveToken || liveBusy) return;

  if (!state.map || !window.L) {
    $("#liveError").textContent =
      "O mapa ainda não está disponível.";
    return;
  }

  liveBusy = true;

  try {
    const response = await fetch(
      `${LIVE_API}/Posicao`,
      {
        method: "GET",
        credentials: "include",
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error(
        `Erro HTTP ${response.status} ao consultar veículos.`
      );
    }

    const data = await response.json();

    if (!data || !Array.isArray(data.l)) {
      throw new Error(
        "A resposta da SPTrans não possui posições válidas."
      );
    }

    if (!liveLayer) {
      liveLayer = L.layerGroup().addTo(state.map);
    }

    const activeVehicles = new Set();

    let total = 0;

    data.l.forEach(line => {
      (line.vs || []).forEach(vehicle => {
        const lat = Number(vehicle.py);
        const lon = Number(vehicle.px);

        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          lat === 0 ||
          lon === 0
        ) {
          return;
        }

        const prefix = String(vehicle.p);
        const id = `${line.cl}:${prefix}`;

        activeVehicles.add(id);
        total++;

        const popup = `
          <strong>🚌 ${escapeHTML(prefix)}</strong>
          <br>
          Linha: ${escapeHTML(line.c)}
          <br>
          Origem: ${escapeHTML(line.lt1 || "—")}
          <br>
          Destino: ${escapeHTML(line.lt0 || "—")}
          <br>
          Sentido: ${line.sl === 1 ? "Ida" : "Volta"}
          <br>
          Acessível: ${vehicle.a ? "Sim" : "Não"}
          <br>
          Atualização: ${
            escapeHTML(
              vehicle.ta
                ? new Date(vehicle.ta).toLocaleTimeString("pt-BR")
                : data.hr || "—"
            )
          }
        `;

        let marker = liveMarkers.get(id);

        if (marker) {
          marker.setLatLng([lat, lon]);
          marker.setPopupContent(popup);

        } else {
          const icon = L.divIcon({
            className: "live-bus-icon",
            html: `
              <div style="
                font-size:23px;
                width:32px;
                height:32px;
                display:flex;
                align-items:center;
                justify-content:center;
                background:white;
                border:2px solid #16a34a;
                border-radius:50%;
                box-shadow:0 2px 7px #0005;
              ">🚌</div>
            `,
            iconSize: [32, 32],
            iconAnchor: [16, 16]
          });

          marker = L.marker([lat, lon], { icon })
            .bindPopup(popup)
            .addTo(liveLayer);

          liveMarkers.set(id, marker);
        }
      });
    });

    /* Remover veículos que não aparecem mais */

    for (const [id, marker] of liveMarkers) {
      if (!activeVehicles.has(id)) {
        liveLayer.removeLayer(marker);
        liveMarkers.delete(id);
      }
    }

    $("#liveCount").textContent =
      `${formatNumber(total)} ônibus encontrados`;

    $("#liveUpdated").textContent =
      `Última atualização: ${
        new Date().toLocaleTimeString("pt-BR")
      } · Atualização automática a cada 15 segundos.`;

    $("#liveError").textContent = "";

    setLiveStatus("Ao vivo", "#4ade80");

  } catch (error) {
    console.error("Erro ao consultar posições:", error);

    $("#liveError").textContent = error.message;

    setLiveStatus("Erro na consulta", "#f87171");

  } finally {
    liveBusy = false;
  }
}

/* Desconectar */

function disconnectLive() {
  if (liveTimer) {
    clearInterval(liveTimer);
    liveTimer = null;
  }

  liveToken = null;
  liveBusy = false;

  if (liveLayer) {
    liveLayer.clearLayers();
    state.map?.removeLayer(liveLayer);
    liveLayer = null;
  }

  liveMarkers.clear();

  $("#liveLogin").style.display = "flex";
  $("#liveConnected").style.display = "none";
  $("#liveTokenInput").value = "";
  $("#liveError").textContent = "";

  setLiveStatus("Desconectado");
}

/* Instalar interface */

installLivePanel();
