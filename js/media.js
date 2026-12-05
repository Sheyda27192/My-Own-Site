/* ==========================================================================
   Shared media helpers: used by the Projects page and the Blog page.

   A "media" value is just a string, and its type is detected automatically:
     - YouTube link  -> "https://www.youtube.com/watch?v=XXXXXXXXXXX"
                        (youtu.be/..., /shorts/... and /embed/... links work too)
     - Video file    -> "assets/videos/my-video.mp4"  (.mp4, .webm, .ogg, .mov)
     - Image         -> "assets/images/photo.jpg"     (anything else)

   createMediaThumb(src, alt)  small preview for a card (never plays by itself)
   openMediaDialog(item)       the pop-up window with the full media and text
   ========================================================================== */

function mediaType(src) {
  if (!src) return "none";
  if (youtubeId(src)) return "youtube";
  if (/\.(mp4|webm|ogg|ogv|mov)([?#].*)?$/i.test(src)) return "video";
  return "image";
}

function youtubeId(url) {
  const match = String(url).match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
  );
  return match ? match[1] : null;
}

function mediaEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/* Coloured box with a label, shown when a file is missing or there is no media */
function mediaPlaceholder(className, label) {
  const box = mediaEl("div", `${className} media-missing`, label);
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", label);
  return box;
}

/* Image that swaps itself for a placeholder if the file can't be loaded */
function safeImage(src, alt, className, label) {
  const img = mediaEl("img", className);
  img.src = src;
  img.alt = alt;
  img.loading = "lazy";
  img.addEventListener("error", () => img.replaceWith(mediaPlaceholder(className, label)));
  return img;
}

/* ---- Card preview ---- */
function createMediaThumb(src, alt, label) {
  const type = mediaType(src);
  const wrap = mediaEl("div", `media-thumb media-thumb--${type}`);

  if (type === "image") {
    wrap.appendChild(safeImage(src, alt, "media-thumb-img", label));
  } else if (type === "youtube") {
    // mqdefault is 16:9 without the black bars that hqdefault has
    const thumb = `https://img.youtube.com/vi/${youtubeId(src)}/mqdefault.jpg`;
    wrap.appendChild(safeImage(thumb, alt, "media-thumb-img", label));
  } else if (type === "video") {
    // Shows the first frame; muted and without controls so the card stays a button
    const video = mediaEl("video", "media-thumb-img");
    video.src = `${src}#t=0.1`;
    video.muted = true;
    video.preload = "metadata";
    video.setAttribute("playsinline", "");
    video.setAttribute("aria-hidden", "true");
    video.addEventListener("error", () => video.replaceWith(mediaPlaceholder("media-thumb-img", label)));
    wrap.appendChild(video);
  } else {
    wrap.appendChild(mediaPlaceholder("media-thumb-img", label));
  }

  if (type === "youtube" || type === "video") {
    const play = mediaEl("span", "media-play");
    play.setAttribute("aria-hidden", "true");
    wrap.appendChild(play);
    const badge = mediaEl("span", "media-badge", type === "youtube" ? "YouTube" : "Video");
    wrap.appendChild(badge);
  }
  return wrap;
}

/* ---- Full media inside the dialog ---- */
function createMediaFull(src, alt, label) {
  const type = mediaType(src);
  const stage = mediaEl("div", `media-stage media-stage--${type}`);

  if (type === "image") {
    stage.appendChild(safeImage(src, alt, "media-full", label));
  } else if (type === "youtube") {
    const id = youtubeId(src);
    if (location.protocol === "file:") {
      // YouTube refuses to play in pages opened straight from a file (error 153),
      // so show the thumbnail with a link instead of a broken player.
      stage.appendChild(youtubeFallback(id, alt || label));
    } else {
      const frame = mediaEl("iframe", "media-full");
      const origin = encodeURIComponent(location.origin);
      frame.src = `https://www.youtube.com/embed/${id}?rel=0&playsinline=1&origin=${origin}`;
      frame.title = alt || label;
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      stage.appendChild(frame);
    }
  } else if (type === "video") {
    const video = mediaEl("video", "media-full");
    video.src = src;
    video.controls = true;
    video.preload = "metadata";
    video.setAttribute("playsinline", "");
    video.setAttribute("aria-label", alt || label);
    video.addEventListener("error", () => video.replaceWith(mediaPlaceholder("media-full", label)));
    stage.appendChild(video);
  } else {
    stage.appendChild(mediaPlaceholder("media-full", label));
  }
  return stage;
}

function youtubeWatchUrl(id) {
  return `https://www.youtube.com/watch?v=${id}`;
}

/* Thumbnail that links to YouTube, used where the embedded player can't run */
function youtubeFallback(id, label) {
  const link = mediaEl("a", "media-full media-yt-link");
  link.href = youtubeWatchUrl(id);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `Watch "${label}" on YouTube`);
  link.style.backgroundImage = `url("https://img.youtube.com/vi/${id}/hqdefault.jpg")`;
  const play = mediaEl("span", "media-play");
  play.setAttribute("aria-hidden", "true");
  link.append(play, mediaEl("span", "media-yt-text", "Watch on YouTube"));
  return link;
}

/* ---- Dialog (created once, shared by every page that needs it) ---- */
function getMediaDialog() {
  let dialog = document.getElementById("media-dialog");
  if (dialog) return dialog;

  dialog = mediaEl("dialog", "media-dialog");
  dialog.id = "media-dialog";
  dialog.setAttribute("aria-labelledby", "media-dialog-title");
  dialog.innerHTML = `
    <button class="dialog-close" type="button" aria-label="Close">&times;</button>
    <div class="dialog-scroll"></div>
  `;
  document.body.appendChild(dialog);

  const close = () => dialog.close();
  dialog.querySelector(".dialog-close").addEventListener("click", close);
  // A click on the dark backdrop (outside the box) closes it
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) close();
  });
  // Stop videos and give the page its scroll back when the dialog closes
  dialog.addEventListener("close", () => {
    dialog.querySelector(".dialog-scroll").replaceChildren();
    document.documentElement.classList.remove("dialog-open");
  });
  return dialog;
}

/*
  item = {
    media, alt, title,
    meta       optional small line above the title (e.g. a date)
    tags       optional list of strings
    text       string or array of paragraphs
    link       optional { label, url }
  }
*/
function openMediaDialog(item) {
  const dialog = getMediaDialog();
  const scroll = dialog.querySelector(".dialog-scroll");
  scroll.replaceChildren();

  scroll.appendChild(createMediaFull(item.media, item.alt || item.title, item.title));

  const body = mediaEl("div", "dialog-body");
  if (item.meta) body.appendChild(mediaEl("p", "dialog-meta", item.meta));
  const title = mediaEl("h2", "dialog-title", item.title);
  title.id = "media-dialog-title";
  body.appendChild(title);

  if (item.tags && item.tags.length) {
    const list = mediaEl("ul", "tag-list");
    item.tags.forEach((tag) => list.appendChild(mediaEl("li", null, tag)));
    body.appendChild(list);
  }

  const paragraphs = Array.isArray(item.text) ? item.text : [item.text];
  paragraphs.filter(Boolean).forEach((p) => body.appendChild(mediaEl("p", "dialog-text", p)));

  const links = [];
  if (item.link) links.push(["btn btn-primary", item.link.label, item.link.url]);
  // Always offer YouTube itself too, in case the embedded player is blocked
  if (mediaType(item.media) === "youtube") {
    links.push(["btn btn-secondary", "Watch on YouTube", youtubeWatchUrl(youtubeId(item.media))]);
  }
  if (links.length) {
    const actions = mediaEl("div", "dialog-actions");
    links.forEach(([cls, text, url]) => {
      const a = mediaEl("a", cls, text);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      actions.appendChild(a);
    });
    body.appendChild(actions);
  }
  scroll.appendChild(body);

  document.documentElement.classList.add("dialog-open");
  dialog.showModal();
  scroll.scrollTop = 0;
}
