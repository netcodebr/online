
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
  favorites: new Set(
    JSON.parse(localStorage.getItem("sptrans-favorites") || "[]")
  ),
  map: null,
  mapLayer: null
};

const $ = (selector) => document.querySelector(selector);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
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

  if (type === "route" && state.selectedRoute?.id === id) {
    renderRouteDetails(state.selectedRoute);
  }

  if (type === "stop" && state.selectedStop?.id === id) {
    renderStopDetails(state.selectedStop);
  }
}

async function loadData() {
  try {
    const response = await fetch("./data.json");

    if (!response.ok) {
      throw new Error(
        "Não foi possível encontrar data.json. Execute build_data.py."
      );
    }

    const data = await response.json();

    state.routes = data.routes || [];
    state.stops = data.stops || [];

    state.routeById = new Map(
      state.routes.map(route => [route.id, route])
    );

    state.stopById = new Map(
      state.stops.map(stop => [stop.id, stop])
    );

    $("#totalRoutes").textContent =
      formatNumber(state.routes.length);

    $("#totalStops").textContent =
      formatNumber(state.stops.length);

    $("#dataDate").textContent =
      data.metadata?.generatedAt
        ? new Date(data.metadata.generatedAt).toLocaleDateString("pt-BR")
        : "—";

    initializeMap();
    renderResults();

  } catch (error) {
    console.error(error);

    $("#results").innerHTML = `
      <div class="no-results">
        <strong>Erro ao carregar os dados.</strong>
        <p>${escapeHTML(error.message)}</p>
        <p>Confira se data.json foi gerado e inicie um servidor local.</p>
      </div>
    `;

    $("#resultCount").textContent = "Não foi possível carregar os dados.";
  }
}

function initializeMap() {
  if (!window.L) {
    $("#map").innerHTML =
      "Não foi possível carregar o mapa. Verifique sua conexão.";
    return;
  }

  state.map = L.map("map").setView(
    [-23.5505, -46.6333],
    11
  );

  L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
      attribution: "&copy; OpenStreetMap"
    }
  ).addTo(state.map);

  state.mapLayer = L.layerGroup().addTo(state.map);
}

function setView(view) {
  state.view = view;

  document.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle(
      "active",
      tab.dataset.view === view
    );
  });

  state.selectedRoute = null;
  state.selectedStop = null;

  $("#details").innerHTML = `
    <div class="details-empty">
      <div class="empty-icon">🚌</div>
      <h2>Selecione uma linha ou parada</h2>
      <p>As informações aparecerão aqui.</p>
    </div>
  `;

  renderResults();
}

function getFilteredResults() {
  const query = normalize(state.search);

  if (state.view === "lines" || state.view === "favorites") {
    return state.routes.filter(route => {
      const favorite = isFavorite("route", route.id);

      const text = normalize([
        route.number,
        route.name,
        route.description,
        ...route.directions.map(direction => direction.label)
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

    const routeNumbers = stop.routes
      .map(id => state.routeById.get(id)?.number || "")
      .join(" ");

    const text = normalize([
      stop.name,
      stop.code,
      stop.id,
      routeNumbers
    ].join(" "));

    const matches = !query || text.includes(query);

    return matches && (
      state.view !== "favorites" || favorite
    );
  });
}

function renderResults() {
  const results = getFilteredResults();

  $("#resultCount").textContent =
    `${formatNumber(results.length)} resultado(s)`;

  if (!results.length) {
    $("#results").innerHTML = `
      <div class="no-results">
        Nenhum resultado encontrado.
      </div>
    `;
    return;
  }

  if (state.view === "lines" || state.view === "favorites") {
    $("#results").innerHTML = results.map(route => `
      <div class="result-card ${
        state.selectedRoute?.id === route.id ? "selected" : ""
      }" data-route="${escapeHTML(route.id)}">

        <button class="result-card-main" type="button"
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
          ">

          <span class="route-number">
            ${escapeHTML(route.number || route.id)}
          </span>

          <span class="result-info">
            <strong>${escapeHTML(route.name || "Nome não informado")}</strong>
            <small>
              ${route.directions.length} sentido(s) cadastrado(s)
            </small>
          </span>
        </button>

        <button
          class="favorite-button ${
            isFavorite("route", route.id) ? "active" : ""
          }"
          data-favorite-route="${escapeHTML(route.id)}"
          title="Adicionar ou remover favorito"
        >
          ★
        </button>
      </div>
    `).join("");

  } else {
    $("#results").innerHTML = results.map(stop => `
      <div class="result-card ${
        state.selectedStop?.id === stop.id ? "selected" : ""
      }">

        <button class="result-card-main" type="button"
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
          ">

          <span class="route-number">📍</span>

          <span class="result-info">
            <strong>${escapeHTML(stop.name)}</strong>
            <small>
              ${stop.routes.length} linha(s) associada(s)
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
        >
          ★
        </button>
      </div>
    `).join("");
  }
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
    .map(id => state.stopById.get(id))
    .filter(stop =>
      stop &&
      Number.isFinite(stop.lat) &&
      Number.isFinite(stop.lon) &&
      stop.lat !== 0 &&
      stop.lon !== 0
    );

  if (!validStops.length) return;

  const coordinates = [];

  validStops.forEach((stop, index) => {
    const position = [stop.lat, stop.lon];

    coordinates.push(position);

    L.marker(position)
      .bindPopup(`
        <strong>${escapeHTML(stop.name)}</strong><br>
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
}

function renderRouteDetails(route) {
  state.selectedRoute = route;
  state.selectedStop = null;

  const directions = route.directions || [];

  if (state.directionIndex >= directions.length) {
    state.directionIndex = 0;
  }

  const direction = directions[state.directionIndex];

  const stops = direction
    ? direction.stopIds
        .map(id => state.stopById.get(id))
        .filter(Boolean)
    : [];

  $("#details").innerHTML = `
    <div class="details">

      <div class="detail-header">
        <div>
          <span class="detail-number">
            ${escapeHTML(route.number || route.id)}
          </span>

          <h2>${escapeHTML(route.name || "Linha sem descrição")}</h2>

          <p>
            ${escapeHTML(route.description || "Informações da linha")}
          </p>
        </div>

        <button class="favorite-button ${
          isFavorite("route", route.id) ? "active" : ""
        }" data-favorite-route="${escapeHTML(route.id)}">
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
            <label for="directionSelect">Escolha o sentido:</label>

            <select id="directionSelect">
              ${directions.map((item, index) => `
                <option value="${index}" ${
                  index === state.directionIndex ? "selected" : ""
                }>
                  ${escapeHTML(item.label)}
                </option>
              `).join("")}
            </select>
          `
          : `<p>Não há itinerários disponíveis para esta linha.</p>`
      }

      <div class="detail-actions">
        <button class="action-button" id="showRouteMap">
          Visualizar no mapa
        </button>
      </div>

      <h3>Itinerário e paradas</h3>

      <div class="stop-list">
        ${
          stops.length
            ? stops.map((stop, index) => `
              <button class="stop-item"
                data-open-stop="${escapeHTML(stop.id)}">

                <span class="stop-index">${index + 1}</span>
                <span class="stop-name">${escapeHTML(stop.name)}</span>
                <span>›</span>
              </button>
            `).join("")
            : `<p>Nenhuma parada encontrada.</p>`
        }
      </div>

    </div>
  `;

  $("#directionSelect")?.addEventListener("change", event => {
    state.directionIndex = Number(event.target.value);
    renderRouteDetails(route);
  });

  $("#showRouteMap")?.addEventListener("click", () => {
    if (direction) {
      showStopsOnMap(direction.stopIds);
    }
  });
}

function renderStopDetails(stop) {
  state.selectedStop = stop;
  state.selectedRoute = null;

  const routes = stop.routes
    .map(id => state.routeById.get(id))
    .filter(Boolean);

  $("#details").innerHTML = `
    <div class="details">

      <div class="detail-header">
        <div>
          <span class="detail-number">📍 PARADA</span>

          <h2>${escapeHTML(stop.name)}</h2>

          <p>
            Código GTFS:
            ${escapeHTML(stop.code || stop.id)}
          </p>
        </div>

        <button class="favorite-button ${
          isFavorite("stop", stop.id) ? "active" : ""
        }" data-favorite-stop="${escapeHTML(stop.id)}">
          ★
        </button>
      </div>

      <div class="detail-actions">
        <span class="action-button">
          ${routes.length} linha(s) associada(s)
        </span>

        ${
          stop.lat && stop.lon
            ? `<a class="action-button"
                href="https://www.openstreetmap.org/?mlat=${stop.lat}&mlon=${stop.lon}#map=18/${stop.lat}/${stop.lon}"
                target="_blank" rel="noopener">
                Abrir localização
              </a>`
            : ""
        }
      </div>

      <h3>Linhas que passam nesta parada</h3>

      <div class="stop-list">
        ${
          routes.length
            ? routes.map(route => `
              <button class="stop-item"
                data-open-route="${escapeHTML(route.id)}">

                <span class="stop-index">🚌</span>

                <span class="stop-name">
                  <strong>${escapeHTML(route.number || route.id)}</strong>
                  · ${escapeHTML(route.name)}
                </span>

                <span>›</span>
              </button>
            `).join("")
            : `<p>Não foram encontradas linhas associadas.</p>`
        }
      </div>

    </div>
  `;

  if (stop.lat && stop.lon && state.map) {
    clearMap();

    L.marker([stop.lat, stop.lon])
      .bindPopup(escapeHTML(stop.name))
      .addTo(state.mapLayer);

    state.map.setView([stop.lat, stop.lon], 16);
  }
}

document.addEventListener("click", event => {
  const tab = event.target.closest("[data-view]");

  if (tab) {
    setView(tab.dataset.view);
    return;
  }

  const openRoute = event.target.closest("[data-open-route]");

  if (openRoute) {
    const route = state.routeById.get(openRoute.dataset.openRoute);

    if (route) {
      state.directionIndex = 0;
      renderRouteDetails(route);
      renderResults();
    }

    return;
  }

  const openStop = event.target.closest("[data-open-stop]");

  if (openStop) {
    const stop = state.stopById.get(openStop.dataset.openStop);

    if (stop) {
      renderStopDetails(stop);
      renderResults();
    }

    return;
  }

  const favoriteRoute = event.target.closest("[data-favorite-route]");

  if (favoriteRoute) {
    toggleFavorite("route", favoriteRoute.dataset.favoriteRoute);
    return;
  }

  const favoriteStop = event.target.closest("[data-favorite-stop]");

  if (favoriteStop) {
    toggleFavorite("stop", favoriteStop.dataset.favoriteStop);
  }
});

$("#searchInput").addEventListener("input", event => {
  state.search = event.target.value;
  renderResults();
});

$("#clearSearch").addEventListener("click", () => {
  $("#searchInput").value = "";
  state.search = "";
  renderResults();
});

loadData();
