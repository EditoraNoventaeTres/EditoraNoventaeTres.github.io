document.getElementById("year").textContent = new Date().getFullYear();

const grid = document.getElementById("book-grid");
const modal = document.getElementById("book-modal");
const modalImage = document.getElementById("modal-image");
const modalTitle = document.getElementById("modal-title");
const modalAuthor = document.getElementById("modal-author");
const modalBody = document.getElementById("modal-body");
const modalBuy = document.getElementById("modal-buy");
const modalClose = document.getElementById("modal-close");

BOOKS.forEach((book, index) => {
  const cover = document.createElement("button");
  cover.type = "button";
  cover.className = "book-cover";
  if (book.featured) cover.classList.add("book-cover--featured");
  cover.style.setProperty("--stagger", index);
  cover.setAttribute("aria-label", `${book.title}, ${book.author}`);
  cover.innerHTML = `<img src="${book.cover}" alt="Capa do livro ${book.title}" loading="lazy">`;
  cover.addEventListener("click", () => openBook(book));
  grid.appendChild(cover);

  if (book.marbled) {
    setupMarbleReveal(cover, book);
  }
});

async function openBook(book) {
  modalImage.src = book.cover;
  modalImage.alt = `Capa do livro ${book.title}`;
  modalTitle.textContent = book.title;
  modalAuthor.textContent = book.author;
  modalBody.innerHTML = book.html;
  const buyText = book.buyText || "Compre agora o seu exemplar!";
  modalBuy.innerHTML = book.buyLink
    ? `<a href="${book.buyLink}" target="_blank" rel="noopener" class="buy-button">${buyText}</a>`
    : "";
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
