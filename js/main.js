/* ==========================================================================
   Main: page-level behavior
   ========================================================================== */

/* If the profile photo is missing, show the initials instead of a broken image */
function setupPhotoFallback() {
  const img = document.querySelector(".hero-photo img");
  if (!img) return;

  function showFallback() {
    const initials = SITE.name
      .replace(/[^\p{L}\s]/gu, "")
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0].toUpperCase())
      .slice(0, 2)
      .join("");

    const fallback = document.createElement("div");
    fallback.className = "photo-fallback";
    fallback.setAttribute("role", "img");
    fallback.setAttribute("aria-label", img.alt);
    fallback.textContent = initials || "?";
    img.replaceWith(fallback);
  }

  // The image may have already failed before this script ran
  if (img.complete && img.naturalWidth === 0) {
    showFallback();
  } else {
    img.addEventListener("error", showFallback);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupPhotoFallback();
});
