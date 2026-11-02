// Ferramenta SÓ de desenvolvimento: um seletor flutuante pra trocar as
// fontes de título/corpo em tempo real, sem editar CSS.
//
// Trava de segurança: só ativa em localhost/127.0.0.1. Mesmo que este
// arquivo seja publicado por engano, ele não faz nada no site real.
(function () {
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!isLocal) return;

  // Lista única — as mesmas opções aparecem nos dois seletores (título e corpo).
  // Cada opção: nome visível, parâmetro pra URL do Google Fonts (weights/ital
  // que já testamos), e a pilha de fallback usada na custom property.
  const FONT_OPTIONS = [
    { name: "Wittgenstein", param: "Wittgenstein:ital,wght@0,400..900;1,400..900", stack: '"Wittgenstein", Georgia, serif' },
    { name: "Gentium Plus", param: "Gentium+Plus:ital,wght@0,400;0,700;1,400;1,700", stack: '"Gentium Plus", Georgia, serif' },
    { name: "Playfair Display (Didone)", param: "Playfair+Display:ital,wght@0,400..900;1,400..900", stack: '"Playfair Display", Georgia, serif' },
    { name: "Bodoni Moda (Didone)", param: "Bodoni+Moda:ital,wght@0,400..900;1,400..900", stack: '"Bodoni Moda", Georgia, serif' },
    { name: "Newsreader (Transicional)", param: "Newsreader:ital,wght@0,200..800;1,200..800", stack: '"Newsreader", Georgia, serif' },
    { name: "Source Serif 4 (Transicional)", param: "Source+Serif+4:ital,wght@0,200..900;1,200..900", stack: '"Source Serif 4", Georgia, serif' },
    { name: "Lora (Transicional)", param: "Lora:ital,wght@0,400..700;1,400..700", stack: '"Lora", Georgia, serif' },
    { name: "Lustria", param: "Lustria", stack: '"Lustria", Georgia, serif' },
    { name: "Junge", param: "Junge", stack: '"Junge", Georgia, serif' },
    { name: "Open Sans", param: "Open+Sans:ital,wght@0,400;0,600;1,400", stack: '"Open Sans", system-ui, sans-serif' },
    { name: "Inter", param: "Inter:ital,wght@0,400;0,600;1,400", stack: '"Inter", system-ui, sans-serif' },
    { name: "Karla", param: "Karla:ital,wght@0,400;0,600;1,400", stack: '"Karla", system-ui, sans-serif' },
    { name: "Source Sans 3", param: "Source+Sans+3:ital,wght@0,400;0,600;1,400", stack: '"Source Sans 3", system-ui, sans-serif' },
    { name: "Work Sans", param: "Work+Sans:ital,wght@0,400;0,600;1,400", stack: '"Work Sans", system-ui, sans-serif' },
  ];

  const DEFAULTS = {
    "--font-heading": "Bodoni+Moda:ital,wght@0,400..900;1,400..900",
    "--font-body": "Newsreader:ital,wght@0,200..800;1,200..800",
  };

  const loadedFamilies = new Set();

  function loadGoogleFont(param) {
    if (loadedFamilies.has(param)) return;
    loadedFamilies.add(param);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${param}&display=swap`;
    document.head.appendChild(link);
  }

  function applyFont(cssVar, option) {
    loadGoogleFont(option.param);
    document.documentElement.style.setProperty(cssVar, option.stack);
    localStorage.setItem(cssVar, JSON.stringify(option));
  }

  function buildSelect(cssVar, label) {
    const wrapper = document.createElement("label");
    wrapper.style.cssText = "display:flex; flex-direction:column; gap:4px; font:12px system-ui,sans-serif; color:#eee;";
    wrapper.textContent = label;

    const select = document.createElement("select");
    select.style.cssText = "font:13px system-ui,sans-serif; padding:4px;";
    FONT_OPTIONS.forEach((opt, i) => {
      const el = document.createElement("option");
      el.value = i;
      el.textContent = opt.name;
      select.appendChild(el);
    });

    const saved = localStorage.getItem(cssVar);
    const wantedParam = saved ? JSON.parse(saved).param : DEFAULTS[cssVar];
    let initialIndex = FONT_OPTIONS.findIndex((o) => o.param === wantedParam);
    if (initialIndex < 0) initialIndex = 0;
    select.value = initialIndex;
    applyFont(cssVar, FONT_OPTIONS[initialIndex]);

    select.addEventListener("change", () => {
      applyFont(cssVar, FONT_OPTIONS[select.value]);
    });

    wrapper.appendChild(select);
    return wrapper;
  }

  function init() {
    const panel = document.createElement("div");
    panel.style.cssText = `
      position: fixed;
      top: 12px;
      right: 12px;
      z-index: 99999;
      background: rgba(20, 20, 20, 0.9);
      backdrop-filter: blur(4px);
      padding: 12px;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.4);
    `;

    const title = document.createElement("div");
    title.textContent = "🔤 Testador de fontes (dev only)";
    title.style.cssText = "font:bold 12px system-ui,sans-serif; color:#fff; margin-bottom:2px;";
    panel.appendChild(title);

    panel.appendChild(buildSelect("--font-heading", "Título (--font-heading)"));
    panel.appendChild(buildSelect("--font-body", "Corpo (--font-body)"));

    document.body.appendChild(panel);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
