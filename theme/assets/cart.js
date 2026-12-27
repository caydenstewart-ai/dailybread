// Starts the cart page. Checkout stays hidden until the pickup and delivery rules have loaded,
// so a mistake in the theme settings stops orders instead of skipping the rules.
const failed = () => {
  const error = document.querySelector("#checkout-error");
  if (!error) return;
  error.textContent =
    "We can’t check pickup and delivery dates right now, so checkout is paused. Please contact us to order.";
  error.hidden = false;
};

import("cart-page").then(
  ({ initCartPage }) => initCartPage(),
  (error) => {
    console.error(error);
    failed();
  },
);
