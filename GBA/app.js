
'use strict';

/* =========================================
   CONFIGURAÇÕES
========================================= */

const DB_NAME = 'MyBoyWebGBA_Rebuilt';
const DB_VERSION = 1;
const CORE_BASE = 'https://cdn.emulatorjs.org/stable/data/';

const $ = id => document.getElementById(id);

const KEYMAP = {
  UP: ['ArrowUp', 'ArrowUp', 38],
  DOWN: ['ArrowDown', 'ArrowDown', 40],
  LEFT: ['ArrowLeft', 'ArrowLeft', 37],
  RIGHT: ['ArrowRight', 'ArrowRight', 39],
  B: ['z', 'KeyZ', 90],
  A: ['x', 'KeyX', 88],
  L: ['a', 'KeyA', 65],
  R: ['s', 'KeyS', 83],
  START: ['Enter', 'Enter', 13],
  SELECT: ['Shift', 'ShiftLeft', 16]
};

const state = {
  db: null,
  rom: null,
  romUrl: null,
  loadingTimer: null,
  session: 0,
  started: false,
  landscape: false,
  pressed: new Set()
};

/* =========================================
   BANCO DE DADOS
========================================= */

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;

      if (!db.objectStoreNames.contains('roms')) {
        db.createObjectStore('roms', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('saves')) {
        db.createObjectStore('saves', { keyPath: 'romId' });
      }
    };

    req.onsuccess = () => {
      state.db = req.result;
      resolve(db);
    };

    req.onerror = () => reject(req.error);
  });
}

function store(name, mode, action) {
  return new Promise((resolve, reject) => {
    const tx = state.db.transaction(name, mode);
    const req = action(tx.objectStore(name));

    if (req) {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } else {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    }
  });
}

const getRoms = () => store('roms', 'readonly', s => s.getAll());
const putRom = rom => store('roms', 'readwrite', s => s.put(rom));
const deleteRom = id => store('roms', 'readwrite', s => s.delete(id));

/* =========================================
   BIBLIOTECA
========================================= */

function message(text) {
  $('status').textContent = text;
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function makeId(file, buffer) {
  return `${file.name.toLowerCase()}_${buffer.byteLength}_${buffer.byteLength ? new Uint8Array(buffer)[0] : 0}`;
}

async function renderLibrary() {
  const list = await getRoms();

  list.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));

  $('count').textContent =
    `${list.length} ${list.length === 1 ? 'jogo' : 'jogos'}`;

  if (!list.length) {
    $('library').innerHTML = `
      <div class="card p-6 text-center text-sm text-gray-500">
        Sua biblioteca está vazia. Carregue uma ROM para começar.
      </div>
    `;
    return;
  }

  $('library').innerHTML = list.map(rom => `
    <article class="card p-3 flex items-center gap-3">
      <div class="w-12 h-12 rounded-xl bg-indigo-950 grid place-items-center font-black text-indigo-200">
        GBA
      </div>

      <button class="flex-1 text-left min-w-0" data-open="${esc(rom.id)}">
        <strong class="block text-sm truncate">${esc(rom.name)}</strong>
        <span class="text-xs text-gray-500">
          ${(rom.size / 1048576).toFixed(2)} MB ·
          ${rom.lastPlayed
            ? new Date(rom.lastPlayed).toLocaleDateString('pt-BR')
            : 'Nunca iniciado'}
        </span>
      </button>

      <button class="btn danger !p-2 text-xs" data-delete="${esc(rom.id)}">
        Excluir
      </button>
    </article>
  `).join('');
}

$('library').addEventListener('click', async event => {
  const open = event.target.closest('[data-open]');
  const del = event.target.closest('[data-delete]');

  if (open) {
    await launchSaved(open.dataset.open);
  }

  if (del && confirm('Excluir esta ROM da biblioteca?')) {
    await deleteRom(del.dataset.delete);
    await renderLibrary();
  }
});

/* =========================================
   IMPORTAÇÃO DE ROM
========================================= */

async function readRom(file) {
  let buffer = await file.arrayBuffer();
  let name = file.name;

  if (/\.zip$/i.test(file.name)) {
    if (!window.JSZip) {
      throw Error('O componente de leitura ZIP não foi carregado.');
    }

    const zip = await JSZip.loadAsync(buffer);

    const entries = Object.values(zip.files).filter(file =>
      !file.dir && /\.(gba|agb|bin)$/i.test(file.name)
    );

    if (!entries.length) {
      throw Error('O ZIP não contém arquivo .gba, .agb ou .bin.');
    }

    if (entries.length > 1) {
      message(`ZIP contém ${entries.length} ROMs; será usada: ${entries[0].name}`);
    }

    buffer = await entries[0].async('arraybuffer');
    name = entries[0].name.split('/').pop();
  }

  if (buffer.byteLength < 0xC0) {
    throw Error('O arquivo é pequeno demais para ser uma ROM GBA válida.');
  }

  if (buffer.byteLength > 64 * 1024 * 1024) {
    throw Error('ROM maior que 64 MB.');
  }

  return {
    id: makeId({ name }, buffer),
    name: name.replace(/\.(gba|agb|bin)$/i, ''),
    fileName: name,
    data: buffer,
    size: buffer.byteLength,
    lastPlayed: Date.now()
  };
}

$('romFile').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    message(`Lendo ${file.name}…`);

    const rom = await readRom(file);

    await putRom(rom);
    await renderLibrary();

    message(`${rom.name} adicionado à biblioteca.`);

    await startGame(rom);

  } catch (error) {
    console.error(error);
    message(error.message || 'Falha ao abrir arquivo.');
    alert(error.message || 'Falha ao abrir arquivo.');

  } finally {
    event.target.value = '';
  }
});

async function launchSaved(id) {
  const rom = (await getRoms()).find(item => item.id === id);

  if (!rom) {
    message('ROM não encontrada.');
    return;
  }

  rom.lastPlayed = Date.now();

  await putRom(rom);
  await renderLibrary();
  await startGame(rom);
}

/* =========================================
   EMULADOR
========================================= */

function showError(title, detail) {
  $('load-layer').classList.add('hidden');
  $('errorTitle').textContent = title;
  $('errorText').textContent = detail;
  $('error-layer').style.display = 'flex';
}

function stopSession() {
  state.session++;

  clearTimeout(state.loadingTimer);
  state.loadingTimer = null;
  state.started = false;

  for (const key of [...state.pressed]) {
    sendKey(key, false);
  }

  state.pressed.clear();

  if (state.romUrl) {
    URL.revokeObjectURL(state.romUrl);
    state.romUrl = null;
  }

  $('emulator').src = 'about:blank';
}

async function startGame(rom) {
  stopSession();

  const session = state.session;

  state.rom = rom;
  state.started = false;

  $('home').classList.add('hidden');
  $('game').classList.add('active');

  document.body.classList.add('game-open');

  $('gameTitle').textContent = rom.name;

  $('load-layer').classList.remove('hidden');
  $('error-layer').style.display = 'none';

  $('loadTitle').textContent = 'Inicializando o núcleo GBA…';
  $('loadText').textContent = 'Preparando uma sessão isolada do EmulatorJS.';

  const bytes = rom.data instanceof ArrayBuffer
    ? rom.data
    : rom.data.buffer.slice(
        rom.data.byteOffset,
        rom.data.byteOffset + rom.data.byteLength
      );

  state.romUrl = URL.createObjectURL(
    new Blob([bytes], { type: 'application/octet-stream' })
  );

  const gameUrl = JSON.stringify(state.romUrl);
  const gameName = JSON.stringify(rom.name);
  const dataPath = JSON.stringify(CORE_BASE);
  const sessionId = JSON.stringify(session);

  /*
    O HTML interno do emulador fica em uma string JavaScript.
    Como este código está em arquivo externo, a tag script
    interna não encerra o script principal da página.
  */

  const frameDoc = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body,#game {
  margin:0;
  width:100%;
  height:100%;
  background:#000;
  overflow:hidden;
}
#game {
  display:flex;
  align-items:center;
  justify-content:center;
}
</style>
</head>
<body>
<div id="game"></div>
<script>
window.EJS_player = '#game';
window.EJS_core = 'gba';
window.EJS_gameName = ${gameName};
window.EJS_gameUrl = ${gameUrl};
window.EJS_pathtodata = ${dataPath};
window.EJS_startOnLoaded = true;
window.EJS_language = 'pt-BR';
window.EJS_color = '#5968d8';

try {
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: function() { return []; }
  });
} catch(e) {
  try {
    navigator.getGamepads = function() { return []; };
  } catch(_) {}
}

window.EJS_ready = function() {
  parent.postMessage({
    type: 'MYBOY_EJS_READY',
    session: ${sessionId}
  }, '*');
};

window.EJS_onGameStart = function() {
  parent.postMessage({
    type: 'MYBOY_EJS_STARTED',
    session: ${sessionId}
  }, '*');
};

var loader = document.createElement('script');

loader.src = ${JSON.stringify(CORE_BASE + 'loader.js')};
loader.async = true;

loader.onerror = function() {
  parent.postMessage({
    type: 'MYBOY_EJS_ERROR',
    session: ${sessionId},
    message: 'Não foi possível baixar o loader.js da CDN EmulatorJS.'
  }, '*');
};

document.body.appendChild(loader);
<\/script>
</body>
</html>`;

  $('emulator').srcdoc = frameDoc;

  state.loadingTimer = setTimeout(() => {
    if (session !== state.session || state.started) return;

    showError(
      'O emulador não confirmou a inicialização',
      'O EmulatorJS não confirmou o início do jogo após 45 segundos. Verifique a conexão com cdn.emulatorjs.org, bloqueadores de conteúdo e o Console do navegador (F12).'
    );
  }, 45000);
}

/* =========================================
   COMUNICAÇÃO COM O IFRAME
========================================= */

window.addEventListener('message', event => {
  const frame = $('emulator');

  if (event.source !== frame.contentWindow) return;

  const data = event.data || {};

  if (data.session !== state.session) return;

  if (data.type === 'MYBOY_EJS_READY') {
    $('loadText').textContent =
      'Núcleo carregado. Aguardando o jogo iniciar…';

  } else if (data.type === 'MYBOY_EJS_STARTED') {
    state.started = true;

    clearTimeout(state.loadingTimer);

    $('load-layer').classList.add('hidden');
    $('error-layer').style.display = 'none';

  } else if (data.type === 'MYBOY_EJS_ERROR') {
    clearTimeout(state.loadingTimer);

    showError(
      'Falha ao carregar o EmulatorJS',
      data.message || 'Erro ao carregar o núcleo.'
    );
  }
});

/* =========================================
   TECLADO
========================================= */

function findMappedKey(event) {
  return Object.entries(KEYMAP).find(([name, values]) =>
    values[1] === event.code || values[0] === event.key
  );
}

function sendKey(name, down) {
  const map = KEYMAP[name];
  if (!map) return;

  const [key, code, keyCode] = map;
  const frame = $('emulator');

  try {
    const win = frame.contentWindow;
    const doc = frame.contentDocument;

    if (!win || !doc) return;

    const frameEvent = new win.KeyboardEvent(
      down ? 'keydown' : 'keyup',
      {
        key,
        code,
        keyCode,
        which: keyCode,
        bubbles: true,
        cancelable: true
      }
    );

    doc.dispatchEvent(frameEvent);
    win.dispatchEvent(frameEvent);

  } catch (error) {
    console.warn('Não foi possível enviar tecla ao emulador:', error);
  }
}

function press(name, down, element) {
  if (down) {
    if (state.pressed.has(name)) return;
    state.pressed.add(name);
  } else {
    if (!state.pressed.has(name)) return;
    state.pressed.delete(name);
  }

  if (element) {
    element.classList.toggle('down', down);
  }

  sendKey(name, down);
}

function releaseAllKeys() {
  for (const name of [...state.pressed]) {
    press(name, false);
  }
}

function bindFrameKeyboard() {
  try {
    const win = $('emulator').contentWindow;

    if (!win || win.__myBoyKeyboardBound) return;

    win.__myBoyKeyboardBound = true;

    const route = event => {
      if (!event.isTrusted) return;

      const entry = findMappedKey(event);
      if (!entry) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      press(entry[0], event.type === 'keydown');
    };

    win.addEventListener('keydown', route, true);
    win.addEventListener('keyup', route, true);
    win.addEventListener('blur', releaseAllKeys);

  } catch (error) {
    console.warn('Não foi possível ativar o teclado no iframe:', error);
  }
}

$('emulator').addEventListener('load', bindFrameKeyboard);

window.addEventListener('keydown', event => {
  if (!$('game').classList.contains('active')) return;

  const entry = findMappedKey(event);

  if (entry) {
    event.preventDefault();
    press(entry[0], true);
  }

  if (event.code === 'Space') {
    event.preventDefault();
  }
});

window.addEventListener('keyup', event => {
  const entry = findMappedKey(event);

  if (entry) {
    press(entry[0], false);
  }
});

window.addEventListener('blur', releaseAllKeys);

/* =========================================
   CONTROLES TOUCH
========================================= */

document.querySelectorAll('[data-key]').forEach(element => {
  const key = element.dataset.key;

  element.addEventListener('pointerdown', event => {
    event.preventDefault();

    element.setPointerCapture?.(event.pointerId);

    press(key, true, element);
  });

  for (const type of [
    'pointerup',
    'pointercancel',
    'lostpointercapture'
  ]) {
    element.addEventListener(type, event => {
      event.preventDefault();
      press(key, false, element);
    });
  }
});

/* =========================================
   CONTROLE USB / BLUETOOTH
========================================= */

function pollGamepad() {
  if (
    $('game').classList.contains('active') &&
    navigator.getGamepads
  ) {
    try {
      const gamepad = [...navigator.getGamepads()].find(Boolean);

      if (gamepad) {
        const mapping = {
          UP: gamepad.buttons[12]?.pressed || gamepad.axes[1] < -.45,
          DOWN: gamepad.buttons[13]?.pressed || gamepad.axes[1] > .45,
          LEFT: gamepad.buttons[14]?.pressed || gamepad.axes[0] < -.45,
          RIGHT: gamepad.buttons[15]?.pressed || gamepad.axes[0] > .45,
          B: gamepad.buttons[0]?.pressed || gamepad.buttons[1]?.pressed,
          A: gamepad.buttons[2]?.pressed || gamepad.buttons[3]?.pressed,
          L: gamepad.buttons[4]?.pressed,
          R: gamepad.buttons[5]?.pressed,
          SELECT: gamepad.buttons[8]?.pressed,
          START: gamepad.buttons[9]?.pressed
        };

        for (const [key, value] of Object.entries(mapping)) {
          press(key, !!value);
        }
      } else {
        for (const key of [...state.pressed]) {
          if (KEYMAP[key]) press(key, false);
        }
      }

    } catch (error) {
      console.warn('Erro ao ler controle:', error);
    }
  }

  requestAnimationFrame(pollGamepad);
}

requestAnimationFrame(pollGamepad);

/* =========================================
   NAVEGAÇÃO E TELA
========================================= */

function backHome() {
  stopSession();

  $('game').classList.remove('active');
  $('home').classList.remove('hidden');

  document.body.classList.remove('game-open');

  $('error-layer').style.display = 'none';
  $('load-layer').classList.remove('hidden');
}

$('back').addEventListener('click', backHome);
$('errorBack').addEventListener('click', backHome);

$('retry').addEventListener('click', () => {
  if (state.rom) {
    startGame(state.rom);
  }
});

$('orientation').addEventListener('click', () => {
  state.landscape = !state.landscape;

  $('game').classList.toggle(
    'landscape',
    state.landscape
  );
});

$('fullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.();
  }
});

/* =========================================
   CONFIGURAÇÕES
========================================= */

function settings(open) {
  $('settings').classList.toggle('hidden', !open);
  $('settings').classList.toggle('flex', open);
}

$('settingsHome').addEventListener('click', () => settings(true));
$('closeSettings').addEventListener('click', () => settings(false));

$('settings').addEventListener('click', event => {
  if (event.target === $('settings')) {
    settings(false);
  }
});

$('opacity').addEventListener('input', event => {
  const value = Number(event.target.value);

  $('opacityLabel').textContent = value + '%';

  document.documentElement.style.setProperty(
    '--opacity',
    value / 100
  );

  localStorage.setItem('mb_opacity', value);
});

$('scale').addEventListener('input', event => {
  const value = Number(event.target.value);

  $('scaleLabel').textContent = value + '%';

  document.documentElement.style.setProperty(
    '--scale',
    value / 100
  );

  localStorage.setItem('mb_scale', value);
});

$('refresh').addEventListener('click', renderLibrary);

/* =========================================
   INICIALIZAÇÃO
========================================= */

(async function init() {
  try {
    await openDB();

    const opacity = localStorage.getItem('mb_opacity') || 80;
    const scale = localStorage.getItem('mb_scale') || 100;

    $('opacity').value = opacity;
    $('opacityLabel').textContent = opacity + '%';

    document.documentElement.style.setProperty(
      '--opacity',
      opacity / 100
    );

    $('scale').value = scale;
    $('scaleLabel').textContent = scale + '%';

    document.documentElement.style.setProperty(
      '--scale',
      scale / 100
    );

    await renderLibrary();

  } catch (error) {
    console.error(error);

    message(
      'Não foi possível inicializar o armazenamento local: ' +
      error.message
    );
  }
})();
