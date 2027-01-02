"use strict";

const NEXA_CONFIG_PASSWORD = "SUBSTITUA_PELA_SENHA_DO_GERADOR";
const NEXA_CONFIG_FILE = "./config.enc.json";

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

function nexaBuildServerUrl(config) {
  const server = new URL(config.serverUrl.trim());

  if (!["http:", "https:"].includes(server.protocol)) {
    throw new Error("Protocolo do servidor inválido.");
  }

  server.searchParams.set("username", config.username);
  server.searchParams.set("password", config.password);
  server.searchParams.set("type", "m3u_plus");

  if (!server.searchParams.has("output")) {
    server.searchParams.set("output", "mpegts");
  }

  return server.toString();
}

async function nexaFetchSecurePlaylist(url) {
  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Não foi possível baixar a playlist.");
  }

  const text = await response.text();

  // Na página HTTPS, o navegador bloqueia links http:// dos canais.
  const secureText = text.replace(/http:\/\//gi, "https://");

  const blob = new Blob([secureText], { type: "audio/x-mpegurl" });
  return URL.createObjectURL(blob);
}

async function nexaLoadSharedPlaylist() {
  const status = document.getElementById("playlistStatus");
  const message = document.getElementById("playlistMessage");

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

    const encryptedConfig = await response.json();
    const config = await nexaDecryptConfig(encryptedConfig);

    if (
      !config ||
      typeof config.serverUrl !== "string" ||
      typeof config.username !== "string" ||
      typeof config.password !== "string" ||
      !config.serverUrl.trim() ||
      !config.username.trim() ||
      !config.password
    ) {
      throw new Error("Dados da playlist inválidos.");
    }

    const input = document.getElementById("playlistUrl");
    const button = document.getElementById("connectButton");

    if (!input || !button) {
      throw new Error("Elementos da página não encontrados.");
    }

    updateStatus("Baixando playlist...");

    const playlistUrl = await nexaFetchSecurePlaylist(
      nexaBuildServerUrl(config)
    );

    input.value = playlistUrl;

    document.querySelectorAll(
      ".field-label, .url-row, .upload-row"
    ).forEach(element => {
      element.style.display = "none";
    });

    updateStatus("Conectando...");
    button.click();

    updateStatus("Playlist configurada.");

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
