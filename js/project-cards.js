/* ==========================================================================
   Projects page: renders cards from PROJECTS (projects.js) and opens a
   detail view in a <dialog> when a card is clicked.
   ========================================================================== */

/* Small helper to create an element with a class and optional text */
function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/* Image that turns into a neutral placeholder if the file is missing */
function createProjectImage(project, className) {
  const img = createEl("img", className);
  img.src = project.image;
  img.alt = project.imageAlt || project.title;
  img.loading = "lazy";
  img.addEventListener("error", () => {
    const placeholder = createEl("div", `${className} image-missing`, project.title);
    placeholder.setAttribute("role", "img");
    placeholder.setAttribute("aria-label", img.alt);
    img.replaceWith(placeholder);
  });
  return img;
}

function createTagList(tags) {
  const list = createEl("ul", "tag-list");
  tags.forEach((tag) => list.appendChild(createEl("li", null, tag)));
  return list;
}

/* ---- Cards ---- */
function createProjectCard(project) {
  const item = createEl("li");
  const card = createEl("button", "project-card");
  card.type = "button";
  card.setAttribute("aria-haspopup", "dialog");

  card.appendChild(createProjectImage(project, "project-card-image"));

  const body = createEl("div", "project-card-body");
  body.appendChild(createEl("h2", "project-card-title", project.title));
  body.appendChild(createEl("p", "project-card-summary", project.summary));
  if (project.tags && project.tags.length) body.appendChild(createTagList(project.tags));
  body.appendChild(createEl("span", "project-card-more", "View details →"));
  card.appendChild(body);

  card.addEventListener("click", () => openProjectDialog(project));
  item.appendChild(card);
  return item;
}

function renderProjects() {
  const grid = document.getElementById("project-grid");
  if (!grid || typeof PROJECTS === "undefined") return;
  PROJECTS.forEach((project) => grid.appendChild(createProjectCard(project)));
}

/* ---- Detail view (modal) ---- */
function openProjectDialog(project) {
  const dialog = document.getElementById("project-dialog");
  const content = dialog.querySelector(".dialog-content");
  content.replaceChildren();

  content.appendChild(createProjectImage(project, "dialog-image"));
  content.appendChild(createEl("h2", "dialog-title", project.title));
  if (project.tags && project.tags.length) content.appendChild(createTagList(project.tags));

  const paragraphs = Array.isArray(project.details) ? project.details : [project.details || project.summary];
  paragraphs.forEach((text) => content.appendChild(createEl("p", null, text)));

  if (project.link) {
    const link = createEl("a", "btn btn-primary", project.link.label);
    link.href = project.link.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    content.appendChild(link);
  }

  dialog.showModal();
}

function setupProjectDialog() {
  const dialog = document.getElementById("project-dialog");
  if (!dialog) return;

  dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());

  // Clicking the dark backdrop (outside the box) closes the dialog
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  renderProjects();
  setupProjectDialog();
});
