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
  const seasonalTrack = document.querySelector("#seasonal-track");
  if (seasonalTrack) {
    const slides = [...seasonalTrack.children];
    const controls = document.querySelector(".seasonal-controls");
    const playback = controls.querySelector("[data-seasonal-playback]");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let playing = !motion.matches;
    let inView = false;
    let pointerOverTrack = false;
    let timer;

    function moveSlide(step) {
      const width = seasonalTrack.clientWidth;
      if (!width) return;
      const current = Math.round(seasonalTrack.scrollLeft / width);
      const next = (current + step + slides.length) % slides.length;
      seasonalTrack.scrollTo({
        left: slides[next].offsetLeft,
        behavior: motion.matches ? "instant" : "smooth",
      });
    }

    function updatePlayback() {
      playback.textContent = playing ? "Pause slideshow" : "Play slideshow";
      clearInterval(timer);
      if (
        playing &&
        inView &&
        !document.hidden &&
        !pointerOverTrack &&
        !seasonalTrack.matches(":focus-within")
      ) {
        timer = setInterval(() => moveSlide(1), 5000);
      }
    }

    controls.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button === playback) {
        playing = !playing;
      } else if (button.hasAttribute("data-slide")) {
        moveSlide(Number(button.dataset.slide));
      }
      updatePlayback();
    });
    seasonalTrack.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      pointerOverTrack = true;
      updatePlayback();
    });
    seasonalTrack.addEventListener("pointerleave", () => {
      pointerOverTrack = false;
      updatePlayback();
    });
    seasonalTrack.addEventListener("focusin", updatePlayback);
    seasonalTrack.addEventListener("focusout", () => queueMicrotask(updatePlayback));
    document.addEventListener("visibilitychange", updatePlayback);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          updatePlayback();
        },
        { threshold: 0.15 },
      ).observe(seasonalTrack);
    } else {
      inView = true;
    }
    updatePlayback();
  }
}
