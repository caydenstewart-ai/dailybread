import { productsById } from "../data/catalogue.js";
import { seasonEnded } from "../dates/season.js";
export function initCatering() {
  const dishQuery = document.querySelector("#dish-query");
  const categories = [...document.querySelectorAll(".cat-group")];
  let previousOpen;
  dishQuery.addEventListener("input", () => {
    const query = dishQuery.value.trim().toLowerCase();
    if (query && !previousOpen) previousOpen = categories.map((group) => group.open);
    let total = 0;
    categories.forEach((group, index) => {
      let matches = 0;
      for (const dish of group.querySelectorAll("li")) {
        dish.hidden = !dish.textContent.toLowerCase().includes(query);
        if (!dish.hidden) matches++;
      }
      group.hidden = matches === 0;
      group.open = query ? matches > 0 : (previousOpen?.[index] ?? group.open);
      total += matches;
    });
    if (!query) previousOpen = undefined;
    document.querySelector("#dish-count").textContent = query
      ? total
        ? total + (total === 1 ? " item found" : " items found")
        : "No matches. Try a shorter search."
      : "";
  });
  document.querySelectorAll("[data-browse-catering]").forEach((button) => {
    button.addEventListener("click", () => {
      dishQuery.focus({ preventScroll: true });
      dishQuery.scrollIntoView({ block: "center" });
    });
  });
}

export function initSeasonalCarousel() {
  const track = document.querySelector("#seasonal-track");
  if (!track) return;

  const slides = [...track.children];
  const carousel = track.closest(".seasonal-carousel");
  // Do not advertise bakes that have finished for the season. Bakery favourites shares the section.
  const featured = slides.map((slide) => productsById[slide.querySelector("a").hash.slice(3)]);
  if (featured.some((product) => !product || seasonEnded(product))) {
    document.querySelector("#seasonal-heading").closest(".counter-head").remove();
    carousel.remove();
    return;
  }
  const status = carousel.querySelector("#seasonal-status");
  const controls = document.querySelector(".seasonal-controls");
  const playback = controls.querySelector("[data-seasonal-playback]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = false;
  let inView = false;
  let pointerOverCarousel = false;
  let active = 0;
  let announceTimer;
  let timer;
  let drag = null;
  let suppressClick = false;

  function currentSlide() {
    return Math.round(track.scrollLeft / track.clientWidth);
  }

  function showSlide(index) {
    track.scrollTo({
      left: slides[index].offsetLeft,
      behavior: motion.matches ? "instant" : "smooth",
    });
  }

  function moveSlide(step) {
    if (track.clientWidth) showSlide((currentSlide() + step + slides.length) % slides.length);
  }

  function updatePlayback() {
    clearInterval(timer);
    playback.disabled = motion.matches;
    playback.title = motion.matches ? "Automatic rotation is off with reduced motion" : "";
    playback.setAttribute("aria-pressed", String(paused || motion.matches));
    if (!paused && !motion.matches && inView && !document.hidden && !pointerOverCarousel) {
      timer = setInterval(() => moveSlide(1), 5000);
    }
  }

  function stopPlayback() {
    paused = true;
    updatePlayback();
  }

  playback.addEventListener("click", () => {
    paused = !paused;
    updatePlayback();
  });
  controls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-slide]");
    if (!button) return;
    stopPlayback();
    moveSlide(Number(button.dataset.slide));
  });
  track.addEventListener("keydown", (event) => {
    if (event.target !== track || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    stopPlayback();
    moveSlide(event.key === "ArrowLeft" ? -1 : 1);
  });

  // Touch and trackpad scrolling use the browser's native scroll snapping.
  track.addEventListener(
    "wheel",
    (event) => {
      if (event.deltaX || (event.shiftKey && event.deltaY)) stopPlayback();
    },
    { passive: true },
  );
  track.addEventListener("pointerdown", (event) => {
    suppressClick = false;
    if (event.pointerType === "touch") {
      stopPlayback();
      return;
    }
    if (event.pointerType !== "mouse" || event.button !== 0 || !track.clientWidth) return;
    drag = { id: event.pointerId, x: event.clientX, left: track.scrollLeft, index: currentSlide() };
  });
  track.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    if (!track.classList.contains("is-dragging")) {
      if (Math.abs(delta) < 6) return;
      stopPlayback();
      track.classList.add("is-dragging");
      track.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    track.scrollLeft = drag.left - delta;
  });
  track.addEventListener(
    "click",
    (event) => {
      if (!suppressClick || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    },
    true,
  );
  track.addEventListener("dragstart", (event) => event.preventDefault());

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (track.classList.contains("is-dragging")) {
      const delta = event.clientX - drag.x;
      const step = event.type === "pointerup" && Math.abs(delta) >= 40 ? -Math.sign(delta) : 0;
      suppressClick = event.type === "pointerup";
      track.classList.remove("is-dragging");
      showSlide(Math.max(0, Math.min(slides.length - 1, drag.index + step)));
    }
    drag = null;
  }
  track.addEventListener("pointerup", finishDrag);
  track.addEventListener("pointercancel", finishDrag);
  track.addEventListener("lostpointercapture", finishDrag);

  carousel.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    pointerOverCarousel = true;
    updatePlayback();
  });
  track.addEventListener("pointerleave", (event) => {
    if (!track.hasPointerCapture(event.pointerId)) finishDrag(event);
  });
  carousel.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return;
    pointerOverCarousel = false;
    updatePlayback();
  });
  carousel.addEventListener("focusin", (event) => {
    if (event.target !== playback || playback.matches(":focus-visible")) stopPlayback();
  });
  track.addEventListener(
    "scroll",
    () => {
      if (!track.clientWidth) return;
      const index = currentSlide();
      if (index === active || !slides[index]) return;
      if (slides[active].contains(document.activeElement)) track.focus({ preventScroll: true });
      slides[active].inert = true;
      slides[active].setAttribute("aria-hidden", "true");
      slides[index].inert = false;
      slides[index].removeAttribute("aria-hidden");
      active = index;
      if (paused || motion.matches) {
        clearTimeout(announceTimer);
        announceTimer = setTimeout(() => {
          status.textContent = `Slide ${active + 1} of ${slides.length}. ${slides[active].querySelector("h3").textContent}`;
        }, 100);
      }
    },
    { passive: true },
  );
  motion.addEventListener("change", updatePlayback);
  document.addEventListener("visibilitychange", updatePlayback);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.15;
        updatePlayback();
      },
      { threshold: 0.15 },
    ).observe(track);
  } else {
    inView = true;
  }
  updatePlayback();
}
