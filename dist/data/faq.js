import { contact } from "./business.js";

export const faqSections = [
  [
    "Delivery",
    [
      [
        "Do you take delivery time requests?",
        "No. We don’t offer delivery time slots for online orders. If you’d like your order early, or at a specific time, choose pick-up from one of our stores at checkout.",
      ],
      [
        "What areas do you deliver?",
        "Local delivery is available across a large area of Tāmaki Makaurau, with an overnight courier option for anywhere we can’t reach. See <a href='#delivery'>delivery &amp; pick-up</a> for details.",
      ],
      [
        "Which days do you deliver?",
        "Every day, with a 3-day minimum notice period. Place your order online before 12pm, three days ahead, for delivery on your chosen date. Over the festive season we ask for a little extra notice.",
      ],
      [
        "When can I expect my delivery?",
        `Between 8am and 1pm for local delivery. If it hasn’t arrived by 1pm on your chosen date, email <a href='mailto:${contact.orders}'>${contact.orders}</a>.`,
      ],
      [
        "What if I won’t be home?",
        "We’ll still deliver. Leave a note at checkout, or we’ll leave your order in a safe place with an email alert to say it’s arrived.",
      ],
      [
        "Can I arrange a large order for corporate gifts?",
        `Absolutely. We can arrange individually bagged orders for pick-up and delivery. Email <a href='mailto:${contact.general}'>${contact.general}</a> with your vision.`,
      ],
    ],
  ],
  [
    "Pick up",
    [
      [
        "Is it possible to pick up in store?",
        "Yes. You can pick up from all of our stores from 8am onwards.",
      ],
      [
        "Can I pick up before 8am?",
        `8am pick-up is so we can be sure all orders are ready when you arrive. We may be able to have orders ready by 7am. Email <a href='mailto:${contact.orders}'>${contact.orders}</a> to see what we can arrange.`,
      ],
    ],
  ],
  [
    "Ordering",
    [
      [
        "What are the order cut-off times?",
        "For all online orders there’s a 12pm, 3-day-ahead cut-off for pick-up or delivery. For larger catering orders, please give as much notice as you can, with a minimum of 3 days.",
      ],
      [
        "Are all your products listed online?",
        "Not quite. We’re adding more of our everyday items to the online shop. Delicate items that don’t pack or travel well aren’t available online. Get in touch if you have a specific request.",
      ],
      [
        "Why are some products sold out?",
        "It means we’re between batches and making more soon. Email us if you’re after something in particular.",
      ],
      [
        "Can I edit my order?",
        `Email <a href='mailto:${contact.orders}'>${contact.orders}</a> with all the changes, by 12pm the day before your delivery date, and always include your 5-digit order number.`,
      ],
      [
        "What is your cancellation policy?",
        "To cancel, notify us before 12pm the day prior. If adequate notice isn’t given, you’ll be charged 50% of your order value.",
      ],
    ],
  ],
  [
    "General",
    [
      [
        "Can I get my bread sliced?",
        "Yes. Choose whole, toast or sandwich slice from the drop-down menu.",
      ],
      [
        "How fresh is your bread and pastry?",
        "Very. Your bread and pastries come out of the oven the morning they’re sent out from our bakery.",
      ],
      [
        "Can I buy a gift voucher?",
        `Gift vouchers are available online and in stores. For a physical card, email <a href='mailto:${contact.orders}'>${contact.orders}</a> with your order number and collect it at your nearest store.`,
      ],
      [
        "Do your products contain folic acid?",
        "White wheat flour used in bread making is now required by law to be fortified. Smaller grain producers, such as whole wheat and rye flour, don’t have this requirement.",
      ],
    ],
  ],
];
