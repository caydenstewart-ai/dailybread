const toastToppings = "butter +1 · jam +2 · Orphans marmite +2";
const toastedAndToppings = [
  "Toasted & toppings",
  [
    ["Sourdough toast, two slices", "", "5", toastToppings],
    ["Croissant", "", "6.5", toastToppings],
    ["Cheese bun", "", "6", toastToppings],
  ],
];
const hotChips = ["Hot chips", "Confit garlic aioli", "12"];
const breakfastBun = [
  "Breakfast bun",
  [
    [
      "Fried egg, American cheese, hash brown",
      "Aioli, our HP sauce",
      "17",
      "bacon +6 · pork & fennel sausage patty +6",
    ],
    ["Feta & black pepper omelette", "Silverbeet, aioli, tamarillo & chilli jam", "18", "bacon +6"],
  ],
];
const fullKitchenMenu = [
  "À la carte",
  [
    ["Eggs on Pioneer sourdough", "Poached, scrambled or fried", "17"],
    ["Daily Bread cacao muesli", "Caramelised pineapple, sweetened ricotta, seeds", "19"],
    ["Mushroom shakshuka", "Leek, crème fraîche, egg, pickled mushroom, garlic pangrattato", "27"],
    [
      "Daily benny",
      "Poached eggs, silverbeet, crispy polenta, chipotle hollandaise, parmesan",
      "28",
      "bacon +6",
    ],
    [
      "Baker’s breakfast",
      "Two eggs, bacon, pork sausage patty, hash brown, silverbeet, tamarillo & chilli jam",
      "32",
    ],
    [
      "Cubano sammie",
      "Roast pork belly, leg ham, courgette pickles, cheese, habanero mustard, chilli fried egg",
      "24",
    ],
    hotChips,
  ],
];
const reducedKitchenMenu = [
  "À la carte",
  [["Eggs on sourdough", "Poached, scrambled or fried", "17"], hotChips],
];
const extras = [
  "Extras ordered separately",
  [
    ["Hash brown", "", "5"],
    ["Bacon", "", "8"],
    ["Pork & fennel sausage patty", "", "8"],
    ["Silverbeet, garlic & chilli", "", "6"],
    ["Egg", "", "4"],
    ["Chipotle hollandaise", "", "4"],
    ["Tamarillo & chilli jam", "", "4"],
  ],
];
const rotisserieChicken = [
  "Rotisserie chicken",
  [
    [
      "Hot bird roll",
      "Rubbed rotisserie chicken, chopped salad, DB hot sauce & aioli on a buttered long roll",
      "23",
    ],
    [
      "Roast chicken roll",
      "Rubbed rotisserie chicken, dirty white gravy & aioli on a buttered long roll",
      "21",
    ],
    [
      "¼ piece chicken salad",
      "Rubbed rotisserie chicken with choice of seasonal salads & DB hot sauce",
      "24",
    ],
    [
      "½ rotisserie chicken to takeaway",
      "With DB hot sauce & 2 long rolls",
      "30",
      "roasted pineapple hot sauce +2",
    ],
  ],
];
const toasties = [
  "Toasties & hot sandwiches",
  [
    ["Sweetcorn toastie", "Cheese & habanero mustard on sourdough", "18"],
    ["Reuben toastie", "Corned beef, sauerkraut & cheese on Caraway tin loaf", "19"],
    [
      "Mushroom toastie",
      "Swiss mushrooms, confit garlic, truffle oil & parmesan on sourdough",
      "18",
    ],
    [
      "Bacon toastie",
      "Bacon, cheese & caramelised onion relish on sourdough with maple chipotle glaze",
      "18",
    ],
  ],
];
export const cafeMenus = {
  b: {
    name: "Botany & Stonefields",
    kitchenHours: "Kitchen open Wed–Sun · Botany 8am–2pm · Stonefields 8.30am–2pm",
    sections: [toastedAndToppings, breakfastBun, fullKitchenMenu, extras, toasties],
  },
  l: {
    name: "New Lynn",
    kitchenHours: "Reduced menu · Kitchen open Wed–Sun, 8am–2pm",
    sections: [toastedAndToppings, reducedKitchenMenu, breakfastBun, extras, toasties],
  },
  r: {
    name: "Britomart",
    kitchenHours: "Kitchen open 7am–2pm",
    sections: [
      toastedAndToppings,
      breakfastBun,
      fullKitchenMenu,
      extras,
      rotisserieChicken,
      toasties,
    ],
  },
};
