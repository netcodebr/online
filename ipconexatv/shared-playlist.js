"use strict";

const NEXA_CONFIG_PASSWORD = "acesso@2027!@#$%¨&*()";
const NEXA_CONFIG_FILE = "./config.enc.json";
const NEXA_TEST_TIMEOUT = 15000;

function nexaBase64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function nexaDeriveKey(password, salt, iterations) {
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256"
    },
    passwordKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
}

async function nexaDecryptConfig(config) {
  if (
    !config ||
    config.version !== 2 ||
    config.algorithm !== "AES-256-GCM" ||
    config.kdf !== "PBKDF2-SHA256"
  ) {
    throw new Error("Configuração criptografada inválida.");
  }

  const iterations = Number(config.iterations);

  if (!Number.isInteger(iterations) || iterations < 100000) {
    throw new Error("Parâmetros criptográficos inválidos.");
  }

  const key = await nexaDeriveKey(
    NEXA_CONFIG_PASSWORD,
    nexaBase64ToBytes(config.salt),
    iterations
  );

  const plaintext = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: nexaBase64ToBytes(config.iv)
    },
    key,
    nexaBase64ToBytes(config.data)
  );

  return JSON.parse(new TextDecoder().decode(plaintext));
}

function nexaGetServers(config) {
  const list = Array.isArray(config.servers)
    ? config.servers
    : [config];

  const valid = list.filter(item =>
    item &&
    typeof item.serverUrl === "string" &&
    typeof item.username === "string" &&
    typeof item.password === "string" &&
    item.serverUrl.trim() &&
    item.username.trim() &&
    item.password
  );

  if (!valid.length) {
    throw new Error("Dados da playlist inválidos.");
  }

  return valid;
}

function nexaBuildPlaylistUrl(server) {
  const url = new URL(server.serverUrl.trim());

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Protocolo do servidor inválido.");
  }

  // Mesma regra do player.js: em página HTTPS, usa https://.
  if (window.location.protocol === "https:") {
    url.protocol = "https:";
  }

  url.searchParams.set("username", server.username);
  url.searchParams.set("password", server.password);
  url.searchParams.set("type", "m3u_plus");

  if (!url.searchParams.has("output")) {
    url.searchParams.set("output", "mpegts");
  }

  return url.toString();
}

async function nexaTestPlaylist(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), NEXA_TEST_TIMEOUT);

  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    const text = await response.text();
    const start = text.replace(/^\uFEFF/, "").trimStart().slice(0, 500).toUpperCase();

    if (!start.startsWith("#EXTM3U") && !start.includes("#EXTINF:")) {
      throw new Error("Resposta não é uma M3U");
    }

    return true;

  } finally {
    clearTimeout(timeout);
  }
}

async function nexaFindWorkingPlaylist(servers) {
  const errors = [];

  for (let index = 0; index < servers.length; index++) {
    try {
      const url = nexaBuildPlaylistUrl(servers[index]);
      await nexaTestPlaylist(url);

      return url;

    } catch (error) {
      // Não registra URL nem credenciais.
      console.warn("Nexa TV: servidor", index + 1, "indisponível:", error.name);
      errors.push(index + 1);
    }
  }

  throw new Error("Nenhum servidor disponível: " + errors.join(", "));
}

async function nexaLoadSharedPlaylist() {
  const status = document.getElementById("playlistStatus");
  const message = document.getElementById("playlistMessage");
  const input = document.getElementById("playlistUrl");
  const button = document.getElementById("connectButton");

  function updateStatus(text) {
    if (status) status.textContent = text;
  }

  try {
    updateStatus("Preparando playlist...");

    const response = await fetch(NEXA_CONFIG_FILE, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Não foi possível carregar a configuração.");
    }

    const config = await nexaDecryptConfig(await response.json());
    const servers = nexaGetServers(config);

    if (!input || !button) {
      throw new Error("Elementos da página não encontrados.");
    }

    updateStatus("Testando servidores...");

    input.value = await nexaFindWorkingPlaylist(servers);

    document.querySelectorAll(
      ".field-label, .url-row, .upload-row"
    ).forEach(element => {
      element.style.display = "none";
    });

    updateStatus("Conectando...");
    button.click();

  } catch (error) {
    console.error("Nexa TV:", error.message);
    updateStatus("Falha na conexão.");

    if (message) {
      message.textContent =
        "Não foi possível carregar a playlist. Entre em contato com o administrador.";
      message.style.display = "block";
    }
  }
}

nexaLoadSharedPlaylist();