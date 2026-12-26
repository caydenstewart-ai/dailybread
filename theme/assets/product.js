// Product page and product cards: quantity, option and photo choice, and adding to Shopify's cart.
// Without JavaScript the product form still posts to /cart/add.
(() => {
  const maximum = 99;
  const lastAdd = new WeakMap();
  const panel = () => document.querySelector("#pd");
  const root = () => window.Shopify?.routes?.root ?? "/";

  function showPhoto(position) {
    const images = [...panel().querySelectorAll(".pim")];
    if (!images.some((image) => image.dataset.image === position)) return;
    for (const image of images) image.hidden = image.dataset.image !== position;
    for (const button of panel().querySelectorAll("[data-photo]"))
      button.setAttribute("aria-pressed", String(button.dataset.photo === position));
  }

  function feedback(button, message, destination) {
    const box = button.nextElementSibling;
    box.querySelector("p").textContent = message;
    for (const link of box.querySelectorAll("a"))
      link.hidden = link.dataset.feedback !== destination;
  }

  async function add(button, id, quantity, name) {
    const original = button.textContent;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = "Adding…";
    let message = "Something went wrong updating your cart. Try again.";
    let added = false;
    try {
      const response = await fetch(root() + "cart/add.js", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ items: [{ id: Number(id), quantity }] }),
      });
      const data = await response.json();
      if (response.ok) {
        added = true;
        message = name + " added to cart.";
      } else if (response.status === 422 && data.description) message = data.description;
    } catch {
      message = "We couldn’t reach the shop. Check your connection and try again.";
    }
    // Shopify may have added some of the request even after an error, so always re-read the count.
    try {
      const cart = await (await fetch(root() + "cart.js", { cache: "no-store" })).json();
      document.querySelector("#n").textContent = cart.item_count;
    } catch {
      // The count catches up on the next page load.
    }
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.textContent = original;
    feedback(button, added ? quantity + " × " + message : message, "cart");
  }

  // Treat a second press in the same gesture as one add.
  function repeated(button, event) {
    if (event.timeStamp - (lastAdd.get(button) ?? -Infinity) < 500) return true;
    lastAdd.set(button, event.timeStamp);
    return false;
  }

  document.addEventListener("click", (event) => {
    const card = event.target.closest("[data-add-variant]");
    if (card) {
      if (!repeated(card, event)) add(card, card.dataset.addVariant, 1, card.dataset.name);
      return;
    }
    const photo = event.target.closest("#pd [data-photo]");
    if (photo) return showPhoto(photo.dataset.photo);
    const step = event.target.closest("#pd [data-quantity]");
    if (!step) return;
    const input = panel().querySelector('input[name="quantity"]');
    const quantity = Number(input.value) + Number(step.dataset.quantity);
    const message = panel().querySelector(".quantity-feedback");
    if (quantity > maximum) {
      message.textContent = `You can order up to ${maximum} of each item.`;
      return;
    }
    if (quantity < 1) return;
    message.textContent = "";
    input.value = quantity;
    panel().querySelector(".qty output").value = quantity;
    const decrease = panel().querySelector('[data-quantity="-1"]');
    decrease.disabled = quantity === 1;
    if (step === decrease && decrease.disabled)
      panel().querySelector('[data-quantity="1"]').focus();
    lastAdd.delete(panel().querySelector("[data-add-selection]"));
  });

  document.addEventListener("change", (event) => {
    if (!event.target.matches("#pd .variant-label select")) return;
    const option = event.target.selectedOptions[0];
    const available = option.dataset.available === "true";
    panel().querySelector("[data-price]").textContent = option.dataset.price;
    panel().querySelector("[data-unavailable]").hidden = available;
    const button = panel().querySelector("[data-add-selection]");
    button.hidden = !available;
    feedback(button, "", "");
    lastAdd.delete(button);
    showPhoto(option.dataset.image);
    const url = new URL(location.href);
    url.searchParams.set("variant", option.value);
    history.replaceState(null, "", url);
  });

  document.addEventListener("submit", (event) => {
    const button = event.target.querySelector("#pd [data-add-selection]");
    if (!button) return;
    event.preventDefault();
    if (button.hidden || button.disabled || repeated(button, event)) return;
    const data = new FormData(event.target);
    add(button, data.get("id"), Number(data.get("quantity")), button.dataset.name);
  });
})();
