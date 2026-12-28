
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
