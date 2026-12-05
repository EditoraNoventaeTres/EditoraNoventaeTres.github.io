// Transição de hover que revela a imagem "marbled" por cima da capa,
// avançando pixel a pixel na ordem da luminância (mais escuro -> mais claro).
// Resolução de trabalho reduzida (WORK_W x WORK_H) só por performance;
// o canvas é exibido em 100% via CSS, então a nitidez final depende do
// tamanho real da capa na tela, não da resolução de processamento.

const WORK_W = 300;
const WORK_H = Math.round((WORK_W * 210) / 140); // mantém a proporção 140:210
const PULSE_MS = 1000; // duração total do pulso (ida + volta)

function luminance(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

async function setupMarbleReveal(container, book) {
  let coverImg;
  let marbledImg;
  try {
    [coverImg, marbledImg] = await Promise.all([
      loadImage(book.cover),
      loadImage(book.marbled),
    ]);
  } catch (err) {
    console.error(`[marble-reveal] Falha ao carregar imagens de "${book.title}".`, err);
    container.classList.remove("book-cover--marbled"); // restaura a <img> original visível
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.className = "cover-marble-canvas";
  canvas.width = WORK_W;
  canvas.height = WORK_H;
  const ctx = canvas.getContext("2d");

  // Desenha a capa normal como base.
  ctx.drawImage(coverImg, 0, 0, WORK_W, WORK_H);

  // Pré-calcula a luminância de cada pixel da imagem marbled (uma única vez).
  const offscreen = document.createElement("canvas");
  offscreen.width = WORK_W;
  offscreen.height = WORK_H;
  const offCtx = offscreen.getContext("2d");
  offCtx.drawImage(marbledImg, 0, 0, WORK_W, WORK_H);

  let marbledData;
  try {
    marbledData = offCtx.getImageData(0, 0, WORK_W, WORK_H);
  } catch (err) {
    console.error(
      `[marble-reveal] Não foi possível ler os pixels de "${book.marbled}" (canvas tainted). ` +
        "Isso acontece quando a página é aberta direto via file:// — o navegador bloqueia a leitura " +
        "de pixels de imagens locais por segurança. Sirva o site por um servidor HTTP local " +
        "(ex.: `node server.js` na pasta do projeto) e recarregue a página.",
      err
    );
    container.classList.remove("book-cover--marbled"); // restaura a <img> original visível
    return;
  }

  container.appendChild(canvas);
  container.classList.add("book-cover--marbled");
  const pixelCount = WORK_W * WORK_H;
  const lum = new Float32Array(pixelCount);
  let minLum = Infinity;
  let maxLum = -Infinity;
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    const l = luminance(
      marbledData.data[o],
      marbledData.data[o + 1],
      marbledData.data[o + 2]
    );
    lum[i] = l;
    if (l < minLum) minLum = l;
    if (l > maxLum) maxLum = l;
  }

  const lumRange = maxLum - minLum;

  // Um único pulso de PULSE_MS: primeira metade revela (pixel aparece
  // quando lum <= threshold, do mais escuro pro mais claro); segunda
  // metade esconde com o critério invertido (pixel aparece quando
  // lum > threshold, também varrendo do mais escuro pro mais claro).
  // Isso faz o threshold andar sempre "pra frente" — nunca voltando —
  // então o fade-out não parece o fade-in tocado ao contrário.
  function renderAtPhase(t) {
    let showIfDarkerOrEqual;
    let localT;
    if (t <= 0.5) {
      showIfDarkerOrEqual = true;
      localT = t / 0.5;
    } else {
      showIfDarkerOrEqual = false;
      localT = (t - 0.5) / 0.5;
    }
    const threshold = minLum + lumRange * easeOutCubic(localT);

    ctx.drawImage(coverImg, 0, 0, WORK_W, WORK_H);
    const frame = ctx.getImageData(0, 0, WORK_W, WORK_H);
    for (let i = 0; i < pixelCount; i++) {
      const show = showIfDarkerOrEqual ? lum[i] <= threshold : lum[i] > threshold;
      if (show) {
        const o = i * 4;
        frame.data[o] = marbledData.data[o];
        frame.data[o + 1] = marbledData.data[o + 1];
        frame.data[o + 2] = marbledData.data[o + 2];
        frame.data[o + 3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
  }

  // Estado inicial: nasce totalmente "marbled" (t=0.5 = limiar no máximo,
  // todo pixel revelado), não a capa normal — a entrada na página começa
  // mostrando a arte marbled, e só depois transiciona pra capa (ver
  // revealCoverOnce, chamado de fora após a animação de tamanho).
  renderAtPhase(0.5);

  let animationFrame = null;
  let isPulsing = false;

  // Roda a fase de t=fromT até t=toT (na escala 0-1 usada por renderAtPhase)
  // ao longo de durationMs, chamando onDone ao fim. Reaproveitado tanto
  // pelo pulso completo do hover (0 -> 1) quanto pela transição única de
  // carregamento (0.5 -> 1, só a metade que "esconde" o marbled).
  function runPhaseAnimation(fromT, toT, durationMs, onDone) {
    if (isPulsing) return;
    isPulsing = true;
    const start = performance.now();
    function frame(now) {
      const rawT = Math.min((now - start) / durationMs, 1);
      renderAtPhase(fromT + (toT - fromT) * rawT);
      if (rawT < 1) {
        animationFrame = requestAnimationFrame(frame);
      } else {
        animationFrame = null;
        isPulsing = false;
        if (onDone) onDone();
      }
    }
    animationFrame = requestAnimationFrame(frame);
  }

  // Efeito passageiro: no hover, revela a versão marbled e, em seguida,
  // volta sozinho pra capa normal — não fica "grudado" na troca.
  function playPulse() {
    runPhaseAnimation(0, 1, PULSE_MS);
  }

  // Transição única (sem volta): sai do estado "totalmente marbled" (t=0.5,
  // já aplicado como estado inicial acima) e revela a capa normal, usando
  // a mesma lógica/threshold de luminância da segunda metade do pulso.
  // Usada na sequência de entrada da página.
  function revealCoverOnce(onDone) {
    runPhaseAnimation(0.5, 1, PULSE_MS / 2, onDone);
  }

  container.addEventListener("mouseenter", playPulse);
  container.addEventListener("focus", playPulse);

  return { revealCoverOnce };
}
