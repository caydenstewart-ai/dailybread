import { bakeryCalendar } from "./bakery-calendar.js";
import { schedule } from "./bakery-schedule.js";
import { directionsUrl } from "./ui.js";
import { cartLines, cartPickupDates } from "./shop/cart-model.js";
import { updateEstimate } from "./shop/cart-view.js";
import { deliveryDates } from "./shop/delivery.js";
import { closePickupReview } from "./shop/review.js";

export function initPickup() {
  const bakery = document.querySelector("#bakery");
  const pickupDay = document.querySelector("#pickup-day");
  const pickupStorageKey = "dailybread-demo-pickup";
  for (const name of Object.keys(schedule.locations))
    bakery.add(new Option(name === "Federal St" ? "Federal St · Mon–Fri" : name, name));

  const shortDate = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "long",
  });
  function dateText(key) {
    return shortDate.format(new Date(key + "T00:00:00Z"));
  }
  function availablePickupDates(name, now, allowed = cartPickupDates()) {
    const available = bakeryCalendar.pickupDates(name, now);
    return allowed ? available.filter((date) => allowed.includes(date)) : available;
  }
  function populateDates(field, name, selected, now) {
    const dates = name ? availablePickupDates(name, now) : [];
    const prompt = name
      ? dates.length
        ? "Choose a date"
        : "No pickup dates available"
      : "Choose a bakery first";
    field.replaceChildren(
      new Option(prompt, ""),
      ...dates.map((key) => new Option(dateText(key), key)),
    );
    field.disabled = !dates.length;
    if (dates.includes(selected)) field.value = selected;
  }

  // Delivery and nationwide dispatch do not depend on any bakery's walk-in schedule.
  function fillDeliveryDates(select, now = bakeryCalendar.aucklandNow()) {
    for (const date of deliveryDates(now)) select.add(new Option(dateText(date), date));
  }
  const fulfilmentDates = {};
  for (const method of ["local", "shipping"]) {
    const label = document.createElement("label");
    label.textContent = method === "local" ? "Local delivery date" : "Nationwide dispatch date";
    const select = document.createElement("select");
    fillDeliveryDates(select);
    label.append(select);
    document.querySelector('[data-method="' + method + '"]').append(label);
    fulfilmentDates[method] = select;
  }
  const pickupPanel = document.querySelector('[data-method="pickup"]');
  const editor = pickupPanel.querySelector(".pickup-fields");
  const note = pickupPanel.querySelector("small");
  const details = document.createElement("details");
  details.className = "collect";
  details.innerHTML =
    '<summary><span>Store pickup</span><small id="product-pickup-date" aria-live="polite"></small></summary>';
  const productPickupDate = details.querySelector("#product-pickup-date");
  const productEditor = editor.cloneNode(true);
  const [productBakery, productDay] = productEditor.querySelectorAll("select");
  productBakery.id = "product-bakery";
  productDay.id = "product-pickup-day";
  details.append(productEditor, note.cloneNode(true));
  let productRoute = "";
  let productPickupChanged = false;

  const savedPickup = document.createElement("p");
  const message = document.createElement("p");
  message.className = "pickup-message";
  message.setAttribute("role", "status");
  message.hidden = true;
  pickupDay.setAttribute("aria-describedby", "pickup-message");
  message.id = "pickup-message";

  const editPickup = document.createElement("button");
  editPickup.type = "button";
  editPickup.className = "edit-pickup";
  editPickup.textContent = "Edit pickup";
  pickupPanel.prepend(savedPickup, editPickup);

  const savePickup = document.createElement("button");
  const cancelPickup = document.createElement("button");
  savePickup.type = cancelPickup.type = "button";
  savePickup.textContent = "Save pickup";
  cancelPickup.textContent = "Cancel";
  const controls = document.createElement("div");
  controls.className = "pickup-controls";
  const editScope = document.createElement("small");
  editScope.textContent = "Saving changes pickup for all items in your cart.";
  controls.append(savePickup, cancelPickup, editScope);

  let draft = null;
  let invalidated = "";
  function storePickup(selection = { bakery: bakery.value, date: pickupDay.value }) {
    try {
      if (selection.bakery) localStorage.setItem(pickupStorageKey, JSON.stringify(selection));
      else localStorage.removeItem(pickupStorageKey);
    } catch {
      // Keep the selection in this tab when browser storage is unavailable.
    }
  }

  function restorePickup() {
    try {
      const saved = JSON.parse(localStorage.getItem(pickupStorageKey));
      if (saved && Object.hasOwn(schedule.locations, saved.bakery)) return saved;
    } catch {
      // Ignore entries from unavailable or corrupted browser storage.
    }
    return { bakery: "", date: "" };
  }

  function pickupDescription(name, date) {
    const { address } = schedule.locations[name];
    const { opens } = bakeryCalendar.bookingStatus(name, date);
    return (
      "Pickup at " +
      name +
      " · " +
      dateText(date) +
      " · Collect from " +
      bakeryCalendar.formatTime(opens) +
      "\n" +
      address
    );
  }

  function getBakeryName() {
    if (draft) return draft.date ? draft.bakery : "";
    return pickupDay.value ? bakery.value : "";
  }

  function showPickupSummary() {
    const complete = Boolean(bakery.value && pickupDay.value);
    savedPickup.replaceChildren();
    if (complete) {
      const { address } = schedule.locations[bakery.value];
      const [summary, street] = pickupDescription(bakery.value, pickupDay.value).split("\n");
      const directions = document.createElement("a");
      directions.href = directionsUrl(address);
      directions.textContent = "Directions";
      directions.target = "_blank";
      directions.rel = "noopener";
      savedPickup.append(summary, document.createElement("br"), street + " · ", directions);
    }
    savedPickup.hidden = Boolean(draft) || !complete;
    controls.hidden = !draft;
    editPickup.hidden = !complete || Boolean(draft);
    editor.hidden = complete && !draft;
    message.textContent = invalidated;
    message.hidden = !invalidated;
  }

  const pickupHints = [...document.querySelectorAll(".earliest")].map((container) => {
    const date = document.createElement("span");
    date.setAttribute("aria-live", "polite");
    const label = document.createElement("label");
    label.textContent = "Check your bakery ";
    const select = bakery.cloneNode(true);
    select.removeAttribute("id");
    label.append(select);
    container.replaceChildren(date, label);
    select.addEventListener("change", () => changeBakery(select.value));
    return { date, select };
  });

  function updateProductPickup(now = bakeryCalendar.aucklandNow()) {
    if (!productRoute) return;
    const name = productBakery.value;
    const selected = productDay.value;
    populateDates(productDay, name, selected, now);
    const earliest = availablePickupDates(name, now)[0];
    productPickupDate.textContent = productDay.value
      ? (productPickupChanged ? "Selected pickup" : "Saved pickup") +
        " · " +
        name +
        " · " +
        dateText(productDay.value)
      : earliest
        ? (name ? name + " · Earliest: " : "Earliest pickup: ") + dateText(earliest)
        : "No pickup dates available";
  }

  function updatePickupHints(now = bakeryCalendar.aucklandNow()) {
    const earliest = availablePickupDates(bakery.value, now)[0];
    updateProductPickup(now);
    for (const { date, select } of pickupHints) {
      select.value = bakery.value;
      date.textContent = earliest
        ? "Earliest pickup: " + dateText(earliest)
        : "No pickup dates available";
    }
  }

  function syncPickup(now) {
    showPickupSummary();
    updatePickupHints(now);
    updateEstimate();
  }

  function checkPickup(name, date, now) {
    if (!date) return "";
    const allowed = cartPickupDates();
    const reason =
      bakeryCalendar.pickupIssue(name, date, now) ||
      (allowed && !allowed.includes(date)
        ? "That date is outside Panettone classico’s preorder window."
        : "");
    if (reason) {
      invalidated = reason + " Choose another pickup date.";
      if (closePickupReview() && location.hash === "#cart" && !pickupDay.disabled) {
        pickupDay.focus();
      }
    }
    return reason;
  }

  function refreshDates(requestedDate = pickupDay.value) {
    const now = bakeryCalendar.aucklandNow();
    const stale = checkPickup(bakery.value, requestedDate, now);
    if (draft?.date && checkPickup(draft.bakery, draft.date, now)) {
      draft.date = "";
      storePickup(draft);
    }
    populateDates(pickupDay, bakery.value, stale ? "" : requestedDate, now);
    if (stale && !draft) storePickup();
    for (const select of Object.values(fulfilmentDates)) {
      const value = select.value;
      select.replaceChildren();
      fillDeliveryDates(select, now);
      if ([...select.options].some((option) => option.value === value)) select.value = value;
    }
    syncPickup(now);
    return now;
  }

  function cancelChanges() {
    if (!draft) return;
    const { bakery: name, date } = draft;
    draft = null;
    bakery.value = name;
    refreshDates(date);
  }

  function changeBakery(name) {
    bakery.value = name;
    invalidated = "";
    refreshDates("");
    if (!draft) storePickup();
  }

  editPickup.onclick = () => {
    draft = { bakery: bakery.value, date: pickupDay.value };
    showPickupSummary();
    bakery.focus();
  };
  cancelPickup.onclick = () => {
    cancelChanges();
    (editPickup.hidden ? bakery : editPickup).focus();
  };
  savePickup.onclick = () => {
    refreshDates();
    if (!bakery.value || !pickupDay.value) {
      const field = bakery.value && !pickupDay.disabled ? pickupDay : bakery;
      field.required = true;
      field.focus();
      field.reportValidity();
      return;
    }
    draft = null;
    invalidated = "";
    storePickup();
    syncPickup();
    editPickup.focus();
  };

  document.querySelector(".methods").addEventListener("change", cancelChanges);
  bakery.addEventListener("change", () => changeBakery(bakery.value));
  pickupDay.addEventListener("change", () => {
    invalidated = "";
    refreshDates();
    if (!draft) storePickup();
  });

  productBakery.addEventListener("change", () => {
    productPickupChanged = true;
    productDay.value = "";
    updateProductPickup();
  });
  productDay.addEventListener("change", () => {
    productPickupChanged = true;
    updateProductPickup();
  });

  function mountPickup() {
    const slot = document.querySelector("#product-pickup");
    if (!/^#p-\d+$/.test(location.hash) || !slot) {
      productRoute = "";
      return;
    }
    if (productRoute !== location.hash) {
      productRoute = location.hash;
      productPickupChanged = false;
      details.open = false;
      productBakery.value = bakery.value;
      populateDates(productDay, productBakery.value, pickupDay.value, bakeryCalendar.aucklandNow());
    }
    slot.append(details);
    updateProductPickup();
  }

  function preparePickupForAdd(product, fromProductPage) {
    const now = refreshDates();
    const entries = cartLines();
    const savedDate = pickupDay.value;
    if (product.pickupDates) {
      const allowed = cartPickupDates([...entries, { product }]);
      if (!availablePickupDates("", now, allowed).length) {
        return "This preorder has no pickup dates in common with your cart. Remove an incompatible preorder before adding it.";
      }
      if (savedDate && !allowed.includes(savedDate)) {
        return "This preorder is unavailable on your saved pickup date. Choose a date in the preorder’s collection window using Edit pickup in your cart, then add it again.";
      }
    }

    if (!fromProductPage || !productRoute || !productPickupChanged || !productDay.value) return "";
    const selected = { bakery: productBakery.value, date: productDay.value };
    if (savedDate && (selected.bakery !== bakery.value || selected.date !== savedDate)) {
      return "This selection differs from your saved pickup. Use Edit pickup in your cart to change it for all items, then add the loaf again.";
    }
    if (!savedDate) {
      bakery.value = selected.bakery;
      invalidated = "";
      refreshDates(selected.date);
      storePickup();
    }
    document.querySelector('[name="method"][value="pickup"]').click();
    return "";
  }

  function onRouteChange() {
    cancelChanges();
    mountPickup();
    refreshDates();
  }
  pickupPanel.append(message, controls, note);
  const restored = restorePickup();
  bakery.value = restored.bakery;
  mountPickup();
  let clock = refreshDates(restored.date);
  let appliedCartLimit = cartPickupDates()?.join(",") ?? null;
  function refreshCartPickup() {
    const nextLimit = cartPickupDates()?.join(",") ?? null;
    if (nextLimit === appliedCartLimit) return;
    appliedCartLimit = nextLimit;
    invalidated = "";
    refreshDates();
  }
  function updateClock() {
    const now = bakeryCalendar.aucklandNow();
    if (now.date !== clock.date || now.time !== clock.time) clock = refreshDates();
  }
  setInterval(updateClock, 1000);
  window.addEventListener("focus", updateClock);
  window.addEventListener("pageshow", updateClock);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateClock();
  });

  function validate() {
    if (draft) {
      savePickup.focus();
      return false;
    }
    if (bakery.value && pickupDay.value) return true;
    const field = bakery.value && !pickupDay.disabled ? pickupDay : bakery;
    field.required = true;
    field.focus();
    field.reportValidity();
    return false;
  }

  return {
    getBakeryName,
    refreshCartPickup,
    mountPickup,
    preparePickupForAdd,
    onRouteChange,
    refreshDates,
    validate,
    describe: () => pickupDescription(bakery.value, pickupDay.value),
    deliveryDateLabel: (method) => fulfilmentDates[method].selectedOptions[0].textContent,
  };
}
