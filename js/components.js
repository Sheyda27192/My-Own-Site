/* ==========================================================================
   Shared components: navbar and footer
   Injected into every page so they are defined in one place only.
   Each page marks itself with <body data-page="home|about|projects">.
   ========================================================================== */

/* ---- Site settings: edit these in one place ---- */
const SITE = {
  name: "Sheyda Huseynova",
  githubRepo: "https://github.com/Sheyda27192/My-Own-Site",
  linkedin: "https://www.linkedin.com/in/sheyda-huseynova-539625389",
  publicSite: "https://sheyda27192.github.io/My-Own-Site/",
};

const NAV_LINKS = [
  { id: "home", label: "Home", href: "index.html" },
  { id: "about", label: "About", href: "about.html" },
  { id: "projects", label: "Projects", href: "projects.html" },
  { id: "game", label: "Resume Game", href: "game.html" },
];

/* ---- Inline SVG icons (no external icon library needed) ---- */
const ICONS = {
  github: `<svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8zm1-13h-2v5H7v2h4v5h2v-5h4v-2h-4V7z"/></svg>`,
};

/* ---- Navbar ---- */
function renderHeader() {
  const header = document.getElementById("site-header");
  if (!header) return;

  const currentPage = document.body.dataset.page;

  const linksHtml = NAV_LINKS.map((link) => {
    const isActive = link.id === currentPage;
    return `<li><a href="${link.href}" class="nav-link${isActive ? " active" : ""}"${
      isActive ? ' aria-current="page"' : ""
    }>${link.label}</a></li>`;
  }).join("");

  header.innerHTML = `
    <nav class="navbar" aria-label="Main navigation">
      <a href="index.html" class="nav-brand">
        <span class="nav-logo" aria-hidden="true">∑</span>
        <span class="nav-brand-name">${SITE.name}</span>
      </a>
      <button class="nav-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="nav-menu">
        <span class="nav-toggle-bar"></span>
        <span class="nav-toggle-bar"></span>
        <span class="nav-toggle-bar"></span>
      </button>
      <ul class="nav-menu" id="nav-menu">${linksHtml}</ul>
    </nav>
  `;

  setupMobileMenu(header);
}

/* ---- Hamburger menu behavior (mobile) ---- */
function setupMobileMenu(header) {
  const toggle = header.querySelector(".nav-toggle");
  const menu = header.querySelector(".nav-menu");

  function setOpen(open) {
    menu.classList.toggle("open", open);
    toggle.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  toggle.addEventListener("click", () => {
    setOpen(!menu.classList.contains("open"));
  });

  // Close the menu after choosing a link or pressing Escape
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
}

/* ---- Footer ---- */
function renderFooter() {
  const footer = document.getElementById("site-footer");
  if (!footer) return;

  const year = new Date().getFullYear();

  footer.innerHTML = `
    <div class="footer-quote">
      <p>&ldquo;We must know. We will know.&rdquo; <span>&mdash; David Hilbert</span></p>
    </div>
    <div class="footer-inner">
      <p class="footer-copy">&copy; ${year} ${SITE.name}. All rights reserved.</p>
      <div class="footer-social">
        <a href="${SITE.githubRepo}" target="_blank" rel="noopener noreferrer" aria-label="GitHub repository of this website">${ICONS.github}</a>
        <a href="${SITE.linkedin}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile">${ICONS.linkedin}</a>
        <a href="${SITE.publicSite}" target="_blank" rel="noopener noreferrer" aria-label="My website">${ICONS.globe}</a>
      </div>
    </div>
  `;
}

renderHeader();
renderFooter();
