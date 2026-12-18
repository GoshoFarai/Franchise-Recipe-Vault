import { DEFAULT_FOOD_SAFETY, ImportIngredient, ImportRecipeDraft } from "./pastaChartImport";

const makeIng = (
  prefix: string,
  idx: number,
  name: string,
  quantity: number,
  unit: string,
  type: "raw" | "batch_recipe" = "raw"
): ImportIngredient => ({
  id: `${prefix}-ing-${idx}`,
  name,
  quantity,
  unit,
  type,
});

const makeDraft = (
  slug: string,
  name: string,
  station_assignment: string,
  description: string,
  ingredients: Array<[string, number, string, ("raw" | "batch_recipe")?]>,
  steps: string[],
  tags: string[],
  allergens: string[]
): ImportRecipeDraft => ({
  draftId: `delforno-light-${slug}`,
  selected: true,
  name,
  description,
  base_yield_quantity: 1,
  base_yield_unit: "order",
  station_assignment,
  food_safety_metadata: { ...DEFAULT_FOOD_SAFETY },
  ingredients: ingredients.map(([n, q, u, t], i) => makeIng(slug, i, n, q, u, t || "raw")),
  steps,
  tags,
  allergens,
  type: "menu",
});

/**
 * All 33 Del Forno Wall Assembly May 2026 — LIGHT MEALS / KIDDIES MEAL / SIDES recipes.
 * Station assigned per cooking method: Grill, Sauté, Fryer, Pizza (Panuozzos), Prep.
 * Cup legend: LC = 250 ml cup, MC = 80 ml cup, SC = 60 ml cup.
 */
export const DEL_FORNO_LIGHT_MEALS_MAY_2026: ImportRecipeDraft[] = [
  // --- LIGHT MEALS: BURGERS & ROLLS ---
  makeDraft(
    "lady-marmalade",
    "Lady Marmalade",
    "Grill",
    "Burger with halloumi fingers, bacon marmalade & chips.",
    [
      ["Mayo (bottom roll)", 20, "ml"],
      ["Lettuce leaves", 10, "g"],
      ["Burger patty", 150, "g"],
      ["Halloumi fingers", 1, "port"],
      ["Bacon marmalade", 60, "g", "batch_recipe"],
      ["Tomato slice", 1, "slice"],
      ["Onion rings", 3, "rings"],
      ["Mayo (top roll)", 20, "ml"],
      ["Chips", 150, "g"],
    ],
    [
      "Bottom roll: spread mayo (20ml), then layer lettuce leaves (10g), burger patty (150g), halloumi fingers (1 port), bacon marmalade (60g), tomato slice (1), and onion rings (3).",
      "Top roll: spread mayo (20ml) and close burger.",
      "Serve with chips (150g).",
    ],
    ["Light Meal", "Burger", "Beef", "Pork", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "nacho-burger",
    "Nacho Burger",
    "Grill",
    "Chicken or Beef option (110g chicken / 150g beef). Served with chips.",
    [
      ["Guacamole", 0.5, "avo", "batch_recipe"],
      ["Chicken or Beef patty", 150, "g (110g chic / 150g beef)"],
      ["Cheese slice", 1, "slice"],
      ["Nachos", 1, "port"],
      ["Hot honey sauce", 30, "ml", "batch_recipe"],
      ["Sour cream (top roll)", 1, "to cover"],
      ["Chips", 150, "g"],
    ],
    [
      "Bottom roll: spread guacamole (½ avo), then layer chicken (110g) or beef patty (150g), cheese slice (1), nachos (1 port), and hot honey sauce (30ml).",
      "Top roll: spread sour cream to cover and close burger.",
      "Serve with chips (150g).",
    ],
    ["Light Meal", "Burger", "Spicy", "Main Course"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "supremo-burger",
    "Supremo Burger",
    "Grill",
    "Classic beef patty burger with Dijon mayo, gherkin & red onion.",
    [
      ["Dijon mayo (bottom roll)", 20, "ml", "batch_recipe"],
      ["Burger patty", 150, "g"],
      ["Gherkin slice", 3, "slices"],
      ["Red onion ring", 3, "rings"],
      ["Dijon mayo (top roll)", 20, "ml", "batch_recipe"],
      ["Tomato slice", 1, "slice"],
    ],
    [
      "Bottom roll: spread Dijon mayo (20ml), then layer burger patty (150g), gherkin slices (3), and red onion rings (3).",
      "Top roll: spread Dijon mayo (20ml), add tomato slice (1), and close burger.",
    ],
    ["Light Meal", "Burger", "Beef", "Main Course"],
    ["gluten", "eggs"]
  ),
  makeDraft(
    "steak-roll",
    "Steak Roll",
    "Grill",
    "Grill onion slices and balsamic glaze on flat top. Served on ciabatta roll.",
    [
      ["Mayo (bottom ciabatta)", 20, "ml"],
      ["Rocket", 3, "leaves (2–3)"],
      ["Tomato slice", 3, "slices (2–3)"],
      ["Sirloin (sliced)", 200, "g"],
      ["Roasted peppers", 1, "port"],
      ["Onion slices", 1, "SC (60ml cup)"],
      ["Balsamic glaze", 15, "ml (3×5ml)", "batch_recipe"],
      ["Mayo (top ciabatta)", 20, "ml"],
    ],
    [
      "Bottom ciabatta roll: spread mayo (20ml), layer rocket (2–3), tomato slices (2–3), sliced sirloin (200g), and roasted peppers (1 port).",
      "Grill onion slices (1 SC / 60ml) and balsamic glaze (3x 5ml) on flat top, then add to roll.",
      "Top ciabatta roll: spread mayo (20ml) and close roll.",
    ],
    ["Light Meal", "Roll", "Beef", "Main Course"],
    ["gluten", "eggs"]
  ),
  makeDraft(
    "supremo-cheese-bacon",
    "Supremo Cheese Bacon",
    "Grill",
    "Melt cheddar over patty in s/s bowl for 20 seconds.",
    [
      ["Dijon mayo (bottom roll)", 20, "ml", "batch_recipe"],
      ["Burger patty", 150, "g"],
      ["Cheddar", 40, "g"],
      ["Bacon streaky", 45, "g"],
      ["Gherkin slice", 3, "slices"],
      ["Red onion ring", 3, "rings"],
      ["Dijon mayo (top roll)", 20, "ml", "batch_recipe"],
      ["Tomato slice", 1, "slice"],
    ],
    [
      "Bottom roll: spread Dijon mayo (20ml).",
      "Top burger patty (150g) with cheddar (40g) and cover with s/s bowl for 20 seconds to melt.",
      "Layer patty, streaky bacon (45g), gherkin slices (3), and red onion rings (3).",
      "Top roll: spread Dijon mayo (20ml), add tomato slice (1), and close burger.",
    ],
    ["Light Meal", "Burger", "Beef", "Pork", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "guac-n-roll",
    "Guac N' Roll",
    "Grill",
    "Beef or Chicken option. Garnish and serve with chips.",
    [
      ["Mayo", 20, "ml"],
      ["Guacamole", 1, "port", "batch_recipe"],
      ["Beef or Chicken patty", 1, "port"],
      ["Cheese slice", 1, "slice"],
      ["Streaky bacon", 45, "g"],
      ["Red onion slices", 3, "slices"],
      ["Tomato slice", 1, "slice"],
      ["Gherkins", 3, "slices"],
      ["Herb mayo (top roll)", 20, "ml", "batch_recipe"],
      ["Garnish", 1, "portion"],
      ["Chips", 150, "g"],
    ],
    [
      "Bottom roll: spread mayo (20ml) and guacamole (1 port).",
      "Layer beef or chicken patty, cheese slice (1), streaky bacon (45g), red onion slices (3), tomato slice (1), and gherkins (3).",
      "Top roll: spread herb mayo (20ml) and close burger.",
      "Add garnish (1) and serve with chips (150g).",
    ],
    ["Light Meal", "Burger", "Pork", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "trinchado",
    "Trinchado",
    "Sauté",
    "Rump cubes (200g/300g) OR Chicken fillets (2x 110g). Served in pizza basket with chips.",
    [
      ["Sunflower oil", 15, "ml"],
      ["Butter", 2, "tsp"],
      ["Rump cubes (or 2x110g chicken)", 200, "g (200g/300g)"],
      ["Onion cubes", 1, "MC (80ml cup)"],
      ["Garlic", 5, "ml"],
      ["Prego sauce", 1, "MC (80ml cup)", "batch_recipe"],
      ["Cream", 1, "SC (60ml cup)"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Chips", 150, "g"],
    ],
    [
      "Sear rump cubes (200g/300g) OR chicken fillets (2x 110g) in sunflower oil (15ml) and butter (2 tsp).",
      "Add onion cubes (1 MC / 80ml) and garlic (5ml).",
      "Add Prego sauce (1 MC / 80ml) and simmer.",
      "Add cream (1 SC / 60ml) and pasta sauce (1 LC / 250ml) until rich and combined.",
      "Serve in pizza basket with chips (150g).",
    ],
    ["Light Meal", "Trinchado", "Beef", "Main Course", "Spicy"],
    ["dairy"]
  ),
  makeDraft(
    "pregos",
    "Pregos",
    "Grill",
    "Sirloin steak (200g) OR chicken fillet (110g). Add prego sauce on both half rolls (2x 20ml).",
    [
      ["Sunflower oil", 10, "ml"],
      ["Sirloin steak (or 110g chic fillet)", 200, "g"],
      ["Onion slice", 10, "slices"],
      ["Prego sauce (pan)", 30, "ml", "batch_recipe"],
      ["Prego sauce (rolls)", 40, "ml (2×20ml)", "batch_recipe"],
    ],
    [
      "Cook sirloin steak (200g) OR chicken fillet (110g) with sunflower oil (10ml), onion slices (10), and Prego sauce (30ml).",
      "Spread Prego sauce on both half rolls (2x 20ml) and assemble.",
    ],
    ["Light Meal", "Roll", "Spicy", "Main Course"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "chilli-cheese-burger",
    "Chilli Cheese Burger",
    "Grill",
    "Coat whole assembled double burger in egg then crumb twice, then deep fry. Cut burger in half and pour warm sauce down the middle.",
    [
      ["Mayonnaise (bottom roll)", 20, "ml"],
      ["Burger patty", 300, "g (2×150g)"],
      ["Cheese slice", 2, "slices (1 per patty)"],
      ["Red onion ring", 3, "rings"],
      ["Tomato slice", 1, "slice"],
      ["Gherkin slice", 3, "slices"],
      ["Mayonnaise (top roll)", 20, "ml"],
      ["Egg", 1, "egg"],
      ["Crumb", 2, "LC (250ml cup)"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Mozzarella", 40, "g"],
      ["Jalapeno", 20, "g"],
      ["Fresh chillies", 2.5, "ml (1×2.5ml)"],
    ],
    [
      "Bottom roll: mayo (20ml), burger patty (150g) + cheese slice (1), repeat with second patty + cheese slice, red onion rings (3), tomato slice (1), gherkin slices (3). Top roll: mayo (20ml).",
      "Coat whole burger in egg (1), then crumb (2x LC / 250ml each). Repeat process twice, then deep fry.",
      "Warm white sauce (1 LC / 250ml), mozzarella (40g), jalapeno (20g), and fresh chillies (1x 2.5ml) in a pan to make a sauce.",
      "Note: Cut burger in half and pour sauce down the middle.",
    ],
    ["Light Meal", "Burger", "Beef", "Fried", "Spicy", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "grilled-chic-burger",
    "Grilled Chic Burger",
    "Grill",
    "Lemon-basted grilled chicken fillet burger with mayo, lettuce & cheese.",
    [
      ["Sunflower oil", 15, "ml"],
      ["Chicken fillet", 110, "g"],
      ["Lemon basting", 20, "ml", "batch_recipe"],
      ["Mayo (both half rolls)", 40, "ml (2×20ml)"],
      ["Tomato slice", 1, "slice"],
      ["Lettuce", 1, "to cover"],
      ["Cheese slice", 1, "slice"],
    ],
    [
      "Grill chicken fillet (110g) with sunflower oil (15ml) and lemon basting (20ml).",
      "Spread mayo on both half rolls (2x 20ml).",
      "Layer tomato slice (1), lettuce to cover, chicken fillet, and cheese slice on top of fillet.",
    ],
    ["Light Meal", "Burger", "Chicken", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "fried-chic-burger",
    "Fried Chic Burger",
    "Fryer",
    "Breaded chicken fillet assembled identically to Grilled Chic Burger.",
    [
      ["Breaded fillet", 1, "fillet"],
      ["Mayo (both half rolls)", 40, "ml (2×20ml)"],
      ["Tomato slice", 1, "slice"],
      ["Lettuce", 1, "to cover"],
      ["Cheese slice", 1, "slice"],
    ],
    [
      "Deep fry breaded chicken fillet (1) until golden and cooked through.",
      "Spread mayo on both half rolls (2x 20ml).",
      "Layer tomato slice (1), lettuce to cover, fried fillet, and cheese slice on top of fillet.",
    ],
    ["Light Meal", "Burger", "Chicken", "Fried", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "golden-veggie-burger",
    "Golden Veggie Burger",
    "Grill",
    "Golden veggie patty with tzatziki on both rolls.",
    [
      ["Lettuce", 1, "to cover"],
      ["Tzatziki (bottom roll)", 20, "g", "batch_recipe"],
      ["Golden Veg patty", 1, "patty"],
      ["Tomato slice", 1, "slice"],
      ["Red onion ring", 3, "rings"],
      ["Tzatziki (top roll)", 20, "g", "batch_recipe"],
    ],
    [
      "Bottom roll: layer lettuce.",
      "Add tzatziki (20g), golden veg patty (1), tomato slice (1), and red onion rings (3).",
      "Top roll: spread tzatziki (20g) and close burger.",
    ],
    ["Light Meal", "Burger", "Vegetarian", "Main Course"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "pepper-mushroom-burger",
    "Pepper Mushroom Burger",
    "Grill",
    "BBQ-basted patty topped with melted mozzarella, mushrooms & pepper sauce.",
    [
      ["Sticky BBQ sauce", 5, "ml", "batch_recipe"],
      ["Burger patty, basted", 150, "g"],
      ["Mozzarella, melted", 40, "g"],
      ["Red onion ring", 3, "rings"],
      ["Tomato slice", 1, "slice"],
      ["Mushroom", 1, "MC (80ml cup)"],
      ["Pepper sauce", 60, "ml (1×60ml)", "batch_recipe"],
    ],
    [
      "Bottom roll: spread sticky BBQ sauce (5ml).",
      "Layer basted burger patty (150g), melted mozzarella (40g), red onion rings (3), tomato slice (1), mushroom (1 MC / 80ml), and pepper sauce (60ml).",
      "Close with top roll.",
    ],
    ["Light Meal", "Burger", "Beef", "Main Course"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "ala-del-forno-burger",
    "Ala Del Forno",
    "Grill",
    "Signature Del Forno burger with Ala Del Forno sauce.",
    [
      ["Mayo (bottom roll)", 20, "ml"],
      ["Burger patty", 150, "g"],
      ["Tomato slice", 1, "slice"],
      ["Red onion ring", 3, "rings"],
      ["Ala Del Forno sauce", 0.5, "port", "batch_recipe"],
      ["Mayo (top roll)", 20, "ml"],
    ],
    [
      "Bottom roll: spread mayo (20ml), layer burger patty (150g), tomato slice (1), and red onion rings (3).",
      "Add Ala Del Forno sauce (½ port).",
      "Top roll: spread mayo (20ml) and close burger.",
    ],
    ["Light Meal", "Burger", "Beef", "Main Course"],
    ["gluten", "eggs"]
  ),
  makeDraft(
    "chicken-liver-trinchado",
    "Chicken Liver Trinchado",
    "Sauté",
    "Serve in pizza basket with chips (150g).",
    [
      ["Sunflower oil", 15, "ml"],
      ["Livers starter", 200, "g"],
      ["Garlic butter", 2, "tsp", "batch_recipe"],
      ["Onion cube", 1, "SC (60ml cup)"],
      ["Prego sauce", 1, "SC (60ml cup)", "batch_recipe"],
      ["White sauce", 1, "SC (60ml cup)", "batch_recipe"],
      ["Chips", 150, "g"],
    ],
    [
      "Cook livers starter (200g) in sunflower oil (15ml).",
      "Add garlic butter (2 tsp) and cubed onion (1 SC / 60ml).",
      "Add Prego sauce (1 SC / 60ml) and white sauce (1 SC / 60ml) and simmer.",
      "Serve in pizza basket with chips (150g).",
    ],
    ["Light Meal", "Trinchado", "Poultry", "Spicy", "Main Course"],
    ["dairy"]
  ),
  makeDraft(
    "chourico-trinchado",
    "Chourico Trinchado",
    "Sauté",
    "Serve in pizza basket with chips (150g).",
    [
      ["Garlic butter", 30, "ml (2×15ml)", "batch_recipe"],
      ["Crushed garlic", 1.25, "ml"],
      ["Chourico", 2, "port"],
      ["Sundried tomatoes", 1, "port"],
      ["Olives pitted", 1, "SC (60ml cup)"],
      ["Pasta sauce", 330, "ml (1 MC 80ml + 1 LC 250ml)", "batch_recipe"],
      ["Salt", 1, "pinch"],
      ["Cream", 15, "ml (1×15ml)"],
      ["Chips", 150, "g"],
    ],
    [
      "Sauté garlic butter (2x 15ml), crushed garlic (1.25ml), and chourico (2 port).",
      "Add sundried tomatoes (1 port) and pitted olives (1 SC / 60ml).",
      "Add pasta sauce (1 MC / 80ml + 1 LC / 250ml), pinch of salt, and cream (1x 15ml).",
      "Serve in pizza basket with chips (150g).",
    ],
    ["Light Meal", "Trinchado", "Pork", "Spicy", "Main Course"],
    ["dairy"]
  ),

  // --- LIGHT MEALS: PANUOZZOS & SCHNITZELS ---
  makeDraft(
    "chicken-pepperoni-panuozzo",
    "Chicken Pepperoni Panuozzo",
    "Pizza",
    "Pizza Preps: Melt mozzarella in pan (other half of 80g pizza portion goes on dough). Cook pepperoni on flat top, then add to pan. Pour into dough and garnish with parmesan.",
    [
      ["Dough", 1, "Med"],
      ["Chicken fillet (fried)", 110, "g"],
      ["Garlic butter", 30, "ml (2×15ml)", "batch_recipe"],
      ["Crushed garlic", 1.25, "ml (1×1.25ml)"],
      ["Onion cubed", 15, "ml (1×15ml)"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Chilli flakes", 1, "pinch"],
      ["S&P", 1, "pinch"],
      ["Sugar", 1.25, "ml"],
      ["Pepperoni", 1, "port"],
      ["Mozzarella", 40, "g (half 80g)"],
    ],
    [
      "Prep 1 Med pizza dough and fried chicken fillet (110g).",
      "In pan, sauté garlic butter (2x 15ml), crushed garlic (1x 1.25ml), and cubed onion (1x 15ml).",
      "Add pasta sauce (1 LC / 250ml), chilli flakes (pinch), S&P (pinch), and sugar (1.25ml).",
      "Cook pepperoni (1 port) on flat top, then add to pan.",
      "Melt mozzarella (half 80g) in pan; other half stays on the dough.",
      "Pour mixture into dough and garnish with parmesan.",
    ],
    ["Light Meal", "Panuozzo", "Pizza", "Chicken", "Oven Baked", "Spicy", "Main Course"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "schnitzel-primavera",
    "Schnitzel Primavera",
    "Fryer",
    "Stacked double breaded chicken schnitzel with crispy bacon, herb mayo, rocket, cherry tomatoes & guacamole. Served with chips.",
    [
      ["Breaded fillet", 2, "fillets"],
      ["Chicken crumbs", 30, "g"],
      ["Herb mayo (middle)", 15, "ml", "batch_recipe"],
      ["Bacon streaky, crispy", 45, "g"],
      ["Cheese slice", 1, "slice"],
      ["Herb mayo (top)", 15, "ml", "batch_recipe"],
      ["Rocket", 3, "leaves"],
      ["Cherry tomato, halves", 6, "halves"],
      ["Guacamole (6cm)", 50, "g", "batch_recipe"],
      ["Garnish", 1, "portion"],
      ["Chips", 150, "g"],
    ],
    [
      "Coat breaded fillets (2) in chicken crumbs (30g) and fry until golden.",
      "Place herb mayo (15ml), crispy streaky bacon (45g), and cheese slice (1) between the 2 fillets.",
      "Top with herb mayo (15ml), rocket (3), and cherry tomato halves (6).",
      "Finish with guacamole (50g / 6cm).",
      "Add garnish (1) and serve with chips (150g).",
    ],
    ["Light Meal", "Schnitzel", "Chicken", "Pork", "Fried", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "chicken-schnitzel",
    "Chicken Schnitzel",
    "Fryer",
    "Double breaded chicken schnitzel with mushroom-onion sauce, cheese slice, parsley & feta. Served with chips.",
    [
      ["Breaded fillet", 2, "fillets"],
      ["Chicken crumbs", 30, "g"],
      ["Garlic butter", 2, "tsp", "batch_recipe"],
      ["Onion, slices", 20, "g"],
      ["Brown mushroom", 50, "g"],
      ["S&P mix", 1, "pinch"],
      ["Cheese slice", 1, "slice"],
      ["Parsley, chopped", 1, "pinch"],
      ["Feta pizza", 3, "cubes (2–3)"],
      ["Garnish", 1, "portion"],
      ["Chips", 150, "g"],
    ],
    [
      "Coat breaded fillets (2) in chicken crumbs (30g) and fry until golden.",
      "In pan, sauté garlic butter (2 tsp), sliced onion (20g), brown mushroom (50g), and S&P mix (pinch).",
      "Place cheese slice (1) between the 2 fillets.",
      "Assemble and sprinkle with chopped parsley (pinch) and feta (2–3).",
      "Add garnish (1) and serve with chips (150g).",
    ],
    ["Light Meal", "Schnitzel", "Chicken", "Fried", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "meatball-panuozzo",
    "Meatball Panuozzo",
    "Pizza",
    "Pizza Preps: Prep meatballs as per Polpette. Melt mozzarella in pan (other half of 80g pizza portion goes on dough). Pour into dough and garnish with parmesan.",
    [
      ["Dough", 1, "Med"],
      ["Meatballs (Polpette)", 1, "port", "batch_recipe"],
      ["Garlic butter", 30, "ml (2×15ml)", "batch_recipe"],
      ["Onion cubed", 15, "ml (1×15ml)"],
      ["Crushed garlic", 1.25, "ml (1×1.25ml)"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["S&P", 1, "pinch"],
      ["Sugar", 2.5, "ml (1×2.5ml)"],
      ["Mozzarella", 40, "g (half 80g)"],
      ["Parmesan", 30, "ml (2×15ml)"],
    ],
    [
      "Prep 1 Med dough and meatballs (1 port — prep as per Polpette).",
      "In pan, sauté garlic butter (2x 15ml), cubed onion (1x 15ml), and crushed garlic (1x 1.25ml).",
      "Add pasta sauce (1 LC / 250ml), S&P (pinch), and sugar (1x 2.5ml).",
      "Melt mozzarella (half 80g) in pan; other half stays on the dough.",
      "Pour into dough and garnish with parmesan (2x 15ml).",
    ],
    ["Light Meal", "Panuozzo", "Pizza", "Beef", "Oven Baked", "Main Course"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "vegetarian-panuozzo",
    "Vegetarian Panuozzo",
    "Pizza",
    "Pizza Preps: Garnish with parsley and parmesan.",
    [
      ["Dough", 1, "Med"],
      ["Roasted veg", 200, "g", "batch_recipe"],
      ["Pasta sauce", 1, "MC (80ml cup)", "batch_recipe"],
      ["Sugar", 2.5, "ml (1×2.5ml)"],
      ["Mozzarella", 0.5, "port"],
      ["Feta", 2, "cubes"],
    ],
    [
      "Prep 1 Med dough with roasted veg (200g), pasta sauce (1 MC / 80ml), and sugar (1x 2.5ml).",
      "Top with mozzarella (½ port).",
      "Add feta (2 cubes) and bake.",
      "Garnish with parsley and parmesan.",
    ],
    ["Light Meal", "Panuozzo", "Pizza", "Vegetarian", "Oven Baked", "Main Course"],
    ["gluten", "dairy"]
  ),

  // --- KIDDIES MEALS ---
  makeDraft(
    "kiddies-spaghetti-bolognaise",
    "Spaghetti Bolognaise (Kiddies)",
    "Sauté",
    "Kiddies Meal portion.",
    [
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Mince", 1, "s/server", "batch_recipe"],
      ["Pasta", 125, "g"],
    ],
    [
      "Heat pasta sauce (1 LC / 250ml), mince (1 s/server), and pasta (125g) together until hot.",
    ],
    ["Kiddies Meal", "Pasta", "Beef"],
    ["gluten"]
  ),
  makeDraft(
    "kiddies-mac-cheese",
    "Mac Cheese (Kiddies)",
    "Sauté",
    "Kiddies Meal portion.",
    [
      ["Mac pasta", 180, "g"],
      ["White sauce", 1, "MC (80ml cup)", "batch_recipe"],
      ["Cheddar", 40, "g"],
    ],
    [
      "Remove lid from mac pasta (180g) and microwave.",
      "Put white sauce (1 MC / 80ml) and defrosted pasta in pan and heat through.",
      "Remove pan from heat and add cheddar (40g).",
    ],
    ["Kiddies Meal", "Pasta", "Vegetarian"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "kiddies-mac-bolognaise",
    "Mac Bolognaise (Kiddies)",
    "Sauté",
    "Kiddies Meal portion.",
    [
      ["Mac pasta", 180, "g"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Mince", 1, "s/server", "batch_recipe"],
    ],
    [
      "Remove lid from mac pasta (180g) and microwave.",
      "Put pasta sauce (1 LC / 250ml), mince (1 s/server), and defrosted pasta in pan and heat through.",
    ],
    ["Kiddies Meal", "Pasta", "Beef"],
    ["gluten"]
  ),
  makeDraft(
    "kiddies-chic-strips",
    "Chic Strips (Kiddies)",
    "Fryer",
    "Kiddies Meal — serve with chips (150g) or Finger salad.",
    [
      ["Chicken fillet, breaded", 110, "g"],
      ["Chips (or Finger salad)", 150, "g"],
    ],
    [
      "Fry breaded chicken fillet (110g) and cut into strips.",
      "Serve with chips (150g) or finger salad.",
    ],
    ["Kiddies Meal", "Chicken", "Fried"],
    ["gluten"]
  ),
  makeDraft(
    "kiddies-chic-burger",
    "Chic Burger (Kiddies)",
    "Grill",
    "Kiddies Meal mini chicken burger.",
    [
      ["Chicken fillet", 110, "g"],
      ["Mayo", 15, "ml"],
      ["Tomato sauce", 15, "ml"],
    ],
    [
      "Cook chicken fillet (110g).",
      "Spread mayo (15ml) on roll.",
      "Top with tomato sauce (15ml) and close.",
    ],
    ["Kiddies Meal", "Burger", "Chicken"],
    ["gluten", "eggs"]
  ),
  makeDraft(
    "kiddies-sticky-wings",
    "Sticky Wings (Kiddies)",
    "Fryer",
    "Kiddies Meal — 7 buffalo wings tossed in sticky BBQ sauce with chips.",
    [
      ["Buffalo wings (7)", 250, "g"],
      ["Chicken spice", 2.5, "ml"],
      ["Sticky BBQ sauce", 30, "ml (2×15ml)", "batch_recipe"],
      ["Garnish", 1, "portion"],
      ["Chips", 150, "g"],
    ],
    [
      "Cook buffalo wings (7 / 250g) and season with chicken spice (2.5ml).",
      "Toss in sticky BBQ sauce (2x 15ml).",
      "Garnish (1) and serve with chips (150g).",
    ],
    ["Kiddies Meal", "Chicken", "Fried"],
    ["gluten", "soy"]
  ),

  // --- MEAL ACCOMPANIMENTS (SIDES) ---
  makeDraft(
    "roasted-veggies",
    "Roasted Veggies",
    "Prep",
    "Meal accompaniment — seasoned roasted cut vegetables.",
    [
      ["Cooking oil", 30, "ml (2×15ml)"],
      ["Cut veg", 200, "g"],
      ["Oreganum", 5, "ml (1×5ml)"],
      ["Thyme", 2.5, "ml (1×2.5ml)"],
      ["Lemon juice", 15, "ml (1×15ml)"],
      ["Crushed garlic", 5, "ml (1×5ml)"],
      ["S&P", 1, "pinch"],
    ],
    [
      "Toss cut veg (200g) with cooking oil (2x 15ml), oreganum (1x 5ml), thyme (1x 2.5ml), lemon juice (1x 15ml), crushed garlic (1x 5ml), and S&P (pinch).",
      "Roast until tender and lightly charred.",
    ],
    ["Side", "Vegetarian"],
    []
  ),
  makeDraft(
    "rice-cooked",
    "Rice Cooked",
    "Prep",
    "Meal accompaniment — quick reheat rice portion.",
    [
      ["Rice", 200, "g"],
    ],
    [
      "Remove lid.",
      "Microwave rice (200g) for 90 seconds.",
      "Stir and serve.",
    ],
    ["Side", "Vegetarian"],
    []
  ),
  makeDraft(
    "creamy-spinach-side",
    "Creamy Spinach (Side)",
    "Sauté",
    "Meal accompaniment — creamy spinach side dish.",
    [
      ["Creamy spinach", 160, "g (2×80g)", "batch_recipe"],
      ["Cream", 1, "SC (60ml cup)"],
      ["Tastomat", 5, "ml"],
    ],
    [
      "Heat creamy spinach (2x 80g), cream (1 SC / 60ml), and Tastomat (5ml) in pan until hot and smooth.",
    ],
    ["Side", "Vegetarian"],
    ["dairy"]
  ),
  makeDraft(
    "fries-rustic-potato-wedges",
    "Fries / Rustic Potato Wedges",
    "Fryer",
    "180° Temp for Chip Fryer. No blanching. Don't fiddle with temperature. Fry for 2.5 minutes.",
    [
      ["Chips / Rustic potato wedges", 150, "g"],
    ],
    [
      "Set chip fryer temp to 180°. Do not blanch and do not fiddle with temperature.",
      "Fry chips / rustic potato wedges (150g) for 2.5 minutes until golden and crisp.",
    ],
    ["Side", "Fried", "Vegetarian"],
    []
  ),
  makeDraft(
    "mash-potatoes",
    "Mash Potatoes",
    "Sauté",
    "Meal accompaniment — garlic butter & cream smashed potatoes.",
    [
      ["Garlic butter", 2, "tsp", "batch_recipe"],
      ["Cream", 1, "MC (80ml cup)"],
      ["S&P mix", 1, "pinch"],
      ["Potato cubes", 250, "g"],
    ],
    [
      "Heat garlic butter (2 tsp), cream (1 MC / 80ml), and S&P mix (pinch) in pan.",
      "Add potato cubes (250g) and smash until smooth and hot.",
    ],
    ["Side", "Vegetarian"],
    ["dairy"]
  ),
  makeDraft(
    "butternut-sweet-potato",
    "Butternut & Sweet Potato",
    "Sauté",
    "Meal accompaniment — butter-glazed roasted butternut & sweet potato.",
    [
      ["Butter", 1, "tsp"],
      ["Butternut roasted", 100, "g (1×100g)", "batch_recipe"],
      ["Sweet potato", 100, "g (1×100g)", "batch_recipe"],
      ["Veg spice", 5, "ml"],
    ],
    [
      "Heat butter (1 tsp), roasted butternut (1x 100g), sweet potato (1x 100g), and veg spice (5ml) in pan until heated through.",
    ],
    ["Side", "Vegetarian"],
    ["dairy"]
  ),
];
