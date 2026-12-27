import { analytics } from "../helpers/analytics.js";
import { bakeryCalendar } from "../dates/bakery-calendar.js";
import { schedule } from "../dates/bakery-schedule.js";
import { directionsUrl } from "../helpers/ui.js";
import { cartLines, cartPickupDates } from "./cart-model.js";
import { cartMethod, updateEstimate } from "./cart-view.js";
import { deliveryDates } from "./delivery.js";
import { closeFulfilmentReview } from "../checkout/review.js";

export function initPickup() {
  const bakery = document.querySelector("#bakery");
  const pickupDay = document.querySelector("#pickup-day");
  const pickupStorageKey = "dailybread-demo-pickup";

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

  // Delivery and nationwide dispatch use their own calendar.
  const fulfilmentDates = {};
  for (const method of ["local", "shipping"]) {
    const label = document.createElement("label");
    const dateType = method === "local" ? "delivery" : "dispatch";
    label.textContent = method === "local" ? "Local delivery date" : "Nationwide dispatch date";
    const select = document.createElement("select");
    const feedback = document.createElement("p");
    feedback.className = "pickup-message quantity-feedback";
    feedback.id = method + "-date-feedback";
    feedback.setAttribute("role", "status");
    select.setAttribute("aria-describedby", feedback.id);
    const dateChoice = {
      select,
      feedback,
      prompt: "Choose a " + dateType + " date",
      edited: false,
    };
    select.addEventListener("change", () => {
      dateChoice.edited = true;
      feedback.textContent = "";
      select.removeAttribute("aria-invalid");
    });
    label.append(select);
    const panel = document.querySelector('[data-method="' + method + '"]');
    panel.append(label, feedback);
    fulfilmentDates[method] = dateChoice;
  }

  function refreshDeliveryDates(now) {
    const dates = deliveryDates(now);
    const activeMethod = cartMethod();
    for (const [method, { select, feedback, prompt, edited }] of Object.entries(fulfilmentDates)) {
      const previous = select.value;
      const stale = (edited || activeMethod === method) && previous && !dates.includes(previous);
      const needsChoice = Boolean(stale || (select.options.length && !previous));
      const options = dates.map((date) => new Option(dateText(date), date));
      if (needsChoice || !dates.length)
        options.unshift(new Option(dates.length ? prompt : "No dates available", ""));
      select.replaceChildren(...options);
      select.disabled = !dates.length;
      if (dates.includes(previous)) select.value = previous;
      if (!dates.length) {
        feedback.textContent = "There are no dates available. Try another delivery method.";
      } else if (stale) {
        feedback.textContent = "That date is no longer available. " + prompt + ".";
        select.setAttribute("aria-invalid", "true");
        if (closeFulfilmentReview(method)) select.focus();
      } else if (!previous && feedback.textContent.startsWith("There are no dates")) {
        feedback.textContent = prompt + ".";
      }
      if (!dates.length && closeFulfilmentReview(method)) {
        document.querySelector('[name="method"]:checked').focus();
      }
    }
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
  const productPickupMessage = document.createElement("p");
  productPickupMessage.id = "product-pickup-message";
  productPickupMessage.className = "pickup-message";
  productPickupMessage.setAttribute("role", "status");
  productDay.setAttribute("aria-describedby", productPickupMessage.id);
  const useSavedPickup = document.createElement("button");
  useSavedPickup.type = "button";
  useSavedPickup.className = "edit-pickup";
  useSavedPickup.textContent = "Use saved pickup";
  details.append(productEditor, useSavedPickup, productPickupMessage, note.cloneNode(true));
  let productRoute = "";
  let productPickupChanged = false;
  let productPickupIssue = "";
  let hintBakery = null;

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
  let storageNotice = "";
  let savedSelection = restorePickup();
  function storePickup() {
    savedSelection = { bakery: bakery.value, date: pickupDay.value };
    hintBakery = null; // Home and Shop follow the cart again.
    storageNotice = "";
    try {
      if (savedSelection.bakery) {
        localStorage.setItem(pickupStorageKey, JSON.stringify(savedSelection));
      } else {
        localStorage.removeItem(pickupStorageKey);
      }
    } catch {
      storageNotice = "Your pickup is only saved in this tab. Keep this page open.";
    }
  }

  function restorePickup() {
    try {
      const saved = JSON.parse(localStorage.getItem(pickupStorageKey));
      if (saved && Object.hasOwn(schedule.locations, saved.bakery)) {
        return {
          bakery: saved.bakery,
          date: bakeryCalendar.validDate(saved.date) ? saved.date : "",
        };
      }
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

  let summaryDate = "";
  let summaryBakery = "";
  function showPickupSummary() {
    const complete = Boolean(bakery.value && pickupDay.value);
    if (summaryBakery !== bakery.value || summaryDate !== pickupDay.value) {
      summaryBakery = bakery.value;
      summaryDate = pickupDay.value;
      savedPickup.replaceChildren();
      if (complete) {
        const { address } = schedule.locations[summaryBakery];
        const [summary, street] = pickupDescription(summaryBakery, summaryDate).split("\n");
        const directions = document.createElement("a");
        directions.href = directionsUrl(address);
        directions.textContent = "Directions";
        directions.target = "_blank";
        directions.rel = "noopener";
        directions.dataset.directionsLocation = summaryBakery;
        directions.dataset.directionsSource = "cart";
        savedPickup.append(summary, document.createElement("br"), street + " · ", directions);
      }
    }
    savedPickup.hidden = Boolean(draft) || !complete;
    controls.hidden = !draft;
    editPickup.hidden = !complete || Boolean(draft);
    editor.hidden = complete && !draft;
    const feedback =
      invalidated ||
      storageNotice ||
      (bakery.value && pickupDay.disabled
        ? "No pickup dates at this bakery. Choose another bakery."
        : "");
    if (message.textContent !== feedback) message.textContent = feedback;
    message.hidden = !feedback;
  }

  const pickupHints = [...document.querySelectorAll(".earliest")].map((container) => {
    const date = container.querySelector("span");
    const select = container.querySelector("select");
    select.disabled = false;
    select.addEventListener("change", () => {
      analytics.selectBakery(select.value, "availability_hint");
      if (savedSelection.date) {
        // Only checking dates. A saved pickup, even one whose date has passed, changes in the cart.
        hintBakery = select.value;
        updatePickupHints();
      } else {
        bakery.value = select.value;
        applyBakery();
      }
    });
    return { date, select };
  });

  function updateProductPickup(now = bakeryCalendar.aucklandNow()) {
    if (!productRoute) return;
    if (!productPickupChanged) productBakery.value = bakery.value || hintBakery || "";
    const name = productBakery.value;
    const selected = productPickupChanged ? productDay.value : pickupDay.value;
    if (productPickupChanged && selected) {
      const issue = pickupIssue(name, selected, now);
      if (issue) productPickupIssue = issue;
    }
    populateDates(productDay, name, selected, now);
    const earliest = availablePickupDates(name, now)[0];
    const summary = productDay.value
      ? (productPickupChanged ? "Selected pickup" : "Saved pickup") +
        " · " +
        name +
        " · " +
        dateText(productDay.value)
      : earliest
        ? (name ? name + " · Earliest: " : "Earliest pickup: ") + dateText(earliest)
        : "No pickup dates available";
    if (productPickupDate.textContent !== summary) productPickupDate.textContent = summary;
    const feedback = productPickupIssue ? productPickupIssue + " Choose another pickup date." : "";
    if (productPickupMessage.textContent !== feedback) productPickupMessage.textContent = feedback;
    productPickupMessage.hidden = !feedback;
    useSavedPickup.hidden =
      !pickupDay.value ||
      !productPickupChanged ||
      (productBakery.value === bakery.value && productDay.value === pickupDay.value);
  }

  function updatePickupHints(now = bakeryCalendar.aucklandNow()) {
    const name = hintBakery ?? bakery.value;
    const earliest = availablePickupDates(name, now)[0];
    updateProductPickup(now);
    for (const { date, select } of pickupHints) {
      select.value = name;
      const hint = earliest
        ? "Earliest pickup: " + dateText(earliest)
        : "No pickup dates available";
      if (date.textContent !== hint) date.textContent = hint;
    }
  }

  function syncPickup(now) {
    showPickupSummary();
    updatePickupHints(now);
    updateEstimate();
  }

  function pickupIssue(name, date, now) {
    if (!date) return "";
    const allowed = cartPickupDates();
    return (
      bakeryCalendar.pickupIssue(name, date, now) ||
      (allowed && !allowed.includes(date)
        ? "That date is outside the preorder collection window for your cart."
        : "")
    );
  }

  function refreshDates(requestedDate = pickupDay.value) {
    const now = bakeryCalendar.aucklandNow();
    const stale = pickupIssue(bakery.value, requestedDate, now);
    const savedIssue = pickupIssue(savedSelection.bakery, savedSelection.date, now);
    if (draft && savedIssue) draft.date = "";
    populateDates(pickupDay, bakery.value, stale ? "" : requestedDate, now);
    if (stale || (savedIssue && !pickupDay.value)) {
      invalidated = (stale || savedIssue) + " Choose another pickup date.";
      if (closeFulfilmentReview("pickup") && location.hash === "#cart" && !pickupDay.disabled) {
        pickupDay.focus();
      }
    }
    refreshDeliveryDates(now);
    syncPickup(now);
    return now;
  }

  function cancelChanges() {
    if (!draft) return;
    const { bakery: name, date } = draft;
    draft = null;
    invalidated = "";
    bakery.value = name;
    refreshDates(date);
  }

  function applyBakery() {
    invalidated = "";
    if (!draft) {
      pickupDay.value = "";
      storePickup();
    }
    refreshDates("");
  }

  function changeBakery() {
    analytics.selectBakery(bakery.value, "cart");
    applyBakery();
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
      showMissingPickup();
      return;
    }
    draft = null;
    invalidated = "";
    storePickup();
    syncPickup();
    editPickup.focus();
  };

  document.querySelector(".methods").addEventListener("change", cancelChanges);
  bakery.addEventListener("change", changeBakery);
  pickupDay.addEventListener("change", () => {
    invalidated = "";
    const now = refreshDates();
    if (!draft && pickupDay.value) {
      storePickup();
      syncPickup(now);
    }
  });

  productBakery.addEventListener("change", () => {
    analytics.selectBakery(productBakery.value, "product");
    productPickupChanged = true;
    productPickupIssue = "";
    productDay.value = "";
    updateProductPickup();
  });
  productDay.addEventListener("change", () => {
    productPickupChanged = true;
    productPickupIssue = "";
    updateProductPickup();
  });
  useSavedPickup.onclick = () => {
    productPickupChanged = false;
    productPickupIssue = "";
    updateProductPickup();
    productDay.focus();
  };

  function mountPickup() {
    const slot = document.querySelector("#product-pickup");
    if (!/^#p-\d+$/.test(location.hash) || !slot) {
      productRoute = "";
      return;
    }
    if (productRoute !== location.hash) {
      productRoute = location.hash;
      productPickupChanged = false;
      productPickupIssue = "";
      details.open = false;
    }
    slot.append(details);
    updateProductPickup();
  }

  function preparePickupForAdd(product, fromProductPage) {
    const now = refreshDates();
    const entries = cartLines();
    const savedDate = pickupDay.value;
    const method = cartMethod(entries);
    const cartUsesDelivery = entries.length > 0 && (method === "local" || method === "shipping");
    if (product.pickupDates && cartUsesDelivery) {
      return "This preorder is pickup only. Keep your delivery order as it is, or choose Store pickup in your cart before adding this preorder.";
    }
    if (product.pickupDates) {
      const allowed = cartPickupDates([...entries, { product }]);
      if (!availablePickupDates("", now, allowed).length) {
        return "This preorder has no pickup dates in common with your cart. Remove an incompatible preorder before adding it.";
      }
      if (savedDate && !allowed.includes(savedDate)) {
        return "This preorder is unavailable on your saved pickup date. Choose a date in the preorder’s collection window using Edit pickup in your cart, then add it again.";
      }
    }

    if (!fromProductPage || !productRoute || !productPickupChanged) return "";
    if (productPickupIssue) {
      details.open = true;
      return productPickupIssue + " Choose another pickup date before adding this item.";
    }
    if (!productDay.value) return "";
    if (cartUsesDelivery) {
      return "Your cart is set to delivery. Use Store pickup in your cart before applying a pickup date to these items.";
    }
    if (entries.length && savedSelection.date && !savedDate) {
      return "Your saved pickup date is no longer available. Choose a new date for the whole cart before adding this item with pickup.";
    }
    const selected = { bakery: productBakery.value, date: productDay.value };
    if (savedDate && (selected.bakery !== bakery.value || selected.date !== savedDate)) {
      details.open = true;
      return "This selection differs from your saved pickup. Use saved pickup here or change it for all items with Edit pickup in your cart, then add this item again.";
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
  bakery.value = savedSelection.bakery;
  mountPickup();
  let clock = refreshDates(savedSelection.date);
  let appliedCartLimit = cartPickupDates()?.join(",") ?? null;
  function syncStoredPickup() {
    const incoming = restorePickup();
    if (incoming.bakery === savedSelection.bakery && incoming.date === savedSelection.date)
      return false;
    const editorHadFocus =
      editor.contains(document.activeElement) || controls.contains(document.activeElement);
    savedSelection = incoming;
    hintBakery = null;
    draft = null;
    invalidated = "";
    storageNotice = "Pickup changed in another tab. Check the saved bakery and date.";
    bakery.value = incoming.bakery;
    const reviewClosed = closeFulfilmentReview("pickup");
    clock = refreshDates(incoming.date);
    if ((reviewClosed || editorHadFocus) && location.hash === "#cart" && !pickupPanel.hidden) {
      (editPickup.hidden ? bakery : editPickup).focus();
    }
    return true;
  }
  function refreshCartPickup({ fromStorage = false } = {}) {
    const nextLimit = cartPickupDates()?.join(",") ?? null;
    const limitsChanged = nextLimit !== appliedCartLimit;
    appliedCartLimit = nextLimit;
    if (fromStorage && syncStoredPickup()) return;
    if (limitsChanged) refreshDates();
  }
  window.addEventListener("storage", (event) => {
    if (
      event.storageArea === localStorage &&
      (event.key === pickupStorageKey || event.key === null)
    ) {
      syncStoredPickup();
    }
  });
  function updateClock() {
    const now = bakeryCalendar.aucklandNow();
    if (now.date !== clock.date || now.time !== clock.time) clock = refreshDates();
  }
  let clockTimer;
  function scheduleClockUpdate() {
    clearTimeout(clockTimer);
    if (document.hidden) return;
    updateClock();
    // The Auckland calendar uses minute precision, including the noon cutoff.
    clockTimer = setTimeout(scheduleClockUpdate, 60_000 - (Date.now() % 60_000));
  }
  scheduleClockUpdate();
  window.addEventListener("focus", scheduleClockUpdate);
  window.addEventListener("pageshow", scheduleClockUpdate);
  document.addEventListener("visibilitychange", scheduleClockUpdate);

  function showMissingPickup() {
    if (!bakery.value) invalidated = "Choose a bakery for pickup.";
    else if (!pickupDay.disabled && !invalidated) invalidated = "Choose a pickup date.";
    showPickupSummary();
    (bakery.value && !pickupDay.disabled ? pickupDay : bakery).focus();
  }

  function validate() {
    if (draft) {
      invalidated = "Save or cancel your changes before continuing.";
      showPickupSummary();
      savePickup.focus();
      return false;
    }
    if (bakery.value && pickupDay.value) return true;
    showMissingPickup();
    return false;
  }

  function validateDeliveryDate(method) {
    const { select, feedback, prompt } = fulfilmentDates[method];
    if (select.value) return true;
    if (select.disabled) {
      document.querySelector('[name="method"]:checked').focus();
    } else {
      feedback.textContent ||= prompt + ".";
      select.setAttribute("aria-invalid", "true");
      select.focus();
    }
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
    validateDeliveryDate,
    describe: () => pickupDescription(bakery.value, pickupDay.value),
    // The raw choice, with ISO dates, for order details. Display text stays in describe().
    selection: (method) =>
      method === "pickup"
        ? { bakery: bakery.value, date: pickupDay.value }
        : { date: fulfilmentDates[method]?.select.value ?? "" },
    deliveryDateLabel: (method) => fulfilmentDates[method].select.selectedOptions[0].textContent,
  };
}
