
"use strict";

/* =========================================================
   Conversor PDF para PPTX
   Nelson Ferreira
   PDF.js 3.11.174
   PptxGenJS 3.12.0
   ========================================================= */

const librariesReady =
  typeof window.pdfjsLib !== "undefined" &&
  typeof window.PptxGenJS === "function";

if (typeof window.pdfjsLib !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

/* Elementos da interface */

const dropZone = document.getElementById("dropZone");
const pdfInput = document.getElementById("pdfInput");
const fileInfo = document.getElementById("fileInfo");
const fileNameEl = document.getElementById("fileName");
const fileMetaEl = document.getElementById("fileMeta");

const passwordBox = document.getElementById("passwordBox");
const pdfPasswordInput = document.getElementById("pdfPassword");
const unlockBtn = document.getElementById("unlockBtn");

const modeSelect = document.getElementById("modeSelect");
const modeHint = document.getElementById("modeHint");
const aspectSelect = document.getElementById("aspectSelect");
const qualitySelect = document.getElementById("qualitySelect");
const formatSelect = document.getElementById("formatSelect");
const pageRangeInput = document.getElementById("pageRangeInput");
const outputNameInput = document.getElementById("outputNameInput");
const notesCheck = document.getElementById("notesCheck");

const convertBtn = document.getElementById("convertBtn");
const cancelBtn = document.getElementById("cancelBtn");
const progressWrap = document.getElementById("progressWrap");
const progressBar = document.getElementById("progressBar");
const statusText = document.getElementById("statusText");

const previewWrap = document.getElementById("previewWrap");
const previewLabel = document.getElementById("previewLabel");
const previewCanvas = document.getElementById("previewCanvas");
const previewCtx = previewCanvas.getContext("2d");

const checkUpdateBtn = document.getElementById("checkUpdateBtn");
const updateBanner = document.getElementById("updateBanner");
const updateText = document.getElementById("updateText");
const reloadNowBtn = document.getElementById("reloadNowBtn");

/* Estado */

let currentPdf = null;
let currentBuffer = null;
let selectedFile = null;
let isCancelled = false;
let isConverting = false;
let swRegistration = null;
let pendingWorker = null;

/* Mensagens dos modos */

const MODE_HINTS = {
  hybrid:
    "<strong>Híbrido:</strong> Mantém fotos, gráficos, tabelas e fundos no slide e cria caixas de texto editáveis com as cores originais por cima.",

  objects:
    "<strong>Objetos Soltos:</strong> Extrai cada foto/imagem como objeto movível no PowerPoint + textos editáveis. (Formas desenhadas e tabelas sem imagem não vão como objetos).",

  image:
    "<strong>Imagem:</strong> Transforma cada página em um slide com 100% de fidelidade visual (textos ficam como imagem, mas disponíveis nas Notas)."
};

/* Verificação das bibliotecas */

window.addEventListener("load", () => {
  if (librariesReady) return;

  const missing = [];

  if (typeof window.pdfjsLib === "undefined") {
    missing.push("PDF.js");
  }

  if (typeof window.PptxGenJS !== "function") {
    missing.push("PptxGenJS");
  }

  convertBtn.disabled = true;
  progressWrap.style.display = "block";
  statusText.className = "status-text error";
  statusText.textContent =
    "Biblioteca(s) não carregada(s): " +
    missing.join(", ") +
    ". Verifique a conexão e recarregue a página.";
});

/* Utilitários */

function showUpdateNotice(message, showButton = false) {
  updateText.textContent = message;
  reloadNowBtn.style.display = showButton ? "inline-block" : "none";
  updateBanner.style.display = "flex";
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";

  const kb = bytes / 1024;

  if (kb < 1024) {
    return kb.toFixed(1) + " KB";
  }

  return (kb / 1024).toFixed(2) + " MB";
}

function parsePageRange(input, maxPages) {
  const trimmed = input.trim();

  if (!trimmed) {
    return Array.from({ length: maxPages }, (_, i) => i + 1);
  }

  const pages = new Set();
  const parts = trimmed.split(",");

  for (const part of parts) {
    const clean = part.trim();

    if (!clean) continue;

    if (clean.includes("-")) {
      const range = clean.split("-");

      if (range.length !== 2) {
        throw new Error(`Intervalo inválido: "${clean}"`);
      }

      const start = Number(range[0].trim());
      const end = Number(range[1].trim());

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end < 1 ||
        start > end
      ) {
        throw new Error(`Intervalo inválido: "${clean}"`);
      }

      for (
        let page = Math.max(1, start);
        page <= Math.min(maxPages, end);
        page++
      ) {
        pages.add(page);
      }
    } else {
      const page = Number(clean);

      if (
        !Number.isInteger(page) ||
        page < 1 ||
        page > maxPages
      ) {
        throw new Error(
          `Página inválida: "${clean}" (máx: ${maxPages})`
        );
      }

      pages.add(page);
    }
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);

  if (sorted.length === 0) {
    throw new Error("Nenhuma página válida selecionada.");
  }

  return sorted;
}

/* Carregamento do PDF */

async function loadPdfDocument(buffer, password = undefined) {
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: buffer.slice(0),
      password
    });

    currentPdf = await loadingTask.promise;

    passwordBox.style.display = "none";
    fileMetaEl.textContent =
      `${formatBytes(selectedFile.size)} • ${currentPdf.numPages} pág.`;

    convertBtn.disabled = false;

    const firstPage = await currentPdf.getPage(1);
    const viewport = firstPage.getViewport({ scale: 0.6 });

    previewCanvas.width = viewport.width;
    previewCanvas.height = viewport.height;

    previewCtx.fillStyle = "#ffffff";
    previewCtx.fillRect(
      0,
      0,
      previewCanvas.width,
      previewCanvas.height
    );

    await firstPage.render({
      canvasContext: previewCtx,
      viewport
    }).promise;

    firstPage.cleanup();

    previewLabel.textContent = "Pré-visualização (Página 1)";
    previewWrap.style.display = "block";

    progressWrap.style.display = "none";
  } catch (error) {
    if (error && error.name === "PasswordException") {
      passwordBox.style.display = "block";
      convertBtn.disabled = true;

      if (error.code === 2) {
        alert("Senha incorreta. Tente novamente.");
      }

      pdfPasswordInput.focus();
    } else {
      alert(
        "Não foi possível abrir o PDF: " +
        (error.message || "arquivo inválido.")
      );
    }
  }
}

async function handleFile(file) {
  if (
    !file ||
    (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    )
  ) {
    alert("Por favor, selecione um arquivo PDF válido.");
    return;
  }

  if (file.size > 100 * 1024 * 1024) {
    const proceed = confirm(
      "Este PDF possui mais de 100 MB. O processamento pode consumir bastante memória. Deseja continuar?"
    );

    if (!proceed) return;
  }

  selectedFile = file;
  currentPdf = null;

  convertBtn.disabled = true;
  passwordBox.style.display = "none";
  progressWrap.style.display = "none";
  previewWrap.style.display = "none";

  fileNameEl.textContent = file.name;
  fileMetaEl.textContent = formatBytes(file.size);
  fileInfo.style.display = "flex";

  outputNameInput.value =
    file.name.replace(/\.pdf$/i, "") + ".pptx";

  pdfPasswordInput.value = "";

  try {
    currentBuffer = await file.arrayBuffer();
    await loadPdfDocument(currentBuffer);
  } catch (error) {
    alert("Erro ao ler o arquivo: " + error.message);
  }
}

/* Eventos de arquivo e senha */

pdfInput.addEventListener("change", (event) => {
  if (event.target.files.length > 0) {
    handleFile(event.target.files[0]);
  }
});

unlockBtn.addEventListener("click", () => {
  if (currentBuffer) {
    loadPdfDocument(currentBuffer, pdfPasswordInput.value);
  }
});

pdfPasswordInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && currentBuffer) {
    loadPdfDocument(currentBuffer, pdfPasswordInput.value);
  }
});

/* Arrastar e soltar */

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragover");

  if (event.dataTransfer.files.length > 0) {
    const file = event.dataTransfer.files[0];

    try {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      pdfInput.files = transfer.files;
    } catch (_) {
      // Alguns navegadores não permitem atribuir arquivos ao input.
    }

    handleFile(file);
  }
});

/* Alteração do modo */

modeSelect.addEventListener("change", () => {
  const mode = modeSelect.value;

  modeHint.innerHTML = MODE_HINTS[mode];

  const disableImageOptions = mode === "objects";

  qualitySelect.disabled = disableImageOptions;
  formatSelect.disabled = disableImageOptions;
});

/* Cancelamento */

cancelBtn.addEventListener("click", () => {
  isCancelled = true;
  cancelBtn.disabled = true;
  statusText.textContent = "Cancelando...";
});

/* Funções de renderização e extração */

function createNoTextContext(context) {
  return new Proxy(context, {
    get(target, property) {
      if (
        property === "fillText" ||
        property === "strokeText"
      ) {
        return function () {};
      }

      const value = target[property];

      return typeof value === "function"
        ? value.bind(target)
        : value;
    },

    set(target, property, value) {
      target[property] = value;
      return true;
    }
  });
}

function rgbToHex(r, g, b) {
  return [r, g, b]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function detectBoxTextColor(
  fullData,
  bgData,
  canvasW,
  canvasH,
  box,
  renderScale
) {
  if (!fullData || !bgData) return "1F2937";

  const x0 = Math.max(
    0,
    Math.floor(box.xPt * renderScale)
  );

  const y0 = Math.max(
    0,
    Math.floor(box.yTopPt * renderScale)
  );

  const x1 = Math.min(
    canvasW - 1,
    Math.ceil((box.xPt + box.wPt) * renderScale)
  );

  const y1 = Math.min(
    canvasH - 1,
    Math.ceil(
      (box.yTopPt + box.fontSizePt * 1.15) * renderScale
    )
  );

  if (x1 <= x0 || y1 <= y0) {
    return "1F2937";
  }

  const stepX = Math.max(
    1,
    Math.floor((x1 - x0) / 18)
  );

  const stepY = Math.max(
    1,
    Math.floor((y1 - y0) / 8)
  );

  let maxDiff = 0;
  let bestColor = "1F2937";

  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      const index = (y * canvasW + x) * 4;

      const r = fullData[index];
      const g = fullData[index + 1];
      const b = fullData[index + 2];

      const diff =
        Math.abs(r - bgData[index]) +
        Math.abs(g - bgData[index + 1]) +
        Math.abs(b - bgData[index + 2]);

      if (diff > maxDiff) {
        maxDiff = diff;
        bestColor = rgbToHex(r, g, b);
      }
    }
  }

  return maxDiff > 35 ? bestColor : "1F2937";
}

function multiplyMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
  ];
}

function applyMatrix(matrix, x, y) {
  return [
    matrix[0] * x + matrix[2] * y + matrix[4],
    matrix[1] * x + matrix[3] * y + matrix[5]
  ];
}

function pdfImgToDataUrl(imgObj, tempCanvas, tempCtx) {
  if (!imgObj || !imgObj.width || !imgObj.height) {
    return null;
  }

  const width = imgObj.width;
  const height = imgObj.height;

  tempCanvas.width = width;
  tempCanvas.height = height;

  if (imgObj.bitmap) {
    tempCtx.clearRect(0, 0, width, height);
    tempCtx.drawImage(
      imgObj.bitmap,
      0,
      0,
      width,
      height
    );

    return tempCanvas.toDataURL("image/png");
  }

  if (!imgObj.data) return null;

  const source = imgObj.data;
  const rgba = new Uint8ClampedArray(
    width * height * 4
  );

  if (source.length === width * height * 4) {
    rgba.set(source);
  } else if (source.length === width * height * 3) {
    for (
      let i = 0, j = 0;
      i < width * height;
      i++, j += 3
    ) {
      const k = i * 4;

      rgba[k] = source[j];
      rgba[k + 1] = source[j + 1];
      rgba[k + 2] = source[j + 2];
      rgba[k + 3] = 255;
    }
  } else if (source.length === width * height) {
    for (let i = 0; i < width * height; i++) {
      const k = i * 4;

      rgba[k] = source[i];
      rgba[k + 1] = source[i];
      rgba[k + 2] = source[i];
      rgba[k + 3] = 255;
    }
  } else {
    const stride = Math.ceil(width / 8);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const byte = source[y * stride + (x >> 3)];
        const bit = (byte >> (7 - (x & 7))) & 1;
        const value = bit ? 255 : 0;
        const k = (y * width + x) * 4;

        rgba[k] = value;
        rgba[k + 1] = value;
        rgba[k + 2] = value;
        rgba[k + 3] = 255;
      }
    }
  }

  tempCtx.putImageData(
    new ImageData(rgba, width, height),
    0,
    0
  );

  return tempCanvas.toDataURL("image/png");
}

async function addExtractedImagesToSlide(
  page,
  slide,
  baseViewport,
  offsetX,
  offsetY,
  fitRatio
) {
  const operatorList = await page.getOperatorList();
  const OPS = pdfjsLib.OPS;

  const stack = [];
  let ctm = [1, 0, 0, 1, 0, 0];

  const imageCanvas = document.createElement("canvas");
  const imageContext = imageCanvas.getContext("2d");

  for (
    let i = 0;
    i < operatorList.fnArray.length;
    i++
  ) {
    const fn = operatorList.fnArray[i];
    const args = operatorList.argsArray[i];

    if (fn === OPS.save) {
      stack.push(ctm.slice());
    } else if (fn === OPS.restore) {
      if (stack.length > 0) {
        ctm = stack.pop();
      }
    } else if (fn === OPS.transform) {
      ctm = multiplyMatrix(ctm, args);
    } else if (fn === OPS.paintFormXObjectBegin) {
      stack.push(ctm.slice());

      if (
        Array.isArray(args[0]) &&
        args[0].length === 6
      ) {
        ctm = multiplyMatrix(ctm, args[0]);
      }
    } else if (fn === OPS.paintFormXObjectEnd) {
      if (stack.length > 0) {
        ctm = stack.pop();
      }
    } else if (
      fn === OPS.paintImageXObject ||
      fn === OPS.paintInlineImageXObject
    ) {
      let imageObject = null;

      if (fn === OPS.paintInlineImageXObject) {
        imageObject = args[0];
      } else {
        const imageId = args[0];

        if (page.objs.has(imageId)) {
          imageObject = page.objs.get(imageId);
        } else if (page.commonObjs.has(imageId)) {
          imageObject = page.commonObjs.get(imageId);
        }
      }

      const dataUrl = pdfImgToDataUrl(
        imageObject,
        imageCanvas,
        imageContext
      );

      if (!dataUrl) continue;

      const totalMatrix = multiplyMatrix(
        baseViewport.transform,
        ctm
      );

      const corners = [
        applyMatrix(totalMatrix, 0, 0),
        applyMatrix(totalMatrix, 1, 0),
        applyMatrix(totalMatrix, 0, 1),
        applyMatrix(totalMatrix, 1, 1)
      ];

      const xs = corners.map((corner) => corner[0]);
      const ys = corners.map((corner) => corner[1]);

      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      const widthPt = maxX - minX;
      const heightPt = maxY - minY;

      if (widthPt < 4 || heightPt < 4) continue;

      slide.addImage({
        data: dataUrl,
        x: offsetX + (minX / 72) * fitRatio,
        y: offsetY + (minY / 72) * fitRatio,
        w: (widthPt / 72) * fitRatio,
        h: (heightPt / 72) * fitRatio
      });
    }
  }
}

function extractNotesText(textContent) {
  const lines = [];
  let currentLine = [];
  let lastY = null;

  for (const item of textContent.items) {
    if (!item.str) continue;

    const y = item.transform[5];

    if (
      lastY !== null &&
      Math.abs(y - lastY) > 5
    ) {
      if (currentLine.length) {
        lines.push(currentLine.join(" "));
      }

      currentLine = [];
    }

    currentLine.push(item.str);
    lastY = y;
  }

  if (currentLine.length) {
    lines.push(currentLine.join(" "));
  }

  return lines.join("\n").replace(/ +/g, " ").trim();
}

function detectFontStyle(fontName, styles) {
  const styleInfo =
    styles && styles[fontName]
      ? styles[fontName].fontFamily || ""
      : "";

  const combined = `${fontName || ""} ${styleInfo}`;

  const bold = /bold|black|heavy|semibold|demi/i.test(combined);
  const italic = /italic|oblique/i.test(combined);

  let fontFace = "Arial";

  if (/courier|mono|consolas|menlo/i.test(combined)) {
    fontFace = "Courier New";
  } else if (/times|serif|georgia|garamond/i.test(combined)) {
    fontFace = "Times New Roman";
  }

  return { bold, italic, fontFace };
}

function addEditableTextToSlide(
  slide,
  textContent,
  pageHeight,
  offsetX,
  offsetY,
  fitRatio,
  fullData,
  bgData,
  canvasW,
  canvasH,
  renderScale
) {
  const rawItems = textContent.items
    .filter((item) => item.str && item.str.trim().length > 0)
    .map((item) => {
      const fontSizePt = Math.max(
        6,
        Math.hypot(item.transform[0], item.transform[1])
      );

      const xPt = item.transform[4];

      const yTopPt =
        pageHeight * 72 -
        item.transform[5] -
        fontSizePt * 0.9;

      const style = detectFontStyle(
        item.fontName,
        textContent.styles
      );

      return {
        str: item.str,
        xPt,
        yTopPt,
        wPt: item.width || item.str.length * fontSizePt * 0.5,
        fontSizePt,
        ...style
      };
    });

  rawItems.sort((a, b) => {
    if (Math.abs(a.yTopPt - b.yTopPt) > 4) {
      return a.yTopPt - b.yTopPt;
    }

    return a.xPt - b.xPt;
  });

  const merged = [];

  for (const item of rawItems) {
    const previous = merged[merged.length - 1];

    if (
      previous &&
      previous.bold === item.bold &&
      Math.abs(previous.fontSizePt - item.fontSizePt) <=
        Math.max(2, previous.fontSizePt * 0.2) &&
      Math.abs(previous.yTopPt - item.yTopPt) <=
        Math.max(4, previous.fontSizePt * 0.4) &&
      item.xPt - (previous.xPt + previous.wPt) <
        previous.fontSizePt * 1.4
    ) {
      const gap = item.xPt - (previous.xPt + previous.wPt);

      previous.str +=
        (gap > previous.fontSizePt * 0.15 ? " " : "") +
        item.str;

      previous.wPt = Math.max(
        previous.wPt,
        item.xPt + item.wPt - previous.xPt
      );
    } else {
      merged.push({ ...item });
    }
  }

  for (const box of merged) {
    const color = detectBoxTextColor(
      fullData,
      bgData,
      canvasW,
      canvasH,
      box,
      renderScale
    );

    const x = offsetX + (box.xPt / 72) * fitRatio;
    const y = offsetY + (box.yTopPt / 72) * fitRatio;

    const w = Math.max(
      0.3,
      (box.wPt / 72) * fitRatio + 0.3
    );

    const h = Math.max(
      0.2,
      (box.fontSizePt / 72) * fitRatio * 1.35
    );

    const fontSize = Math.max(
      6,
      Math.round(box.fontSizePt * fitRatio)
    );

    slide.addText(box.str, {
      x,
      y,
      w,
      h,
      fontSize,
      fontFace: box.fontFace,
      bold: box.bold,
      italic: box.italic,
      color,
      valign: "top",
      margin: 0
    });
  }
}

/* Conversão principal */

convertBtn.addEventListener("click", async () => {
  if (!currentPdf || isConverting) return;

  let pagesToConvert;

  try {
    pagesToConvert = parsePageRange(
      pageRangeInput.value,
      currentPdf.numPages
    );
  } catch (error) {
    alert(error.message);
    return;
  }

  isCancelled = false;
  isConverting = true;

  convertBtn.disabled = true;
  pdfInput.disabled = true;

  cancelBtn.style.display = "inline-block";
  cancelBtn.disabled = false;

  progressWrap.style.display = "block";
  progressBar.style.width = "0%";

  statusText.className = "status-text";
  statusText.textContent = "Preparando conversão...";

  try {
    const mode = modeSelect.value;
    const aspect = aspectSelect.value;
    const scale = parseFloat(qualitySelect.value);
    const imageFormat = formatSelect.value;
    const includeNotes = notesCheck.checked;

    const pptx = new PptxGenJS();

    let slideW;
    let slideH;

    if (aspect === "16x9") {
      slideW = 13.333333;
      slideH = 7.5;

      pptx.defineLayout({
        name: "PDF_WIDE_16_9",
        width: slideW,
        height: slideH
      });

      pptx.layout = "PDF_WIDE_16_9";
    } else if (aspect === "4x3") {
      slideW = 10;
      slideH = 7.5;

      pptx.defineLayout({
        name: "PDF_STANDARD_4_3",
        width: slideW,
        height: slideH
      });

      pptx.layout = "PDF_STANDARD_4_3";
    } else {
      const firstPage = await currentPdf.getPage(
        pagesToConvert[0]
      );

      const firstViewport = firstPage.getViewport({
        scale: 1
      });

      slideW = firstViewport.width / 72;
      slideH = firstViewport.height / 72;

      firstPage.cleanup();

      pptx.defineLayout({
        name: "PDF_LAYOUT",
        width: slideW,
        height: slideH
      });

      pptx.layout = "PDF_LAYOUT";
    }

    const fullCanvas = document.createElement("canvas");
    const fullCtx = fullCanvas.getContext(
      "2d",
      { willReadFrequently: true }
    );

    const bgCanvas = document.createElement("canvas");
    const bgCtx = bgCanvas.getContext(
      "2d",
      { willReadFrequently: true }
    );

    for (
      let i = 0;
      i < pagesToConvert.length;
      i++
    ) {
      if (isCancelled) {
        statusText.textContent =
          "Conversão cancelada pelo usuário.";

        statusText.className = "status-text error";
        return;
      }

      const pageNumber = pagesToConvert[i];

      statusText.textContent =
        `Processando página ${pageNumber} (${i + 1} de ${pagesToConvert.length})...`;

      const page = await currentPdf.getPage(pageNumber);

      const baseViewport = page.getViewport({ scale: 1 });

      const pageW = baseViewport.width / 72;
      const pageH = baseViewport.height / 72;

      const fitRatio = Math.min(
        slideW / pageW,
        slideH / pageH
      );

      const finalW = pageW * fitRatio;
      const finalH = pageH * fitRatio;

      const offsetX = (slideW - finalW) / 2;
      const offsetY = (slideH - finalH) / 2;

      const slide = pptx.addSlide();

      const activeScale = mode === "objects" ? 1.25 : scale;

      const renderViewport = page.getViewport({
        scale: activeScale
      });

      fullCanvas.width = renderViewport.width;
      fullCanvas.height = renderViewport.height;

      fullCtx.fillStyle = "#ffffff";
      fullCtx.fillRect(
        0,
        0,
        fullCanvas.width,
        fullCanvas.height
      );

      await page.render({
        canvasContext: fullCtx,
        viewport: renderViewport
      }).promise;

      previewCanvas.width = Math.min(
        400,
        fullCanvas.width
      );

      previewCanvas.height =
        (previewCanvas.width / fullCanvas.width) *
        fullCanvas.height;

      previewCtx.clearRect(
        0,
        0,
        previewCanvas.width,
        previewCanvas.height
      );

      previewCtx.drawImage(
        fullCanvas,
        0,
        0,
        previewCanvas.width,
        previewCanvas.height
      );

      previewLabel.textContent =
        `Convertendo página ${pageNumber}`;

      let textContent = null;

      if (includeNotes || mode !== "image") {
        textContent = await page.getTextContent();
      }

      if (mode === "image") {
        const imageData =
          imageFormat === "image/jpeg"
            ? fullCanvas.toDataURL("image/jpeg", 0.92)
            : fullCanvas.toDataURL("image/png");

        slide.addImage({
          data: imageData,
          x: offsetX,
          y: offsetY,
          w: finalW,
          h: finalH
        });
      } else if (mode === "hybrid") {
        bgCanvas.width = renderViewport.width;
        bgCanvas.height = renderViewport.height;

        bgCtx.fillStyle = "#ffffff";
        bgCtx.fillRect(
          0,
          0,
          bgCanvas.width,
          bgCanvas.height
        );

        const noTextContext = createNoTextContext(bgCtx);

        await page.render({
          canvasContext: noTextContext,
          viewport: renderViewport
        }).promise;

        const backgroundData =
          imageFormat === "image/jpeg"
            ? bgCanvas.toDataURL("image/jpeg", 0.92)
            : bgCanvas.toDataURL("image/png");

        slide.addImage({
          data: backgroundData,
          x: offsetX,
          y: offsetY,
          w: finalW,
          h: finalH
        });

        const fullPixels = fullCtx.getImageData(
          0,
          0,
          fullCanvas.width,
          fullCanvas.height
        ).data;

        const backgroundPixels = bgCtx.getImageData(
          0,
          0,
          bgCanvas.width,
          bgCanvas.height
        ).data;

        addEditableTextToSlide(
          slide,
          textContent,
          pageH,
          offsetX,
          offsetY,
          fitRatio,
          fullPixels,
          backgroundPixels,
          fullCanvas.width,
          fullCanvas.height,
          activeScale
        );
      } else if (mode === "objects") {
        await addExtractedImagesToSlide(
          page,
          slide,
          baseViewport,
          offsetX,
          offsetY,
          fitRatio
        );

        bgCanvas.width = renderViewport.width;
        bgCanvas.height = renderViewport.height;

        bgCtx.fillStyle = "#ffffff";
        bgCtx.fillRect(
          0,
          0,
          bgCanvas.width,
          bgCanvas.height
        );

        const noTextContext = createNoTextContext(bgCtx);

        await page.render({
          canvasContext: noTextContext,
          viewport: renderViewport
        }).promise;

        const fullPixels = fullCtx.getImageData(
          0,
          0,
          fullCanvas.width,
          fullCanvas.height
        ).data;

        const backgroundPixels = bgCtx.getImageData(
          0,
          0,
          bgCanvas.width,
          bgCanvas.height
        ).data;

        addEditableTextToSlide(
          slide,
          textContent,
          pageH,
          offsetX,
          offsetY,
          fitRatio,
          fullPixels,
          backgroundPixels,
          fullCanvas.width,
          fullCanvas.height,
          activeScale
        );
      }

      if (includeNotes && textContent) {
        const notes = extractNotesText(textContent);

        if (notes) {
          slide.addNotes(notes);
        }
      }

      page.cleanup();

      const percent = Math.round(
        ((i + 1) / pagesToConvert.length) * 90
      );

      progressBar.style.width = `${percent}%`;

      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    if (isCancelled) {
      statusText.textContent =
        "Conversão cancelada pelo usuário.";

      statusText.className = "status-text error";
      return;
    }

    statusText.textContent = "Empacotando arquivo PPTX...";

    let outputName =
      outputNameInput.value.trim() || "apresentacao.pptx";

    if (!outputName.toLowerCase().endsWith(".pptx")) {
      outputName += ".pptx";
    }

    await pptx.writeFile({
      fileName: outputName
    });

    progressBar.style.width = "100%";

    previewLabel.textContent = "Concluído";

    statusText.textContent =
      `Pronto! "${outputName}" (${pagesToConvert.length} slides) foi baixado.`;

    statusText.className = "status-text success";
  } catch (error) {
    console.error("Erro na conversão:", error);

    statusText.textContent =
      "Erro na conversão: " +
      (error.message || "falha desconhecida.");

    statusText.className = "status-text error";
  } finally {
    isConverting = false;

    convertBtn.disabled = !currentPdf;
    pdfInput.disabled = false;

    cancelBtn.style.display = "none";
    cancelBtn.disabled = false;
  }
});

/* =========================================================
   Service Worker e atualização do aplicativo
   ========================================================= */

reloadNowBtn.addEventListener("click", () => {
  if (pendingWorker) {
    pendingWorker.postMessage({ type: "SKIP_WAITING" });
  } else {
    window.location.reload();
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      swRegistration = await navigator.serviceWorker.register(
        "./service-worker.js"
      );

      swRegistration.update().catch(() => {});

      if (swRegistration.waiting) {
        pendingWorker = swRegistration.waiting;

        showUpdateNotice(
          "Nova versão disponível!",
          true
        );
      }

      swRegistration.addEventListener("updatefound", () => {
        const newWorker = swRegistration.installing;

        if (!newWorker) return;

        newWorker.addEventListener("statechange", () => {
          if (
            newWorker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            pendingWorker = newWorker;

            showUpdateNotice(
              "Nova versão disponível! Clique em Atualizar.",
              true
            );
          }
        });
      });

      let refreshing = false;

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          if (refreshing) return;

          refreshing = true;

          if (isConverting) {
            showUpdateNotice(
              "Atualização pronta. Aplique após concluir a conversão.",
              true
            );
          } else {
            window.location.reload();
          }
        }
      );
    } catch (error) {
      console.warn(
        "Erro ao registrar Service Worker:",
        error
      );
    }
  });
}

/* Verificar atualização manualmente */

checkUpdateBtn.addEventListener("click", async () => {
  if (!navigator.onLine) {
    showUpdateNotice(
      "Você está offline. Conecte-se para verificar.",
      false
    );

    setTimeout(() => {
      updateBanner.style.display = "none";
    }, 3000);

    return;
  }

  checkUpdateBtn.textContent = "Verificando...";

  try {
    if (swRegistration) {
      await swRegistration.update();

      if (swRegistration.waiting) {
        pendingWorker = swRegistration.waiting;

        showUpdateNotice(
          "Nova versão disponível!",
          true
        );

        return;
      }
    }

    showUpdateNotice(
      "Verificação concluída! Não há atualização pendente.",
      false
    );

    setTimeout(() => {
      updateBanner.style.display = "none";
    }, 3000);
  } catch (error) {
    console.error("Falha ao verificar atualização:", error);

    showUpdateNotice(
      "Não foi possível verificar agora.",
      false
    );

    setTimeout(() => {
      updateBanner.style.display = "none";
    }, 3000);
  } finally {
    checkUpdateBtn.textContent = "Verificar atualização";
  }
});
