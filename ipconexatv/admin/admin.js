"use strict";

const GITHUB_OWNER = "netcodebr";
const GITHUB_REPO = "online";
const GITHUB_BRANCH = "main";
const GITHUB_FILE = "ipconexatv/usuarios.json";

const TOKEN_KEY = "nexa_github_token";
const ITERATIONS = 310000;
const MAX_ATTEMPTS = 3;
const PUBLISHED = "Publicado no GitHub. O site pode levar cerca de 1 minuto para refletir a mudança.";

const tokenInput = document.getElementById("githubToken");
const connectButton = document.getElementById("connectButton");
const disconnectButton = document.getElementById("disconnectButton");
const githubStatus = document.getElementById("githubStatus");

const userForm = document.getElementById("userForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("userPassword");
const activeInput = document.getElementById("userActive");
const saveButton = document.getElementById("saveUserButton");
const cancelButton = document.getElementById("cancelEditButton");

const usersList = document.getElementById("usersList");
const userCount = document.getElementById("userCount");
const userStatus = document.getElementById("userStatus");

let users = [];
let editingUsername = null;
let busy = false;

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || "";
}

function setGithubStatus(message) {
  githubStatus.textContent = message;
}

function setUserStatus(message) {
  userStatus.textContent = message;
}

function setBusy(value) {
  busy = value;
  saveButton.disabled = value;
  connectButton.disabled = value;
}

function bytesToBase64(bytes) {
  let binary = "";

  bytes.forEach(byte => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function createPasswordRecord(password) {
  if (!crypto.subtle) {
    throw new Error("A criptografia requer HTTPS.");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));

  const imported = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256"
    },
    imported,
    256
  );

  return {
    salt: bytesToBase64(salt),
    hash: bytesToHex(new Uint8Array(bits)),
    iterations: ITERATIONS
  };
}

function apiUrl() {
  return (
    "https://api.github.com/repos/" +
    GITHUB_OWNER + "/" +
    GITHUB_REPO +
    "/contents/" +
    GITHUB_FILE
  );
}

function apiHeaders(token) {
  return {
    "Accept": "application/vnd.github+json",
    "Authorization": "Bearer " + token,
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function githubRequest(method, body) {
  const token = getToken();

  if (!token) {
    throw new Error("Informe seu token do GitHub.");
  }

  const response = await fetch(apiUrl(), {
    method,
    headers: {
      ...apiHeaders(token),
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const messages = {
      401: "Token inválido ou expirado.",
      403: "Token sem permissão para modificar o repositório.",
      404: "Arquivo ou repositório não encontrado.",
      409: "Conflito ao atualizar o arquivo. Tente novamente.",
      422: "Conflito ao atualizar o arquivo. Tente novamente."
    };

    throw httpError(
      messages[response.status] || result.message || "Erro na comunicação com o GitHub.",
      response.status
    );
  }

  return result;
}

function decodeGitHubFile(content) {
  const binary = atob(content.replace(/\n/g, ""));

  const bytes = Uint8Array.from(
    binary,
    character => character.charCodeAt(0)
  );

  return new TextDecoder().decode(bytes);
}

async function fetchRemoteUsers() {
  const result = await githubRequest("GET");

  if (!result.content || !result.sha) {
    throw new Error("Resposta inválida do GitHub.");
  }

  const parsed = JSON.parse(decodeGitHubFile(result.content));

  if (!parsed || !Array.isArray(parsed.users)) {
    throw new Error("Estrutura do usuarios.json inválida.");
  }

  return { users: parsed.users, sha: result.sha };
}

// Sempre lê a versão atual do GitHub, aplica a mudança e publica.
// Se outra alteração ocorrer no meio, tenta novamente com dados atualizados.
async function saveUsers(mutate) {
  for (let attempt = 1; ; attempt++) {
    const remote = await fetchRemoteUsers();
    const list = remote.users;

    await mutate(list);

    const encoded = bytesToBase64(
      new TextEncoder().encode(
        JSON.stringify({ version: 1, users: list }, null, 2) + "\n"
      )
    );

    try {
      const result = await githubRequest("PUT", {
        message: "Atualiza usuários do Nexa TV",
        content: encoded,
        sha: remote.sha,
        branch: GITHUB_BRANCH
      });

      if (!result.content || !result.content.sha) {
        throw new Error("O GitHub não confirmou a publicação.");
      }

      return list;
    } catch (error) {
      const conflict = error.status === 409 || error.status === 422;

      if (!conflict || attempt >= MAX_ATTEMPTS) {
        throw error;
      }
    }
  }
}

async function runChange(mutate, successText) {
  setBusy(true);
  setUserStatus("Publicando no GitHub...");

  try {
    users = await saveUsers(mutate);
    renderUsers();
    setUserStatus(successText);
    return true;
  } catch (error) {
    console.error(error);
    setUserStatus(error.message);
    return false;
  } finally {
    setBusy(false);
  }
}

function renderUsers() {
  usersList.innerHTML = "";

  userCount.textContent =
    users.length + (users.length === 1 ? " usuário" : " usuários");

  if (!users.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Nenhum usuário cadastrado.";
    usersList.appendChild(empty);
    return;
  }

  users.forEach(user => {
    const item = document.createElement("div");
    item.className = "user-item";

    const information = document.createElement("div");

    const name = document.createElement("div");
    name.className = "user-name";
    name.textContent = user.username;

    const meta = document.createElement("span");
    meta.className = "user-meta";
    meta.textContent = user.active ? "Ativo" : "Bloqueado";

    information.append(name, meta);

    const actions = document.createElement("div");
    actions.className = "user-actions";

    const editButton = document.createElement("button");
    editButton.className = "edit";
    editButton.textContent = "Editar";
    editButton.addEventListener("click", () => editUser(user.username));

    const toggleButton = document.createElement("button");
    toggleButton.className = "toggle";
    toggleButton.textContent = user.active ? "Bloquear" : "Ativar";
    toggleButton.addEventListener("click", () => toggleUser(user.username));

    const deleteButton = document.createElement("button");
    deleteButton.className = "danger";
    deleteButton.textContent = "Excluir";
    deleteButton.addEventListener("click", () => deleteUser(user.username));

    actions.append(editButton, toggleButton, deleteButton);
    item.append(information, actions);

    usersList.appendChild(item);
  });
}

function normalizeUsername(value) {
  return value.trim().toLowerCase();
}

function editUser(username) {
  const user = users.find(item => item.username === username);

  if (!user) {
    return;
  }

  editingUsername = username;

  usernameInput.value = user.username;
  usernameInput.disabled = true;

  passwordInput.value = "";
  activeInput.checked = user.active === true;

  saveButton.textContent = "Salvar alterações";
  cancelButton.hidden = false;

  setUserStatus(
    "Editando " + username + ". Deixe a senha vazia para mantê-la."
  );

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
  editingUsername = null;

  userForm.reset();

  usernameInput.disabled = false;
  activeInput.checked = true;

  saveButton.textContent = "Cadastrar usuário";
  cancelButton.hidden = true;
}

userForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) {
    return;
  }

  const active = activeInput.checked;
  const password = passwordInput.value;
  const username = editingUsername || normalizeUsername(usernameInput.value);

  if (!editingUsername && !/^[a-z0-9._-]{3,40}$/.test(username)) {
    setUserStatus(
      "Use de 3 a 40 caracteres: letras, números, ponto, hífen ou sublinhado."
    );
    return;
  }

  if (!editingUsername && password.length < 8) {
    setUserStatus("A senha precisa ter pelo menos 8 caracteres.");
    return;
  }

  if (editingUsername && password && password.length < 8) {
    setUserStatus("A nova senha precisa ter pelo menos 8 caracteres.");
    return;
  }

  const saved = await runChange(async list => {
    if (editingUsername) {
      const user = list.find(item => item.username === editingUsername);

      if (!user) {
        throw new Error("Usuário não encontrado no GitHub.");
      }

      if (password) {
        Object.assign(user, await createPasswordRecord(password));
      }

      user.active = active;
    } else {
      if (list.some(item => item.username === username)) {
        throw new Error("Esse nome de usuário já existe.");
      }

      list.push({
        username,
        ...(await createPasswordRecord(password)),
        active,
        createdAt: new Date().toISOString()
      });
    }
  }, PUBLISHED);

  if (saved) {
    resetForm();
  }
});

async function toggleUser(username) {
  if (busy) {
    return;
  }

  const user = users.find(item => item.username === username);

  if (!user) {
    return;
  }

  const target = !user.active;

  if (!confirm((target ? "Ativar" : "Bloquear") + " o usuário " + username + "?")) {
    return;
  }

  await runChange(list => {
    const item = list.find(entry => entry.username === username);

    if (!item) {
      throw new Error("Usuário não encontrado no GitHub.");
    }

    item.active = target;
  }, PUBLISHED);
}

async function deleteUser(username) {
  if (busy) {
    return;
  }

  if (!confirm("Excluir definitivamente o usuário " + username + "?")) {
    return;
  }

  const deleted = await runChange(list => {
    const index = list.findIndex(item => item.username === username);

    if (index !== -1) {
      list.splice(index, 1);
    }
  }, PUBLISHED);

  if (deleted && editingUsername === username) {
    resetForm();
  }
}

async function connect(token) {
  setBusy(true);
  sessionStorage.setItem(TOKEN_KEY, token);
  setGithubStatus("Conectando ao GitHub...");

  try {
    const remote = await fetchRemoteUsers();

    users = remote.users;
    renderUsers();

    setGithubStatus("Conectado ao GitHub.");
    setUserStatus("Usuários carregados.");
    tokenInput.value = "";
  } catch (error) {
    sessionStorage.removeItem(TOKEN_KEY);
    setGithubStatus(error.message);
  } finally {
    setBusy(false);
  }
}

connectButton.addEventListener("click", () => {
  if (busy) {
    return;
  }

  const token = tokenInput.value.trim();

  if (!token) {
    setGithubStatus("Informe o token.");
    return;
  }

  connect(token);
});

disconnectButton.addEventListener("click", () => {
  sessionStorage.removeItem(TOKEN_KEY);
  tokenInput.value = "";

  users = [];
  editingUsername = null;
  resetForm();
  renderUsers();

  setGithubStatus("Token removido da sessão.");
  setUserStatus("Desconectado.");
});

cancelButton.addEventListener("click", resetForm);

tokenInput.value = "";
renderUsers();

if (getToken()) {
  connect(getToken());
}