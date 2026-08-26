// Calcula o matiz/saturação médios de uma capa (uma única vez, com cache) e
// permite formatar isso como HSL em qualquer luminosidade — ex.: um tom
// claro pro fundo do quadro, um tom escuro e saturado pro botão.

const AVERAGE_HS_CACHE = new Map();
const SAMPLE_SIZE = 40; // resolução reduzida só pra tirar a média rápido

function loadImageForColor(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / d) % 6;
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: s * 100 };
}

async function getAverageHueSaturation(src) {
  if (AVERAGE_HS_CACHE.has(src)) {
    return AVERAGE_HS_CACHE.get(src);
  }

  let img;
  try {
    img = await loadImageForColor(src);
  } catch {
    AVERAGE_HS_CACHE.set(src, null);
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  let data;
  try {
    data = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  } catch (err) {
    console.error(
      `[cover-color] Não foi possível ler os pixels de "${src}" (canvas tainted). ` +
        "Sirva o site por um servidor HTTP local (node server.js) em vez de abrir via file://.",
      err
    );
    AVERAGE_HS_CACHE.set(src, null);
    return null;
  }

  let r = 0;
  let g = 0;
  let b = 0;
  const pixelCount = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  r /= pixelCount;
  g /= pixelCount;
  b /= pixelCount;

  const hs = rgbToHsl(r, g, b);
  AVERAGE_HS_CACHE.set(src, hs);
  return hs;
}

// lightness: 0-100. saturation: 0-100, ou null pra usar a saturação média real da capa.
async function getAverageColorHSL(src, lightness = 80, saturation = null) {
  const hs = await getAverageHueSaturation(src);
  if (!hs) return `hsl(0, 0%, ${lightness}%)`;
  const s = saturation === null ? hs.s : saturation;
  return `hsl(${hs.h.toFixed(1)}, ${s.toFixed(1)}%, ${lightness}%)`;
}
