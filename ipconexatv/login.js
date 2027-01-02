"use strict";

const USERS_FILE = "./usuarios.json";
const SESSION_KEY = "nexa_tv_session_v1";
const SESSION_DURATION = 12 * 60 * 60 * 1000;

const form = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

function showMessage(message) {
  loginMessage.textContent = message;
  loginMessage.style.display = "block";
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function calculatePasswordHash(password, salt, iterations) {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256"
    },
    key,
    256
  );

  return bytesToHex(new Uint8Array(bits));
}

async function loadUsers() {
  const response = await fetch(USERS_FILE, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("Não foi possível consultar os usuários.");
  }

  const data = await response.json();

  if (!data || !Array.isArray(data.users)) {
    throw new Error("Arquivo de usuários inválido.");
  }

  return data.users;
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  loginMessage.style.display = "none";
  loginButton.disabled = true;
  loginButton.textContent = "Verificando...";

  try {
    if (!crypto.subtle) {
      throw new Error("A autenticação requer uma conexão HTTPS.");
    }

    const username = usernameInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    const users = await loadUsers();

    const user = users.find(item =>
      String(item.username).trim().toLowerCase() === username
    );

    if (!user || user.active !== true) {
      throw new Error("Usuário ou senha inválidos.");
    }

    const iterations = Number(user.iterations);

    if (
      !Number.isInteger(iterations) ||
      iterations < 100000 ||
      iterations > 1000000
    ) {
      throw new Error("Configuração de autenticação inválida.");
    }

    const salt = base64ToBytes(user.salt);

    const calculatedHash = await calculatePasswordHash(
      password,
      salt,
      iterations
    );

    if (calculatedHash !== user.hash) {
      throw new Error("Usuário ou senha inválidos.");
    }

    const session = {
      username: user.username,
      expiresAt: Date.now() + SESSION_DURATION
    };

    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify(session)
    );

    location.replace("./player.html");

  } catch (error) {
    console.error(error);
    showMessage(error.message || "Não foi possível entrar.");
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Entrar";
  }
});