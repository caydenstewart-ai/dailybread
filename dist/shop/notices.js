import { query } from "../ui.js";

let dismissTimer;
let toastTimer;
let added;
let toast;
let returnFocus;

export function dismissNotice() {
  clearTimeout(dismissTimer);
  if (added.contains(document.activeElement)) returnFocus?.focus();
  added.hidden = true;
}

function scheduleDismissal() {
  clearTimeout(dismissTimer);
  if (!added.hidden && !added.matches(":hover, :focus-within")) {
    dismissTimer = setTimeout(dismissNotice, 5000);
  }
}

export function showCartNotice(name) {
  returnFocus = document.activeElement;
  added.hidden = false;
  const message = name + " added to cart.";
  added.querySelector("span").textContent = message;
  query("#cart-feedback").replaceChildren(message);
  scheduleDismissal();
}

export function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3600);
}

export function initNotices() {
  added = query("#added");
  toast = document.createElement("div");
  toast.className = "site-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  document.body.append(toast);
  added.querySelector("button").onclick = dismissNotice;
  added.addEventListener("pointerenter", () => clearTimeout(dismissTimer));
  added.addEventListener("pointerleave", scheduleDismissal);
  added.addEventListener("focusin", () => clearTimeout(dismissTimer));
  added.addEventListener("focusout", () => queueMicrotask(scheduleDismissal));
}
