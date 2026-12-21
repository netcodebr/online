
"use strict";

/* ==========================================
   SOLBRASIL — CONFIGURAÇÕES
========================================== */

const DEFAULT_CITY = {
  name: "São Paulo",
  state: "São Paulo",
  lat: -23.55052,
  lon: -46.633308,
  tz: "America/Sao_Paulo",
  country: "Brasil"
};

const GEO_URL =
  "https://geocoding-api.open-meteo.com/v1/search";

const SUN_URL =
  "https://api.sunrise-sunset.org/json";

const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast";

const LS_CACHE = "sunCache_v4";
const LS_RECENT = "sunRecent_v4";
const LS_THEME = "sunTheme_v4";

const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const DAYS_TO_LOAD = 14;

const $ = id => document.getElementById(id);

/* ==========================================
   ELEMENTOS
========================================== */

const statusBox = $("headerStatus");
const statusDot = statusBox.querySelector(".status-dot");

const temaBtn = $("temaBtn");
const info = $("info");
const saida = $("saida");

const atualizarBtn = $("atualizar");
const citySearch = $("citySearch");
const suggestions = $("suggestions");
const recentChips = $("recentChips");

const localInfo = $("cityTitle");
const dateSubtitle = $("dateSubtitle");

const sunriseTime = $("sunriseTime");
const sunsetTime = $("sunsetTime");
const dayDuration = $("dayDuration");

const sunriseDate = $("sunriseDate");
const sunsetDate = $("sunsetDate");

const dayVariation = $("dayVariation");
const tempoCache = $("tempoCache");

const toast = $("toast");
const clearSearch = $("clearSearch");
const myLocation = $("myLocation");

let currentCity = DEFAULT_CITY;

let searchTimer = null;
let toastTimer = null;
let currentRequest = 0;

/* ==========================================
   UTILIDADES
========================================== */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function localDateISO(timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const get = type => parts.find(p => p.type === type).value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDays(iso, amount) {
  const [year, month, day] = iso.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day + amount, 12)
  );

  return date.toISOString().slice(0, 10);
}

function formatTime(iso, timeZone) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone
  }).format(new Date(iso));
}

function formatDate(iso, options = {}) {
  const [year, month, day] = iso.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day, 12)
  );

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    ...options
  }).format(date);
}

function formatDuration(seconds) {
  const total = Math.round(seconds);

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);

  return `${hours}h ${String(minutes).padStart(2, "0")}min`;
}

function adjustMinutes(iso, minutes) {
  const date = new Date(iso);

  date.setTime(date.getTime() + minutes * 60000);

  return date.toISOString();
}

function validTimezone(timeZone) {
  try {
    new Intl.DateTimeFormat("pt-BR", {
      timeZone
    });

    return true;
  } catch {
    return false;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

/* ==========================================
   ARMAZENAMENTO
========================================== */

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);

    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn("Não foi possível salvar os dados:", error);
    return false;
  }
}

function loadCache() {
  return readStorage(LS_CACHE, {});
}

function saveCache(data) {
  return writeStorage(LS_CACHE, data);
}

function cityKey(city) {
  return `${city.lat.toFixed(4)}_${city.lon.toFixed(4)}`;
}

function loadRecent() {
  return readStorage(LS_RECENT, []);
}

function saveRecent(cities) {
  writeStorage(LS_RECENT, cities.slice(0, 5));
}

function getCityCache(city) {
  const cache = loadCache();

  return cache[cityKey(city)] || null;
}

/* ==========================================
   STATUS DA INTERNET
========================================== */

function updateStatus() {
  const online = navigator.onLine;

  statusBox.lastChild.textContent = online
    ? " Online"
    : " Offline";

  statusDot.classList.toggle("offline", !online);
}

window.addEventListener("online", () => {
  updateStatus();

  showToast("Conexão restabelecida!");

  atualizar();
});

window.addEventListener("offline", () => {
  updateStatus();

  showToast("Você está offline. Usando dados salvos.");
});

/* ==========================================
   TEMA
========================================== */

function applyTheme(theme) {
  const validTheme = theme === "dark" ? "dark" : "light";

  document.documentElement.dataset.tema = validTheme;

  temaBtn.textContent = validTheme === "dark" ? "☀" : "☾";

  temaBtn.setAttribute(
    "aria-label",
    validTheme === "dark"
      ? "Ativar tema claro"
      : "Ativar tema escuro"
  );

  try {
    localStorage.setItem(LS_THEME, validTheme);
  } catch {}
}

function initTheme() {
  let savedTheme = "light";

  try {
    savedTheme = localStorage.getItem(LS_THEME) || "light";
  } catch {}

  applyTheme(savedTheme);
}

temaBtn.addEventListener("click", () => {
  const current =
    document.documentElement.dataset.tema;

  applyTheme(current === "dark" ? "light" : "dark");
});

/* ==========================================
   HISTÓRICO DE CIDADES
========================================== */

function pushRecent(city) {
  const recent = loadRecent().filter(
    item => cityKey(item) !== cityKey(city)
  );

  recent.unshift(city);

  saveRecent(recent);

  renderRecent(recent);
}

function renderRecent(cities) {
  recentChips.replaceChildren();

  cities.slice(0, 5).forEach(city => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "chip";

    button.textContent = city.name;

    button.classList.toggle(
      "active",
      cityKey(city) === cityKey(currentCity)
    );

    button.addEventListener("click", () => {
      selectCity(city);
    });

    recentChips.appendChild(button);
  });
}

/* ==========================================
   BUSCA DE CIDADES
========================================== */

async function searchCities(query) {
  const url = new URL(GEO_URL);

  url.searchParams.set("name", query);
  url.searchParams.set("count", "10");
  url.searchParams.set("language", "pt");
  url.searchParams.set("format", "json");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Erro ao pesquisar cidades.");
  }

  const data = await response.json();

  return (data.results || [])
    .filter(city => city.country_code === "BR")
    .map(city => ({
      name: city.name,
      state: city.admin1 || "",
      lat: city.latitude,
      lon: city.longitude,
      tz: city.timezone || "America/Sao_Paulo",
      country: "Brasil"
    }));
}

function hideSuggestions() {
  suggestions.classList.remove("visible");
  suggestions.replaceChildren();

  citySearch.setAttribute("aria-expanded", "false");
}

function renderSuggestions(cities) {
  suggestions.replaceChildren();

  if (!cities.length) {
    const li = document.createElement("li");

    li.textContent = "Nenhuma cidade encontrada.";

    suggestions.appendChild(li);

    suggestions.classList.add("visible");
    citySearch.setAttribute("aria-expanded", "true");

    return;
  }

  cities.forEach(city => {
    const li = document.createElement("li");

    li.textContent = city.state
      ? `${city.name} — ${city.state}`
      : city.name;

    li.setAttribute("role", "option");

    li.addEventListener("click", () => {
      selectCity(city);

      citySearch.value = "";
      clearSearch.classList.remove("visible");

      hideSuggestions();
    });

    suggestions.appendChild(li);
  });

  suggestions.classList.add("visible");
  citySearch.setAttribute("aria-expanded", "true");
}

citySearch.addEventListener("input", () => {
  const query = citySearch.value.trim();

  clearSearch.classList.toggle("visible", !!query);

  clearTimeout(searchTimer);

  if (query.length < 2) {
    hideSuggestions();
    return;
  }

  searchTimer = setTimeout(async () => {
    try {
      const cities = await searchCities(query);

      if (citySearch.value.trim() === query) {
        renderSuggestions(cities);
      }
    } catch (error) {
      console.error(error);

      if (navigator.onLine) {
        showToast("Não foi possível pesquisar cidades.");
      }
    }
  }, 350);
});

clearSearch.addEventListener("click", () => {
  citySearch.value = "";

  clearSearch.classList.remove("visible");

  hideSuggestions();

  citySearch.focus();
});

document.addEventListener("click", event => {
  if (!event.target.closest(".search-input-wrap")) {
    hideSuggestions();
  }
});

citySearch.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    hideSuggestions();
  }
});

/* ==========================================
   SELEÇÃO DE CIDADE
========================================== */

async function selectCity(city) {
  if (!Number.isFinite(city.lat) ||
      !Number.isFinite(city.lon)) {
    showToast("Localização inválida.");
    return;
  }

  if (!validTimezone(city.tz)) {
    city.tz = "America/Sao_Paulo";
  }

  currentCity = city;

  localInfo.textContent = city.name;

  dateSubtitle.textContent = city.state
    ? `${city.state} • ${city.country || "Brasil"}`
    : city.country || "Brasil";

  pushRecent(city);

  const cached = getCityCache(city);

  if (cached?.data?.length) {
    render(cached.data, {
      source: "📦 Dados salvos",
      timestamp: cached.ts,
      timeZone: city.tz
    });
  } else {
    resetDisplay();
  }

  if (navigator.onLine) {
    await atualizar();
  } else if (!cached) {
    showError("Sem conexão e sem dados salvos para esta cidade.");
  }
}

/* ==========================================
   LOCALIZAÇÃO DO DISPOSITIVO
========================================== */

myLocation.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showToast("Seu navegador não suporta geolocalização.");
    return;
  }

  if (!navigator.onLine) {
    showToast("Conecte-se à internet para localizar sua cidade.");
    return;
  }

  myLocation.disabled = true;
  myLocation.textContent = "Localizando...";

  navigator.geolocation.getCurrentPosition(
    async position => {
      try {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        const url = new URL(WEATHER_URL);

        url.searchParams.set("latitude", lat);
        url.searchParams.set("longitude", lon);
        url.searchParams.set("current", "temperature_2m");
        url.searchParams.set("timezone", "auto");

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error("Não foi possível identificar o fuso.");
        }

        const data = await response.json();

        const city = {
          name: "Minha localização",
          state: "",
          lat,
          lon,
          tz: data.timezone || "America/Sao_Paulo",
          country: "Brasil"
        };

        await selectCity(city);

        showToast("Localização encontrada!");
      } catch (error) {
        console.error(error);
        showToast("Não foi possível obter sua localização.");
      } finally {
        myLocation.disabled = false;
        myLocation.textContent = "⌖ Minha localização";
      }
    },

    error => {
      myLocation.disabled = false;
      myLocation.textContent = "⌖ Minha localização";

      const messages = {
        1: "Permita o acesso à sua localização.",
        2: "Localização indisponível.",
        3: "Tempo esgotado ao localizar."
      };

      showToast(messages[error.code] || "Erro de localização.");
    },

    {
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 300000
    }
  );
});

/* ==========================================
   BUSCAR DADOS SOLARES
========================================== */

async function fetchSun(lat, lon, iso) {
  const url = new URL(SUN_URL);

  url.searchParams.set("lat", lat);
  url.searchParams.set("lng", lon);
  url.searchParams.set("date", iso);
  url.searchParams.set("formatted", "0");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erro HTTP ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "OK" || !data.results) {
    throw new Error("A API não retornou dados solares válidos.");
  }

  return {
    date: iso,
    results: data.results
  };
}

async function fetchForecast(city) {
  const today = localDateISO(city.tz);

  const dates = Array.from(
    { length: DAYS_TO_LOAD },
    (_, index) => addDays(today, index)
  );

  const results = await Promise.all(
    dates.map(date =>
      fetchSun(city.lat, city.lon, date)
    )
  );

  return results;
}

/* ==========================================
   RENDERIZAÇÃO
========================================== */

function resetDisplay() {
  sunriseTime.textContent = "--:--";
  sunsetTime.textContent = "--:--";
  dayDuration.textContent = "--";

  sunriseDate.textContent = "Aguardando dados";
  sunsetDate.textContent = "Aguardando dados";

  dayVariation.textContent = "Luz natural";

  saida.innerHTML = `
    <tr>
      <td colspan="6" class="loading-cell">
        <span class="loading-spinner"></span>
        Carregando horários solares...
      </td>
    </tr>
  `;
}

function showError(message) {
  info.textContent = "Não foi possível atualizar.";

  saida.innerHTML = `
    <tr>
      <td colspan="6" class="loading-cell">
        ${escapeHTML(message)}
      </td>
    </tr>
  `;
}

function render(data, options = {}) {
  if (!Array.isArray(data) || !data.length) {
    showError("Nenhum horário solar disponível.");
    return;
  }

  const timeZone = options.timeZone || currentCity.tz;

  const today = localDateISO(timeZone);

  const todayData = data.find(item => item.date === today);

  if (todayData) {
    const result = todayData.results;

    sunriseTime.textContent = formatTime(
      result.sunrise,
      timeZone
    );

    sunsetTime.textContent = formatTime(
      result.sunset,
      timeZone
    );

    dayDuration.textContent = formatDuration(
      result.day_length
    );

    sunriseDate.textContent = formatDate(today, {
      weekday: "long",
      day: "2-digit",
      month: "long"
    });

    sunsetDate.textContent = "Hoje";

    const tomorrow = data.find(
      item => item.date === addDays(today, 1)
    );

    if (tomorrow) {
      const variation =
        tomorrow.results.day_length - result.day_length;

      if (Math.abs(variation) < 60) {
        dayVariation.textContent = "Dia com duração semelhante";
      } else if (variation > 0) {
        dayVariation.textContent =
          `+${Math.round(variation / 60)} min de luz amanhã`;
      } else {
        dayVariation.textContent =
          `${Math.round(Math.abs(variation) / 60)} min de luz amanhã`;
      }
    }
  }

  saida.innerHTML = data.map(item => {
    const result = item.results;

    const isToday = item.date === today;

    return `
      <tr class="${isToday ? "today-row" : ""}">
        <td>
          ${escapeHTML(
            isToday
              ? "Hoje"
              : formatDate(item.date, {
                  weekday: "short",
                  day: "2-digit",
                  month: "2-digit"
                })
          )}
        </td>

        <td>${formatTime(result.sunrise, timeZone)}</td>

        <td>${formatTime(
          adjustMinutes(result.sunset, -5),
          timeZone
        )}</td>

        <td>${formatTime(
          adjustMinutes(result.sunset, -1),
          timeZone
        )}</td>

        <td>${formatTime(result.sunset, timeZone)}</td>

        <td>${formatDuration(result.day_length)}</td>
      </tr>
    `;
  }).join("");

  info.textContent = options.source || "Dados disponíveis";

  if (options.timestamp) {
    const elapsed = Math.max(
      0,
      Date.now() - options.timestamp
    );

    const minutes = Math.floor(elapsed / 60000);

    if (minutes < 1) {
      tempoCache.textContent = "Atualizado agora";
    } else if (minutes < 60) {
      tempoCache.textContent = `Atualizado há ${minutes} min`;
    } else {
      const hours = Math.floor(minutes / 60);

      tempoCache.textContent = `Atualizado há ${hours} h`;
    }
  } else {
    tempoCache.textContent = "";
  }
}

/* ==========================================
   ATUALIZAÇÃO PRINCIPAL
========================================== */

async function atualizar() {
  if (!navigator.onLine) {
    const cached = getCityCache(currentCity);

    if (cached?.data?.length) {
      render(cached.data, {
        source: "📦 Modo offline",
        timestamp: cached.ts,
        timeZone: currentCity.tz
      });
    } else {
      showError("Sem conexão e sem dados disponíveis.");
    }

    return;
  }

  const requestId = ++currentRequest;

  atualizarBtn.disabled = true;

  atualizarBtn.innerHTML =
    '<span class="loading-spinner"></span> Atualizando';

  info.textContent = "Buscando dados solares...";

  document.querySelector(".live-indicator")
    .classList.add("loading");

  try {
    const data = await fetchForecast(currentCity);

    if (requestId !== currentRequest) {
      return;
    }

    const timestamp = Date.now();

    const cache = loadCache();

    cache[cityKey(currentCity)] = {
      data,
      ts: timestamp
    };

    saveCache(cache);

    render(data, {
      source: "✓ Dados atualizados",
      timestamp,
      timeZone: currentCity.tz
    });

  } catch (error) {
    console.error("Erro na atualização:", error);

    if (requestId !== currentRequest) {
      return;
    }

    const cached = getCityCache(currentCity);

    if (cached?.data?.length) {
      render(cached.data, {
        source: "📦 Últimos dados salvos",
        timestamp: cached.ts,
        timeZone: currentCity.tz
      });

      showToast("Falha na atualização. Exibindo dados salvos.");
    } else {
      showError("Não foi possível carregar os horários. Verifique sua conexão e tente novamente.");
    }

  } finally {
    if (requestId === currentRequest) {
      atualizarBtn.disabled = false;

      atualizarBtn.innerHTML =
        '<span class="refresh-icon">↻</span> Atualizar';

      document.querySelector(".live-indicator")
        .classList.remove("loading");
    }
  }
}

/* ==========================================
   LIMPEZA DE CACHE ANTIGO
========================================== */

function cleanOldCache() {
  const cache = loadCache();

  let changed = false;

  for (const [key, value] of Object.entries(cache)) {
    if (
      !value ||
      !value.ts ||
      Date.now() - value.ts > CACHE_MAX_AGE
    ) {
      delete cache[key];
      changed = true;
    }
  }

  if (changed) {
    saveCache(cache);
  }
}

/* ==========================================
   EVENTOS
========================================== */

atualizarBtn.addEventListener("click", atualizar);

/* ==========================================
   INICIALIZAÇÃO
========================================== */

async function init() {
  initTheme();

  updateStatus();

  cleanOldCache();

  renderRecent(loadRecent());

  await selectCity(DEFAULT_CITY);
}

/* ==========================================
   SERVICE WORKER
========================================== */

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration =
        await navigator.serviceWorker.register("./sw.js");

      console.log(
        "Service Worker registrado:",
        registration.scope
      );

      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;

        if (!worker) return;

        worker.addEventListener("statechange", () => {
          if (
            worker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            showToast("Nova versão disponível. Recarregue a página.");
          }
        });
      });

    } catch (error) {
      console.error("Erro no Service Worker:", error);
    }
  });
}

/* ==========================================
   INICIAR APLICAÇÃO
========================================== */

init();
