export function addFeedback() {
  return '<div class="add-feedback"><p role="status"></p><a href="#cart" hidden>View cart</a><a href="#shop" hidden>Browse the shop</a></div>';
}

export function showAddFeedback(button, message, destination = "") {
  const feedback = button.nextElementSibling;
  feedback.querySelector("p").textContent = message;
  for (const link of feedback.querySelectorAll("a")) {
    link.hidden = link.hash !== destination;
  }
}

export function clearAddFeedback() {
  for (const feedback of document.querySelectorAll(".add-feedback")) {
    if (feedback.contains(document.activeElement)) continue;
    feedback.querySelector("p").textContent = "";
    for (const link of feedback.querySelectorAll("a")) link.hidden = true;
  }
}
