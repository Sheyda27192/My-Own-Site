/* ==========================================================================
   Projects page: renders cards from PROJECTS (projects.js).
   Clicking a card opens the shared media dialog (media.js).
   ========================================================================== */

function createTagList(tags) {
  const list = mediaEl("ul", "tag-list");
  tags.forEach((tag) => list.appendChild(mediaEl("li", null, tag)));
  return list;
}

function createProjectCard(project) {
  const item = mediaEl("li");
  const card = mediaEl("button", "project-card");
  card.type = "button";
  card.setAttribute("aria-haspopup", "dialog");

  card.appendChild(createMediaThumb(project.media, project.alt || project.title, project.title));

  const body = mediaEl("div", "project-card-body");
  body.appendChild(mediaEl("h2", "project-card-title", project.title));
  body.appendChild(mediaEl("p", "project-card-summary", project.summary));
  if (project.tags && project.tags.length) body.appendChild(createTagList(project.tags));
  body.appendChild(mediaEl("span", "project-card-more", "View details →"));
  card.appendChild(body);

  card.addEventListener("click", () =>
    openMediaDialog({
      media: project.media,
      alt: project.alt,
      title: project.title,
      tags: project.tags,
      text: project.details || project.summary,
      link: project.link,
    })
  );

  item.appendChild(card);
  return item;
}

document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("project-grid");
  if (!grid || typeof PROJECTS === "undefined") return;
  PROJECTS.forEach((project) => grid.appendChild(createProjectCard(project)));
});
