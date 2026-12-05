document.getElementById("year").textContent = new Date().getFullYear();

// Precisa bater com o valor usado em style.css:
// .book-cover { animation-delay: calc(var(--stagger, 0) * 120ms); }
const STAGGER_MS = 120;

const grid = document.getElementById("book-grid");
const modal = document.getElementById("book-modal");
const modalImage = document.getElementById("modal-image");
const modalTitle = document.getElementById("modal-title");
const modalAuthor = document.getElementById("modal-author");
const modalBody = document.getElementById("modal-body");
const modalBuy = document.getElementById("modal-buy");
const modalClose = document.getElementById("modal-close");

function pickFeaturedBook() {
  if (SITE_CONFIG.featuredBookMode === "recent") {
    return BOOKS.reduce((newest, book) => (book.date > newest.date ? book : newest));
  }
  // "random": sorteia um livro a cada carregamento da página.
  return BOOKS[Math.floor(Math.random() * BOOKS.length)];
}

const featuredBook = pickFeaturedBook();

// O destaque sempre ocupa a mesma posição no grid (a primeira); só o
// livro exibido ali muda. Por isso ele é sempre colocado no início da
// lista de renderização, e os demais mantêm a ordem original de BOOKS.
const booksInRenderOrder = [featuredBook, ...BOOKS.filter((book) => book !== featuredBook)];

// Guarda, na ordem de renderização, a promise de setup de cada capa com
// marbled — usada depois pra tocar a sequência de revelação "uma por uma".
const marbledEntries = [];

booksInRenderOrder.forEach((book, index) => {
  const cover = document.createElement("button");
  cover.type = "button";
  cover.className = "book-cover";
  if (book === featuredBook) cover.classList.add("book-cover--featured");
  if (book.marbled) cover.classList.add("book-cover--marbled");
  cover.style.setProperty("--stagger", index);
  cover.setAttribute("aria-label", `${book.title}, ${book.author}`);
  cover.innerHTML = `<img src="${book.cover}" alt="Capa do livro ${book.title}" loading="lazy">`;
  cover.addEventListener("click", () => openBook(book));
  grid.appendChild(cover);

  if (book.marbled) {
    marbledEntries.push(setupMarbleReveal(cover, book));
  }
});

// Depois que a animação de entrada (cover-grow-in) da última capa termina,
// revela as versões marbled transicionando cada uma pra capa normal (mesma
// animação de threshold usada no hover). Não espera uma terminar pra
// começar a próxima — só aplica entre elas o mesmo intervalo (STAGGER_MS)
// usado no escalonamento da animação de entrada, então elas se sobrepõem.
const lastCover = grid.lastElementChild;
if (lastCover) {
  lastCover.addEventListener(
    "animationend",
    (event) => {
      if (event.animationName !== "cover-grow-in") return;
      revealMarbledCoversStaggered();
    },
    { once: true }
  );
}

function revealMarbledCoversStaggered() {
  marbledEntries.forEach((entryPromise, i) => {
    setTimeout(async () => {
      const controls = await entryPromise;
      if (!controls) return; // setup falhou (ex.: canvas tainted) — pula
      controls.revealCoverOnce();
    }, i * STAGGER_MS);
  });
}

// A capa em destaque ocupa 2 colunas + 2 linhas do grid. Deixar o
// tamanho dela só pro CSS Grid resolver (via aspect-ratio) acumula
// alguns pixels de diferença por causa de arredondamento de subpixel
// nas colunas em fr. Aqui medimos o tamanho real de uma capa normal já
// renderizada e aplicamos o dobro (+ o gap) direto em px, garantindo
// que a altura bata exatamente com "2 linhas normais + 1 gap".
const FEATURED_BREAKPOINT = window.matchMedia("(max-width: 480px)");

function syncFeaturedCoverSize() {
  if (FEATURED_BREAKPOINT.matches) {
    // Abaixo do breakpoint o destaque vira uma capa normal (span 1);
    // o CSS cuida do tamanho via aspect-ratio, sem overrides em px.
    return;
  }
  const featured = grid.querySelector(".book-cover--featured");
  const normal = grid.querySelector(".book-cover:not(.book-cover--featured)");
  if (!featured || !normal) return;

  // offsetWidth/offsetHeight (não getBoundingClientRect) porque são o
  // tamanho de layout puro, sem o transform: scale() da animação de
  // entrada — getBoundingClientRect mediria a capa ainda encolhida
  // caso rode antes da animação terminar.
  const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
  featured.style.width = `${normal.offsetWidth * 2 + gap}px`;
  featured.style.height = `${normal.offsetHeight * 2 + gap}px`;
}

// Em vez de medir uma única vez (o que é uma corrida contra o carregamento
// de fontes/imagens — se algo terminar de carregar e mudar a largura da
// coluna DEPOIS da medição, o tamanho em px fixado fica errado), observamos
// continuamente a capa normal de referência e re-sincronizamos toda vez
// que o tamanho dela mudar de verdade, seja qual for o motivo.
const referenceCover = grid.querySelector(".book-cover:not(.book-cover--featured)");
if (referenceCover && "ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(() => syncFeaturedCoverSize());
  resizeObserver.observe(referenceCover);
} else {
  // Fallback pra navegadores sem ResizeObserver: reagir só ao resize da janela.
  requestAnimationFrame(syncFeaturedCoverSize);
  window.addEventListener("resize", syncFeaturedCoverSize);
}

async function openBook(book) {
  modalImage.src = book.cover;
  modalImage.alt = `Capa do livro ${book.title}`;
  modalTitle.textContent = book.title;
  modalAuthor.textContent = book.author;
  modalBody.innerHTML = book.html;
  const buyText = book.buyText || "Compre agora o seu exemplar!";
  const buyLink = LINKS_DE_COMPRA[book.slug]?.trim() || book.buyLink;
  modalBuy.innerHTML = buyLink
    ? `<a target="_blank" rel="noopener" class="buy-button">${buyText}</a>`
    : book.buyText === "Compre o seu exemplar"
      ? '<button type="button" class="buy-button" disabled>Compre o seu exemplar</button><small class="buy-pending">Link de compra em breve</small>'
      : "";
  if (buyLink) modalBuy.querySelector("a").href = buyLink;
  modal.showModal();

  const [bgColor, buttonColor] = await Promise.all([
    getAverageColorHSL(book.cover, 80),
    getAverageColorHSL(book.cover, 28, 75),
  ]);
  modal.style.background = bgColor;
  modal.style.setProperty("--buy-button-color", buttonColor);
}

modalClose.addEventListener("click", () => modal.close());

modal.addEventListener("click", (event) => {
  if (event.target === modal) modal.close();
});
