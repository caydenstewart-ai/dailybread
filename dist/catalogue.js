import { contact } from "./data/business.js";

// The last day Christmas products are on sale (Auckland). See season.js.
const christmasLastDay = "2026-12-24";

// IDs are part of existing product links and saved carts. Keep them stable.
export const products = [
  {
    id: 0,
    name: "Mixed pastry box",
    price: 42,
    category: "Pastry",
    status: "from",
    variantImages: 1,
    images: ["photo-7dce7e2a96dd.jpg", "photo-7c9b8e146745.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Box of 6", price: 42 },
      { id: "v2", slot: 1, label: "Box of 12", price: 84 },
    ],
    description: [
      "Grab a box of our most popular pastries. Available in packs of 6 or 12.",
      `Pastries included may vary from the ones pictured. Send us an email on <a href='mailto:${contact.general}'><b>${contact.general}</b></a> if you have any particular requests before placing your order.`,
    ],
    ingredients:
      "Ingredients: Milk, butter, wheat flour, whole grain wheat flour, sea salt, sugar, improver, malt, fresh yeast, egg.<br>Ingredients may vary depending on items received. Email us first for any specific requests or allergies.",
  },
  {
    id: 1,
    name: "Kibbled Rye",
    price: 12,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-57d61c24aeb6.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 12 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 12 },
      { id: "v3", slot: 2, label: "Toast slice", price: 12 },
    ],
    description: [
      "Our version of the classic kibble rye loaf. Perfect for toast or a hearty sandwich.",
    ],
    ingredients:
      "Ingredients: Kibbled rye (gluten), wheat flour (gluten), water, rye flour, milk powder, vinegar, gluten, salt, fresh yeast, ascorbic acid, malt.",
  },
  {
    id: 2,
    name: "Caraway Loaf",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-03531d22208c.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "A square caraway rye loaf, with a deep rye flavour. Perfect for the best reuben in town.",
    ],
    ingredients:
      "Ingredients: Wheat flour (gluten), rye flour (gluten), water, vegetable fat, caraway, fresh yeast, salt, sugar, malt, gluten, improver (soy), vitamin (folic acid).",
    notes: ["Vegan"],
  },
  {
    id: 3,
    name: "Rēwena sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-553df383c812.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "Our Rēwena sourdough is inspired by the traditional Māori bread made using a fermented potato starter, giving it a unique tangy flavour and dense, chewy texture. We’ve added native horopito for a slight pepperiness.",
      "Perfect for toasting, sandwiches and everything in between.",
    ],
    ingredients:
      "Ingredients: Wheat flour, sourdough, Humble whole wheat flour, Agria potato, salt, horopito, water, vitamin (folic acid).",
    notes: ["Vegan, contains gluten"],
  },
  {
    id: 4,
    name: "Croissant box",
    price: 39,
    category: "Pastry",
    status: "from",
    showDeliveryLink: 1,
    images: ["photo-dcd4b9dfc843.jpg", "photo-99f4eca66b86.jpg"],
    options: [
      { id: "v1", slot: 0, label: "6 pack", price: 39 },
      { id: "v2", slot: 1, label: "12 pack", price: 78 },
    ],
    description: [
      "Flaky butter croissants for the breakfast table or morning tea. Choose a box of 6 or 12.",
    ],
    ingredients: "",
  },
  {
    id: 5,
    name: "Mixed doughnut box",
    price: 45,
    category: "Pastry",
    status: "from",
    variantImages: 1,
    showDeliveryLink: 1,
    images: ["photo-057f2fb34dc0.jpg", "photo-50a1115b7ce9.jpg"],
    options: [
      { id: "v1", slot: 0, label: "6 pack mixed", price: 45 },
      { id: "v2", slot: 1, label: "12 pack mixed", price: 88 },
    ],
    description: ["An assorted box of doughnuts, available in packs of 6 or 12."],
    ingredients: "",
  },
  {
    id: 6,
    name: "Almighty sparkling water",
    price: 4.5,
    category: "Drinks",
    variantImages: 1,
    openDetails: 1,
    images: ["photo-3cc2b657b4cb.jpg", "photo-5a6af8100080.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Peach and ginger", price: 4.5 },
      { id: "v2", slot: 1, label: "Passionfruit", price: 4.5 },
    ],
    description: ["No-sugar sparkling water, 330mL."],
    ingredients: "",
  },
  {
    id: 7,
    name: "Oat latte",
    price: 6.5,
    category: "Drinks",
    images: ["photo-885ef5dde6f4.jpg"],
    description: ["A 250 mL oat latte made with a double shot of espresso and coconut sugar."],
    ingredients: "Ingredients: Oat milk, espresso, coconut sugar.",
  },
  {
    id: 8,
    name: "Pain aux raisin",
    price: 7.5,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-750167329e27.jpg", "photo-0e69e1a582e4.jpg"],
    description: ["A pastry spiral with rum-soaked raisins and an orange-cinnamon glaze."],
    ingredients:
      "Ingredients: Wheat flour, rum-soaked raisins, whole grain wheat flour, milk, sea salt, sugar, improver, malt, fresh yeast, egg, vanilla, cornflour. Glaze: orange, sugar & cinnamon.",
  },
  {
    id: 9,
    name: "White loaf",
    price: 8,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-fb8e67d37f2d.jpg", "photo-dc06f7c221a7.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 8 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 8 },
      { id: "v3", slot: 2, label: "Toast slice", price: 8 },
    ],
    description: [
      "Our spin on a classic white tin loaf. Soft, fluffy and your perfect BBQ companion.",
      "Vegan",
    ],
    ingredients:
      "Ingredients: Flour, vitamin (folic acid) oat milk, potato, sugar, vinegar, fresh yeast, salt, malt, improver (soy) and gluten.",
  },
  {
    id: 10,
    name: "Daily tote",
    price: 10,
    category: "Retail",
    images: ["photo-c3a4f3896bad.jpg"],
    description: ["Daily Bread reusable tote."],
  },
  {
    id: 11,
    name: "Hazelnut pain au chocolat",
    price: 9,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-329ff923b573.jpg"],
    description: ["Flaky chocolate pastry with hazelnut butter and crushed hazelnuts."],
    ingredients:
      "Ingredients: wheat flour, butter, milk, sugar, yeast, sea salt, 55% Valrhona dark milk chocolate. Hazelnut butter: NZ hazelnut paste, egg, sugar, butter. Hazelnut crumble: crushed hazelnut.",
  },
  {
    id: 12,
    name: "Frozen pastries",
    price: 21,
    category: "Pastry",
    status: "from",
    variantImages: 1,
    showDeliveryLink: 1,
    images: ["photo-62600fdb6db9.jpg", "photo-ce89be388b4f.jpg", "photo-930970622e35.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Mix of eight", price: 28 },
      { id: "v2", slot: 1, label: "Six croissants", price: 21 },
      { id: "v3", slot: 2, label: "Six pain au chocolat", price: 23 },
    ],
    description: [
      "Frozen croissants and pain au chocolat. Choose a mix of 8 (4 croissants and 4 pain au chocolat, 780 g), 6 croissants (540 g) or 6 pain au chocolat (630 g).",
    ],
    ingredients: "",
  },
  {
    id: 13,
    name: "Doughnut of the day",
    price: 8,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-065ace37c79d.jpg", "photo-724049d78f0c.jpg", "photo-0b602ef1975d.jpg"],
    description: [
      "Our doughnut of the day, filled fresh. Flavours include strawberry & cream and vanilla custard.",
      "Fillings in each flavour will vary.",
    ],
    ingredients: "Ingredients: flour, milk, egg, sugar, butter, yeast, sea salt.",
    options: [
      { id: "v1", slot: 0, label: "Strawberry & cream", price: 8 },
      { id: "v2", slot: 1, label: "Vanilla Custard", price: 8 },
    ],
  },
  {
    id: 14,
    name: "Sprouted quinoa",
    price: 16,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-41b7b1908164.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 16 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 16 },
      { id: "v3", slot: 2, label: "Toast slice", price: 16 },
    ],
    description: [
      "Soft and buttery built from alternate cereals and seeds. Suitable for those navigating gluten intolerance.",
    ],
    ingredients:
      "Ingredients: water, buckwheat, sunflower seed, linseed, sprouted quinoa, psyllium husk, poppyseed, chia, honey, olive oil, salt.",
    notes: [
      "Please note: ambient flour envelopes how we work and the loaf may contain traces of flour and gluten.",
    ],
  },
  {
    id: 15,
    name: "Traditional strawberry mince tarts",
    price: 25.99,
    category: "Christmas",
    availableUntil: christmasLastDay,
    showDeliveryLink: 1,
    images: ["photo-150f8b6aff66.jpg", "photo-4b274fc3edc9.jpg"],
    description: [
      "Our classic rum-soaked fruit mix of ripe strawberry, sultana and candied citrus peel in our spiced rye short pie base.",
    ],
    ingredients:
      "Ingredients: Wheat flour (folic acid), strawberries (19%), butter (milk), sultanas, sugar, apple, mixed peel [orange peel (57%), glucose–fructose syrup, sugar, acidity regulators (citric acid)], rum, humectant (glycerol), rye flour, spices, egg yolk, lemon juice, wheat fibre, salt.",
    notes: ["Contains milk, wheat, gluten, egg.", "May contain sesame, almond, hazelnut."],
  },
  {
    id: 16,
    name: "Pineapple, burnt butter & rum fruit mince tarts – NEW FLAVOUR",
    price: 25.99,
    category: "Christmas",
    availableUntil: christmasLastDay,
    images: ["photo-d86f44a26593.jpg", "photo-9c356f614ccd.jpg", "photo-64190e6d80a1.jpg"],
    description: ["New flavour — pineapple, burnt butter & rum fruit mince tarts."],
    ingredients:
      "Ingredients: Wheat flour (folic acid), butter (milk), pineapple (15%), sultanas, sugar, papaya, orange, mixed peel [orange peel (57%), glucose-fructose syrup, sugar, acidity regulators (citric acid)], pineapple juice, humectant (glycerol), orange juice, rum, wholemeal rye flour, egg yolk, spices, wheat fibre, salt.",
  },
  {
    id: 17,
    name: "Plum & rhubarb fruit mince tarts – NEW FLAVOUR",
    price: 25.99,
    category: "Christmas",
    availableUntil: christmasLastDay,
    images: ["photo-945c071a7567.jpg", "photo-f969f9b6126e.jpg"],
    description: ["New flavour — plum & rhubarb fruit mince tarts."],
    ingredients:
      "Ingredients: Wheat flour (folic acid), Black Doris plums (20%) [plums, water, sugar], butter (milk), rhubarb (13%), sugar, dried currants, humectant (glycerol), mixed peel [orange peel (57%), glucose–fructose syrup, sugar, acidity regulators (citric acid)], red wine, pomegranate molasses, rye flour, egg yolk, spices, wheat fibre, lemon juice, vanilla, salt.",
  },
  {
    id: 18,
    name: "ĀREPA",
    price: 7.5,
    category: "Drinks",
    status: "sold-out",
    images: ["photo-f5ebdb08d966.jpg"],
    description: ["A 300 mL drink made with New Zealand blackcurrants."],
  },
  {
    id: 19,
    name: "Ciabatta",
    price: 8,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-48dfaddf59de.jpg"],
    description: [
      "Soft, open-crumb with a thin blistered crust. An Italian white bread made from wheat flour, water, salt, and fresh yeast.",
      "Our loaves are baked with a higher hydration level, making the holes within the dough big and airy. They’re delicate and slightly sweet – great for dipping in <b>olive oil</b>",
    ],
    ingredients: "Ingredients: Wheat flour, vitamin (folic acid), water, sea salt, fresh yeast.",
    notes: ["Vegan."],
  },
  {
    id: 20,
    name: "Orange & almond loaf",
    price: 7,
    category: "Pastry",
    status: "from",
    showDeliveryLink: 1,
    images: ["photo-172416dc6b7d.jpg"],
    options: [
      { id: "v1", slot: 0, label: "One slice", price: 7 },
      { id: "v2", slot: 1, label: "Half loaf", price: 28 },
      { id: "v3", slot: 2, label: "Whole loaf", price: 57 },
    ],
    description: ["Orange and almond loaf by the slice, half loaf or whole loaf."],
    ingredients: "Ingredients: Orange, egg, sugar, almond meal, baking powder.",
    notes: ["Made without gluten, dairy free."],
  },
  {
    id: 21,
    name: "Salted toffee & chocolate cookie — 4 pack",
    price: 15,
    category: "Pastry",
    images: ["photo-2ea60dedcd77.jpg", "photo-3ae07115c108.jpg"],
    description: ["Four salted toffee & chocolate cookies."],
    ingredients:
      "Ingredients: wheat flour, butter, salt, egg, vanilla, baking soda, chocolate, caramel, coconut sugar and brown sugar.",
  },
  {
    id: 22,
    name: "ANZAC biscuits — 4 pack",
    price: 15,
    category: "Pastry",
    images: ["photo-269f6f7e84db.jpg", "photo-c1dd504e4840.jpg"],
    description: ["Four ANZAC biscuits."],
    ingredients:
      "Ingredients: Brown sugar, flour, butter, oats, coconut, golden syrup, water, baking soda, salt.",
  },
  {
    id: 23,
    name: "Cacao hazelnut muesli",
    price: 19,
    category: "Deli",
    images: ["photo-28c4bad839fa.jpg", "photo-40b468e06801.jpg"],
    description: ["Cacao hazelnut muesli."],
    ingredients:
      "Ingredients: Rolled oats, shredded coconut, pumpkin seed, hazelnuts, walnuts, banana, coconut sugar, olive oil, date syrup, cacao powder, cinnamon, salt, cacao nibs, freeze dried blueberries & dried raspberries.",
  },
  {
    id: 24,
    name: "Ham & cheese croissant",
    price: 9.5,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-8355e5e95d8c.jpg", "photo-13897b027916.jpg"],
    description: ["A seeded croissant with ham, Edam and mustard."],
    ingredients:
      "Ingredients: Sesame, poppy, linseed, caraway, ham, edam cheese, milk, butter, wheat flour, whole grain wheat flour, salt, sugar, improver, malt, fresh yeast, egg, mustard.",
  },
  {
    id: 25,
    name: "Pioneer sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-07e82307b784.jpg", "photo-7ac6b226b8c5.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "A traditional, white open crumb sourdough with a golden crust. Handmade fresh every day using a 22 generation, 600 year old starter.",
      "Perfect for toasting, sandwiches and everything in between.",
    ],
    ingredients: "Ingredients: Wheat flour, vitamin (folic acid), water, sea salt.",
    notes: ["Vegan"],
  },
  {
    id: 26,
    name: "Hazelnut croissant",
    price: 9,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-62dc19df52b9.jpg", "photo-eecb302fb2bb.jpg"],
    description: ["A buttery croissant with New Zealand hazelnut butter and crushed hazelnuts."],
    ingredients:
      "Ingredients: wheat flour, butter, milk, sugar, yeast, sea salt. Hazelnut butter: NZ hazelnut paste, egg, sugar, butter. Hazelnut crumble: crushed hazelnut.",
  },
  {
    id: 27,
    name: "Cinnamon & brown butter doughnut",
    price: 6.5,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-147fbc526321.jpg", "photo-19ebdab9e267.jpg"],
    description: ["A soft doughnut flavoured with cinnamon and brown butter."],
    ingredients:
      "Ingredients: Fresh cinnamon, eggs, milk, wheat flour, salt, sugar, fresh yeast, butter.",
  },
  {
    id: 28,
    name: "Cheese bun",
    price: 6,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-d93f1ff05ad7.jpg"],
    description: [
      "Sourdough bun topped with lots of cheese. Rival of the cheese twist and a tasty starting point for school lunches.",
    ],
    ingredients:
      "Ingredients: wheat flour, vitamin (folic acid) whole grain wheat flour, salt, improver, malt, fresh yeast, butter, egg, mild cheese.",
  },
  {
    id: 29,
    name: "Cardamom morning bun",
    price: 7.5,
    category: "Pastry",
    images: ["photo-dc58042a4050.jpg"],
    description: ["A buttery, cardamom-spiced bun for morning tea."],
  },
  {
    id: 30,
    name: "Potato bun",
    price: 2,
    category: "Bread",
    status: "from",
    showDeliveryLink: 1,
    images: ["photo-f19c4b870a7a.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Single", price: 2 },
      { id: "v2", slot: 1, label: "6 Pack", price: 12 },
    ],
    description: [
      "We’ve taken our burger bun up a notch. Potato is the magic ingredient, bringing an amazing texture and mouthfeel. A soft, buttery and now potato-y burger bun.",
      `If you require a large quantity, please send us an email at <a href='mailto:${contact.orders}'><b>${contact.orders}</b></a> first.`,
    ],
    ingredients:
      "Ingredients: wheat flour, vitamin (folic acid), water, oat milk, potato, sugar, malt, yeast, egg wash, sea salt.",
  },
  {
    id: 31,
    name: "Peach danish",
    price: 8,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-81019d489472.jpg"],
    description: ["Flaky Danish pastry topped with peach and an orange-cinnamon glaze."],
    ingredients:
      "Ingredients: Wheat flour, whole grain wheat flour, milk, sea salt, sugar, improver, malt, fresh yeast, egg, vanilla, cornflour + seasonal fruit topping. Glaze: orange, sugar & cinnamon.",
  },
  {
    id: 32,
    name: "Pain au chocolat",
    price: 7.5,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-a0fa41577b21.jpg", "photo-9231cd086095.jpg"],
    description: ["Chocolate wrapped in layers of buttery pastry."],
    ingredients:
      "Ingredients: 55% Valrhona dark chocolate, milk, wheat flour, whole grain wheat flour, salt, sugar, improver, malt, fresh yeast, egg.",
  },
  {
    id: 33,
    name: "Croissant",
    price: 6.5,
    category: "Pastry",
    showDeliveryLink: 1,
    images: ["photo-dcd4b9dfc843.jpg"],
    description: ["A flaky butter croissant, ready for breakfast or the coffee break."],
    ingredients: "",
  },
  {
    id: 34,
    name: "Seeded sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-d608fb2fc2e5.jpg", "photo-3d154cee5066.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "An aromatic, seedy sourdough with whole sunflower, caraway, sesame, pumpkin and poppy seeds. Great for sandwiches.",
    ],
    ingredients:
      "Ingredients: wheat flour, vitamin (folic acid), water, sea salt, poppy seed, sesame seed, flax seed, caraway seed, pumpkin seed, sunflower seed.",
    notes: ["Vegan"],
  },
  {
    id: 35,
    name: "Baguette",
    price: 6.5,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-c0ef75746cc0.jpg"],
    description: [
      "Our baguettes feature a chewy crust with a moist, white crumb. Best eaten fresh on day of purchase, and toasted thereafter.",
    ],
    ingredients:
      "Ingredients: Stoneground wheat flour, stoneground spelt flour, vitamin (folic acid), water, sea salt, fresh yeast.",
    notes: ["Vegan."],
  },
  {
    id: 36,
    name: "Fermented oat sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-b369273ed669.jpg", "photo-18b2d59bc169.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "Our fermented oat sourdough loaf is bound with oats, adding a rich custard texture and flavour to the crumb.",
    ],
    ingredients: "Ingredients: wheat flour, vitamin (folic acid), water, oats, sea salt.",
    notes: ["Vegan."],
  },
  {
    id: 37,
    name: "Sesame spelt sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-e3cd9cf92edd.jpg", "photo-cc87d4932e02.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "Super soft with a fine crumb and light crust, then covered with sesame seed.",
      "Spelt has retained its nutrition through domestication, builds less gluten and is ideal for kids.",
    ],
    ingredients:
      "Ingredients: wheat flour, spelt flour, vitamin (folic acid), sesame seeds, water, sea salt.",
    notes: ["Vegan"],
  },
  {
    id: 38,
    name: "Kūmara sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-454ffa035a87.jpg", "photo-792715a0d2f6.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "Our wholemeal kūmara sourdough undergoes a two day fermentation process. Distinguished by its earthy, open crumb and a dark crust.",
      "Made using 100% New Zealand grown kūmara. Packed with nutrients, vitamins, and antioxidants.",
    ],
    ingredients: "Ingredients: wheat flour, vitamin (folic acid), water, kūmara, sea salt.",
    notes: ["Vegan"],
  },
  {
    id: 39,
    name: "Daily Bread Gift Card",
    price: 10,
    category: "Retail",
    status: "from",
    digital: true,
    images: ["gift-card.jpg"],
    description: ["Choose an amount for a gift card delivered by email."],
    options: [
      { id: "v1", slot: 0, label: "$10", price: 10 },
      { id: "v2", slot: 1, label: "$15", price: 15 },
      { id: "v3", slot: 2, label: "$20", price: 20 },
      { id: "v4", slot: 3, label: "$30", price: 30 },
      { id: "v5", slot: 4, label: "$40", price: 40 },
      { id: "v6", slot: 5, label: "$50", price: 50 },
      { id: "v7", slot: 6, label: "$100", price: 100 },
      { id: "v8", slot: 7, label: "$150", price: 150 },
      { id: "v9", slot: 8, label: "$200", price: 200 },
    ],
  },
  {
    id: 40,
    name: "Daily Roast Blend — 200 g",
    price: 14,
    category: "Deli",
    images: ["photo-8fa64cf585a0.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole beans", price: 14 },
      { id: "v2", slot: 1, label: "Filter ground", price: 14 },
      { id: "v3", slot: 2, label: "Espresso ground", price: 14 },
    ],
    description: ["Daily Roast Blend — choose whole beans, filter ground, or espresso ground."],
  },
  {
    id: 41,
    name: "Stacker mug",
    price: 30,
    category: "Retail",
    status: "sold-out",
    images: ["photo-1dc6ee6c506a.jpg", "photo-de971bfda32d.jpg", "photo-eab530fa1c87.jpg"],
    description: ["Daily Bread stacker mug."],
  },
  {
    id: 42,
    name: "Mixed hazelnut pastry box",
    price: 54,
    category: "Pastry",
    status: "from",
    images: ["photo-f0edadf48d39.jpg", "photo-2a684d5f28f5.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Box of 6", price: 54 },
      { id: "v2", slot: 1, label: "Box of 12", price: 108 },
    ],
    description: ["Mixed hazelnut pastries, available in boxes of six or twelve."],
  },
  {
    id: 43,
    name: "Smoked rye sourdough",
    price: 13,
    category: "Bread",
    showDeliveryLink: 1,
    images: ["photo-1d565d46c89a.jpg", "photo-9f363f1f6339.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 13 },
      { id: "v2", slot: 1, label: "Sandwich slice", price: 13 },
      { id: "v3", slot: 2, label: "Toast slice", price: 13 },
    ],
    description: [
      "Smoky sourdough with a thick, burnished crust. Laced with sprouted rye berries.",
    ],
    ingredients:
      "Ingredients: wheat flour, vitamin (folic acid), rye flour, water, sprouted & smoked rye berries, sea salt.",
    notes: ["Vegan"],
  },
  {
    id: 44,
    name: "Stollen (1kg)",
    price: 65,
    category: "Christmas",
    availableUntil: christmasLastDay,
    images: ["product-stollen.webp", "product-stollen-detail.jpg", "product-stollen-sliced.jpg"],
    description: [
      "Traditional German Christmas fruit bread with marzipan, spices and rum-soaked fruit.",
      "Keep wrapped in a cool, dark place. Published shelf life is 4–6 weeks.",
    ],
    ingredients:
      "Ingredients: Wheat flour, sultanas, candied citrus peel, marzipan, butter, currants, rum, almonds, milk, sugar, egg, cinnamon, fresh yeast, sea salt, ginger, cardamom, coriander, vanilla, cloves, nutmeg.",
    notes: ["Listed ingredients include wheat, almonds, milk and egg."],
    showDeliveryLink: 1,
  },
  {
    id: 45,
    name: "100% rye sourdough",
    price: 10,
    category: "Bread",
    images: ["product-100-rye.jpg"],
    options: [
      { id: "v1", slot: 0, label: "Whole", price: 10 },
      { id: "v2", slot: 1, label: "Sandwich", price: 10 },
      { id: "v3", slot: 2, label: "Toast", price: 10 },
    ],
    description: [
      "A smaller German-style rye sourdough loaf with a tangy flavour. Daily Bread recommends slicing it thinly.",
    ],
    ingredients: "Ingredients: Rye flour, sourdough culture, water, salt.",
    notes: ["Contains gluten."],
    showDeliveryLink: 1,
  },
  {
    id: 46,
    name: "Panettone classico",
    price: 55,
    category: "Christmas",
    availableUntil: christmasLastDay,
    images: [
      "product-panettone.jpg",
      "product-panettone-detail.jpg",
      "product-panettone-sliced.jpg",
    ],
    pickupDates: ["2026-12-17", "2026-12-18", "2026-12-22", "2026-12-23", "2026-12-24"],
    description: [
      "Italian-style sourdough fruit bread with candied citrus peel and sultanas. 850 g.",
      "Box pictured is for display.",
    ],
    ingredients:
      "Ingredients: Wheat flour, sultanas, candied citrus peel, butter, sugar, water, egg yolk, sourdough (wheat flour and water), sea salt.",
  },
];
export const productsById = Object.fromEntries(products.map((product) => [product.id, product]));

// Variant identity. `id` is the permanent internal identity used for future commerce mapping.
// `slot` is the number saved in existing carts (`<productId>_<slot>`). Array order is display
// order only. Never change or reuse an `id` or `slot`; to withdraw an option, mark it
// `retired: true` so saved carts drop it instead of reinterpreting it. See VARIANT-MIGRATION.md.
export function variantsOf(product) {
  return product.options ?? [{ id: "v1", slot: 0, label: "", price: product.price }];
}

export function listedVariants(product) {
  return variantsOf(product).filter((variant) => !variant.retired);
}

export function variantBySlot(product, slot) {
  return variantsOf(product).find((variant) => variant.slot === slot);
}

export function variantById(product, id) {
  return variantsOf(product).find((variant) => variant.id === id);
}

export const collections = {
  shop: "All",
  "shop-sourdough": "Sourdough",
  "shop-pastry": "Pastry",
  "shop-boxes": "Boxes & gifts",
  "shop-bread": "Bread",
  "shop-christmas": "Christmas",
  "shop-drinks": "Drinks",
  "shop-deli": "Deli",
  "shop-retail": "Retail",
};
