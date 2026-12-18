export const query = (selector) => document.querySelector(selector);
export const money = (amount) => "$" + amount.toFixed(2);

// Applies a cleaning rule to a text field only when it changes the value, keeping the caret put.
export function cleanField(input, clean) {
  const cleaned = clean(input.value);
  if (cleaned !== input.value) input.value = cleaned;
}

export function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

export function directionsUrl(address) {
  return (
    "https://www.google.com/maps/dir/?api=1&destination=" +
    encodeURIComponent(address + ", New Zealand")
  );
}

export const productUrl = (id) => "#p-" + id;

export function normalizeSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
