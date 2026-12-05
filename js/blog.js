/* ==========================================================================
   Blog page: renders BLOG_POSTS (blog-data.js) as a mixed image/video
   gallery. Clicking a post opens the shared media dialog (media.js).
   ========================================================================== */

function createBlogPost(post) {
  const item = mediaEl("li", "blog-item");
  const card = mediaEl("button", "blog-card");
  card.type = "button";
  card.setAttribute("aria-haspopup", "dialog");

  card.appendChild(createMediaThumb(post.media, post.alt || post.title, post.title));

  const body = mediaEl("div", "blog-card-body");
  if (post.date) body.appendChild(mediaEl("p", "blog-card-date", post.date));
  body.appendChild(mediaEl("h2", "blog-card-title", post.title));
  const firstParagraph = Array.isArray(post.description) ? post.description[0] : post.description;
  if (firstParagraph) body.appendChild(mediaEl("p", "blog-card-text", firstParagraph));
  card.appendChild(body);

  card.addEventListener("click", () =>
    openMediaDialog({
      media: post.media,
      alt: post.alt,
      title: post.title,
      meta: post.date,
      text: post.description,
    })
  );

  item.appendChild(card);
  return item;
}

document.addEventListener("DOMContentLoaded", () => {
  const gallery = document.getElementById("blog-gallery");
  if (!gallery || typeof BLOG_POSTS === "undefined") return;

  if (!BLOG_POSTS.length) {
    gallery.replaceWith(mediaEl("p", "blog-empty", "No posts yet. Check back soon!"));
    return;
  }
  BLOG_POSTS.forEach((post) => gallery.appendChild(createBlogPost(post)));
});
