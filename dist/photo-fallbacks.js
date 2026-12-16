export function missingPhoto(compact = false) {
  return compact
    ? '<span class="photo-fallback photo-fallback-small" aria-hidden="true"></span>'
    : '<span class="photo-fallback" aria-hidden="true">Photo unavailable</span>';
}

function replacePhoto(image) {
  if (!image.matches("main img, #suggestions img")) return;
  const placeholder = document.createElement("span");
  const compact = image.closest(".cart-photo, #suggestions");
  placeholder.className = [image.className, "photo-fallback", compact && "photo-fallback-small"]
    .filter(Boolean)
    .join(" ");
  if (image.matches("[data-photo]")) {
    image.hidden = true;
    if (document.activeElement === image) {
      image.closest("#pd").querySelector("h2").focus();
    }
    return;
  }
  if (compact || image.closest(".card")) placeholder.setAttribute("aria-hidden", "true");
  if (!compact) placeholder.textContent = "Photo unavailable";
  const picture = image.closest("picture");
  if (picture) {
    const frame = document.createElement("div");
    frame.className = picture.className;
    frame.append(placeholder);
    picture.replaceWith(frame);
  } else {
    image.replaceWith(placeholder);
  }
}

export function initPhotoFallbacks() {
  document.addEventListener(
    "error",
    (event) => {
      if (event.target.tagName === "IMG") replacePhoto(event.target);
    },
    true,
  );
  for (const image of document.images) {
    if (image.complete && image.currentSrc && !image.naturalWidth) replacePhoto(image);
  }
}
