export interface ImportIngredient {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  type: "raw" | "batch_recipe";
  batchFraction?: number;
  linkedBatchId?: string;
}

export interface ImportRecipeDraft {
  draftId: string;
  selected: boolean;
  name: string;
  description: string;
  base_yield_quantity: number;
  base_yield_unit: string;
  station_assignment: string;
  food_safety_metadata: {
    min_temp: number;
    hold_time: number;
    hold_time_minutes: number;
    temp_unit?: "C" | "F";
  };
  ingredients: ImportIngredient[];
  steps: string[];
  tags: string[];
  allergens: string[];
  type: "menu" | "batch";
}

export const CUP_MEASURE_LEGEND = [
  { code: "LC", label: "250 ml cup" },
  { code: "MC", label: "80 ml cup" },
  { code: "SC", label: "60 ml cup" },
] as const;

export const DEFAULT_FOOD_SAFETY = {
  min_temp: 74,
  temp_unit: "C" as const,
  hold_time: 0,
  hold_time_minutes: 15,
};

export interface ExistingBatchRecipeLike {
  id: string;
  name: string;
  type?: "menu" | "batch";
  batchYield?: number;
  batchYieldUnit?: string;
}

const cupUnitToMl = (unit: string, qty: number): number | null => {
  const u = unit.toLowerCase();
  if (u.includes("1 lc + 1 sc") || u.includes("lc,sc")) return 310 * qty;
  if (u.includes("lc") && u.includes("250")) return 250 * qty;
  if (u.includes("mc") && u.includes("80")) return 80 * qty;
  if (u.includes("sc") && u.includes("60")) return 60 * qty;
  if (u.startsWith("lc")) return 250 * qty;
  if (u.startsWith("mc")) return 80 * qty;
  if (u.startsWith("sc")) return 60 * qty;
  if (u.startsWith("ml")) return qty;
  if (u === "l" || u.startsWith("l ")) return qty * 1000;
  if (u === "g" || u.startsWith("g ")) return qty;
  if (u === "kg" || u.startsWith("kg ")) return qty * 1000;
  if (u.startsWith("tsp")) return qty * 5;
  return null;
};

const normalizeName = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function hasCupMeasureUnits(ingredients: Array<{ unit: string }>): boolean {
  return ingredients.some((ing) => /\b(LC|MC|SC)\b/i.test(ing.unit));
}

/**
 * Matches ingredients marked as `batch_recipe` against existing Firestore batch recipes
 * by exact or close normalized name, preserving `type: 'batch_recipe'` even when not yet matched.
 */
export function linkIngredientsToBatchRecipes(
  ingredients: ImportIngredient[],
  existingBatches: ExistingBatchRecipeLike[]
): ImportIngredient[] {
  const batchPool = existingBatches.filter((r) => r.type === "batch");
  return ingredients.map((ing) => {
    if (ing.type !== "batch_recipe") return ing;
    const target = normalizeName(ing.name);
    const match = batchPool.find((b) => {
      const bn = normalizeName(b.name);
      return bn === target || bn.includes(target) || target.includes(bn);
    });
    if (!match) {
      return { ...ing, linkedBatchId: undefined, batchFraction: undefined };
    }
    const usedNorm = cupUnitToMl(ing.unit, ing.quantity);
    const bYield = match.batchYield && match.batchYield > 0 ? match.batchYield : 1000;
    const bUnit = (match.batchYieldUnit || "ml").toLowerCase();
    const batchNorm = bUnit === "l" || bUnit === "kg" ? bYield * 1000 : bYield;
    const fraction = usedNorm && batchNorm > 0 ? usedNorm / batchNorm : undefined;
    return {
      ...ing,
      id: match.id,
      linkedBatchId: match.id,
      batchFraction: fraction,
    };
  });
}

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
  description: string,
  ingredients: Array<[string, number, string, ("raw" | "batch_recipe")?]>,
  steps: string[],
  tags: string[],
  allergens: string[]
): ImportRecipeDraft => ({
  draftId: `delforno-pasta-${slug}`,
  selected: true,
  name,
  description,
  base_yield_quantity: 1,
  base_yield_unit: "order",
  station_assignment: "Sauté",
  food_safety_metadata: { ...DEFAULT_FOOD_SAFETY },
  ingredients: ingredients.map(([n, q, u, t], i) => makeIng(slug, i, n, q, u, t || "raw")),
  steps,
  tags,
  allergens,
  type: "menu",
});

/**
 * All 24 Del Forno Wall Assembly May 2026 — PASTA / PASTAS recipes.
 * Station: Sauté (pasta line).
 * Cup legend: LC = 250 ml cup, MC = 80 ml cup, SC = 60 ml cup.
 */
export const DEL_FORNO_PASTA_MAY_2026: ImportRecipeDraft[] = [
  makeDraft(
    "chicken-zucchini",
    "Chicken Zucchini",
    "Vegetarian option: remove chicken and add 2x LC (250ml cup) baby marrow.",
    [
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Chicken strips", 150, "g"],
      ["Baby marrow", 1, "LC (250ml cup)"],
      ["Sundried tomatoes", 20, "g"],
      ["Cherry tomatoes", 6, "halves (½'s)"],
      ["Olive oil", 15, "ml"],
      ["Chilli sauce", 7.5, "ml", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2 tsp) and chicken strips (150g).",
      "Add baby marrow (1 LC / 250ml), sundried tomatoes (20g), cherry tomatoes (6 halves), olive oil (15ml), and chilli sauce (7.5ml).",
      "Toss in pasta (250g) until heated through and coated. Note: For vegetarian option, remove chicken and add 2x LC (250ml cup) baby marrow.",
    ],
    ["Pasta", "Main Course", "Chicken", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "arrabiata",
    "Arrabiata",
    "Spicy tomato & olive pasta from the Del Forno May 2026 wall chart.",
    [
      ["Pasta sauce", 2, "LC (250ml cup)", "batch_recipe"],
      ["Chilli sauce", 15, "ml", "batch_recipe"],
      ["Olives pitted", 1, "MC (80ml cup)"],
      ["Pasta", 250, "g"],
    ],
    [
      "Heat pasta sauce (2x LC / 250ml each), chilli sauce (15ml), and pitted olives (1 MC / 80ml) in pan.",
      "Toss in pasta (250g) until well coated and heated through.",
    ],
    ["Pasta", "Main Course", "Vegetarian", "Spicy", "Oven Baked"],
    ["gluten"]
  ),
  makeDraft(
    "butter-chicken",
    "Butter Chicken",
    "Creamy spiced butter chicken pasta from the Del Forno May 2026 wall chart.",
    [
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Chicken strips", 150, "g"],
      ["Butter Sauce", 2, "MC (80ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2 tsp) and chicken strips (150g).",
      "Add butter sauce (2x MC / 80ml each) and bring to a simmer.",
      "Toss in pasta (250g) until fully coated.",
    ],
    ["Pasta", "Main Course", "Chicken", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "strip-steak-pasta",
    "Strip Steak Pasta",
    "Serve the rest of the granvita in a small bowl. Garnish with parsley.",
    [
      ["New York Strip", 200, "g"],
      ["Olive oil", 30, "ml (2×15ml)"],
      ["Garlic Butter", 30, "ml (2×15ml)", "batch_recipe"],
      ["Thyme", 1, "sprig"],
      ["Mushrooms", 1, "LC (250ml cup)"],
      ["White sauce", 2, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
      ["Granvita", 0.5, "port", "batch_recipe"],
    ],
    [
      "Sear New York Strip (200g) with olive oil (2x 15ml).",
      "Add garlic butter (2x 15ml) and thyme (1 sprig).",
      "Add mushrooms (1 LC / 250ml) and sauté.",
      "Add white sauce (2x LC / 250ml each) and bring to heat.",
      "Toss in pasta (250g) and finish with granvita (½ port). Serve the rest of the granvita in a small bowl. Garnish with parsley.",
    ],
    ["Pasta", "Main Course", "Beef", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "creamy-spinach",
    "Creamy Spinach",
    "Chicken, mushroom & creamy spinach pasta from the Del Forno May 2026 wall chart.",
    [
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Chicken strips", 150, "g"],
      ["Mushrooms", 1, "LC (250ml cup)"],
      ["Spinach creamy", 160, "g (2×80g)", "batch_recipe"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Cream", 1, "SC (60ml cup)"],
      ["Garlic", 5, "ml"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2 tsp) and chicken strips (150g).",
      "Add mushrooms (1 LC / 250ml) and cook until tender.",
      "Add creamy spinach (2x 80g), white sauce (1 LC / 250ml), cream (1 SC / 60ml), and garlic (5ml).",
      "Toss in pasta (250g) until heated through.",
    ],
    ["Pasta", "Main Course", "Chicken", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "red-pepper-pesto-chicken",
    "Red Pepper Pesto Chicken",
    "Roasted red pepper pesto chicken pasta finished with granvita.",
    [
      ["Garlic Butter", 30, "ml (2×15ml)", "batch_recipe"],
      ["Chicken strips", 1, "port"],
      ["Cherry tomatoes", 10, "halves"],
      ["Red pepper pesto", 1, "port", "batch_recipe"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Pasta sauce", 45, "ml (3×15ml)", "batch_recipe"],
      ["Pasta", 250, "g"],
      ["Granvita", 1, "port", "batch_recipe"],
    ],
    [
      "Sauté garlic butter (2x 15ml) and chicken strips (1 port).",
      "Add cherry tomatoes (10 halves).",
      "Add red pepper pesto (1 port), white sauce (1 LC / 250ml), and pasta sauce (3x 15ml).",
      "Add pasta (250g) and toss until well combined.",
      "Finish with granvita (1 port).",
    ],
    ["Pasta", "Main Course", "Chicken", "Oven Baked"],
    ["gluten", "dairy", "nuts"]
  ),
  makeDraft(
    "calamari-chourico",
    "Calamari & Chourico",
    "Garnish with granvita and parsley/chives.",
    [
      ["Calamari", 1, "port"],
      ["Fish spice", 5, "ml"],
      ["Chourico", 1, "port"],
      ["Garlic Butter", 1, "as needed", "batch_recipe"],
      ["Crushed garlic", 1, "as needed"],
      ["Mushrooms", 1, "as needed"],
      ["White wine", 15, "ml"],
      ["Pasta sauce", 140, "ml (1 SC 60ml + 1 MC 80ml)", "batch_recipe"],
      ["White sauce", 1, "SC (60ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
      ["Granvita", 1, "port", "batch_recipe"],
    ],
    [
      "Season calamari (1 port) with fish spice (5ml) and sear.",
      "Add chourico (1 port) and cook through.",
      "In pan, sauté garlic butter, crushed garlic, and mushrooms.",
      "Add calamari and chourico, then deglaze with white wine (15ml).",
      "Add pasta sauce (1 SC / 60ml & 1 MC / 80ml) and white sauce (1 SC / 60ml).",
      "Toss in pasta (250g).",
      "Top with granvita (1 port). Garnish with granvita and parsley/chives.",
    ],
    ["Pasta", "Main Course", "Seafood", "Oven Baked"],
    ["gluten", "dairy", "shellfish"]
  ),
  makeDraft(
    "creamy-chicken-pesto",
    "Creamy Chicken Pesto",
    "Basil pesto & white sauce chicken pasta with cherry tomatoes.",
    [
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Chicken strips", 150, "g"],
      ["Cherry tomatoes", 12, "halves (½'s)"],
      ["White wine", 30, "ml (2×15ml)"],
      ["Pesto", 35, "ml", "batch_recipe"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2 tsp) and chicken strips (150g).",
      "Add cherry tomatoes (12 halves), white wine (2x 15ml), pesto (35ml), and white sauce (1 LC / 250ml).",
      "Toss in pasta (250g) until coated and heated through.",
    ],
    ["Pasta", "Main Course", "Chicken", "Oven Baked"],
    ["gluten", "dairy", "nuts"]
  ),
  makeDraft(
    "zucchini-ravioli",
    "Zucchini Ravioli",
    "Grill zucchini ribbons on flat top until golden. Garnish with granvita, parsley and micro herbs.",
    [
      ["Spinach creamy", 1, "port", "batch_recipe"],
      ["Olives pitted", 8, "pieces"],
      ["Feta", 3, "cubes"],
      ["Zucchini", 20, "ribbons"],
      ["Garlic Butter", 10, "ml (2×5ml)", "batch_recipe"],
      ["Onions chopped", 15, "ml (1×15ml)"],
      ["Pasta sauce", 2, "LC (250ml cup)", "batch_recipe"],
      ["Sugar", 5, "ml (1×5ml)"],
      ["Granvita", 1, "garnish", "batch_recipe"],
    ],
    [
      "Combine creamy spinach (1 port), pitted olives (8 pieces), and feta (3 cubes).",
      "Arrange and fill with zucchini (20 ribbons).",
      "Grill on flat top until golden.",
      "In a pan, heat garlic butter (2x 5ml), chopped onions (1x 15ml), pasta sauce (2x LC / 250ml each), and sugar (1x 5ml).",
      "Plate and garnish with granvita, parsley and micro herbs.",
    ],
    ["Pasta", "Main Course", "Vegetarian", "Oven Baked"],
    ["dairy"]
  ),
  makeDraft(
    "bolognaise",
    "Bolognaise",
    "Classic minced beef & tomato pasta sauce.",
    [
      ["Pasta sauce", 2, "LC (250ml cup)", "batch_recipe"],
      ["Beef mince", 160, "g (2×80g)"],
      ["Pasta", 250, "g"],
    ],
    [
      "Heat pasta sauce (2x LC / 250ml each) and beef mince (2x 80g) in pan.",
      "Toss in pasta (250g) until evenly coated.",
    ],
    ["Pasta", "Main Course", "Beef", "Oven Baked"],
    ["gluten"]
  ),
  makeDraft(
    "alfredo",
    "Alfredo",
    "Classic ham, mushroom & white sauce Alfredo.",
    [
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Mushrooms", 2, "LC (250ml cup)"],
      ["Ham", 1, "LC (250ml cup)"],
      ["White sauce", 2, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2 tsp), mushrooms (2x LC / 250ml each), and ham (1 LC / 250ml).",
      "Add white sauce (2x LC / 250ml each) and simmer.",
      "Toss in pasta (250g) until heated through.",
    ],
    ["Pasta", "Main Course", "Pork", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "fegatini",
    "Fegatini",
    "Chicken liver starter pasta in creamy Prego & white sauce.",
    [
      ["Sunflower oil", 15, "ml"],
      ["Liver starter", 200, "g"],
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Onion cube", 1, "SC (60ml cup)"],
      ["Prego Sauce", 1, "MC (80ml cup)", "batch_recipe"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Heat sunflower oil (15ml) and cook liver starter (200g).",
      "Add garlic butter (2 tsp) and cubed onion (1 SC / 60ml).",
      "Add Prego sauce (1 MC / 80ml) and white sauce (1 LC / 250ml).",
      "Toss in pasta (250g) until well coated.",
    ],
    ["Pasta", "Main Course", "Poultry", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "spinach-gnocchi",
    "Spinach Gnocchi",
    "Mushrooms (flat top) — use as garnish.",
    [
      ["Gnocchi", 200, "g"],
      ["Olive oil", 30, "ml (2×15ml)"],
      ["Crushed garlic", 1.25, "ml"],
      ["Mushrooms", 1, "port"],
      ["Cream", 1, "SC (60ml cup)"],
      ["Paprika", 1.25, "ml"],
      ["Baby spinach", 30, "g"],
      ["S&P", 1.25, "ml"],
    ],
    [
      "Prep gnocchi (200g). Cook mushrooms (1 port) on flat top and hold to use as garnish.",
      "Sauté olive oil (2x 15ml) and crushed garlic (1.25ml) in pan.",
      "Add cream (1 SC / 60ml), paprika (1.25ml), baby spinach (30g), and S&P (1.25ml).",
      "Toss in gnocchi (200g) and top with flat-top mushrooms as garnish.",
    ],
    ["Pasta", "Gnocchi", "Main Course", "Vegetarian", "Oven Baked"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "puttanesca",
    "Puttanesca",
    "Garnish with parmesan & parsley.",
    [
      ["Garlic Butter", 10, "ml (2×5ml)", "batch_recipe"],
      ["Chopped onion", 15, "ml (1×15ml)"],
      ["Capers", 9, "pcs (8–10)"],
      ["Anchovy chopped", 0.5, "port"],
      ["Cherry tomatoes", 12, "halves"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Chilli flakes", 0.5, "tsp"],
      ["Olives pitted", 1, "SC (60ml cup)"],
      ["S&P", 1, "pinch"],
      ["Basil leaves", 4, "leaves (3–4)"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2x 5ml), chopped onion (1x 15ml), capers (8–10), chopped anchovy (½ port), and cherry tomatoes (12 halves).",
      "Add pasta sauce (1 LC / 250ml), chilli flakes (½ tsp), pitted olives (1 SC / 60ml), S&P (pinch), and basil leaves (3–4).",
      "Toss in pasta (250g) and garnish with parmesan & parsley.",
    ],
    ["Pasta", "Main Course", "Seafood", "Spicy", "Oven Baked"],
    ["gluten", "dairy", "fish"]
  ),
  makeDraft(
    "frutti-di-mare",
    "Frutti Di Mare",
    "DISCARD OF CLOSED MUSSELS before serving.",
    [
      ["King prawns", 1, "port"],
      ["Fish seasoning (flat top)", 2.5, "ml (1×2.5ml)"],
      ["Paprika", 2.5, "ml (1×2.5ml)"],
      ["Garlic Butter", 10, "ml (2×5ml)", "batch_recipe"],
      ["Onion cube", 1, "SC (60ml cup)"],
      ["Mussels", 2, "port"],
      ["Cherry tomatoes", 12, "halves (½'s)"],
      ["White wine", 30, "ml (2×15ml)"],
      ["Fish seasoning (pan)", 7.5, "ml (1×7.5ml)"],
      ["Chilli sauce", 7.5, "ml (1×7.5ml)", "batch_recipe"],
      ["Lemon Butter sauce", 1, "SC (60ml cup)", "batch_recipe"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "ON FLAT TOP: Cook king prawns (1 port) with fish seasoning (1x 2.5ml) and paprika (1x 2.5ml).",
      "IN PAN: Sauté garlic butter (2x 5ml) and cubed onion (1 SC / 60ml).",
      "Add mussels (2 port) and cherry tomatoes (12 halves). Discard any closed mussels.",
      "Add white wine (2x 15ml), fish seasoning (1x 7.5ml), and chilli sauce (1x 7.5ml).",
      "Add lemon butter sauce (1 SC / 60ml) and white sauce (1 LC / 250ml).",
      "Add pasta (250g) and flat-top prawns; toss and serve.",
    ],
    ["Pasta", "Main Course", "Seafood", "Oven Baked"],
    ["gluten", "dairy", "shellfish"]
  ),
  makeDraft(
    "macaroni-cheese",
    "Macaroni Cheese",
    "Oven-baked macaroni cheese topped with sliced tomato & cheddar.",
    [
      ["Bacon pizza, diced", 1, "MC (80ml cup)"],
      ["White sauce", 310, "ml (1 LC 250ml + 1 SC 60ml)", "batch_recipe"],
      ["S&P mix (base)", 1, "pinch"],
      ["Mac pasta", 360, "g (2×180g)"],
      ["Cheddar (mix)", 40, "g"],
      ["Tomato, slice", 4, "slices"],
      ["S&P mix (topping)", 1, "pinch"],
      ["Cheddar (topping)", 40, "g"],
    ],
    [
      "Cook diced pizza bacon (1 MC / 80ml).",
      "Add white sauce (1 LC / 250ml + 1 SC / 60ml), S&P mix (pinch), mac pasta (2x 180g), and cheddar (40g).",
      "Top with tomato slices (4), S&P mix (pinch), and cheddar (40g). Bake in oven until golden.",
    ],
    ["Pasta", "Main Course", "Pork", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "gnocchi-tomato-basil",
    "Gnocchi Tomato Basil",
    "Creamy cherry tomato & mozzarella gnocchi.",
    [
      ["Gnocchi", 200, "g"],
      ["Olive oil", 30, "ml (2×15ml)"],
      ["Crushed garlic", 2.5, "ml (1×2.5ml)"],
      ["Cherry tomatoes", 12, "halves (½'s)"],
      ["Cream", 1, "LC (250ml cup)"],
      ["Parmesan", 30, "ml (2×15ml)"],
      ["Mozzarella", 80, "g"],
    ],
    [
      "Prep gnocchi (200g).",
      "Heat olive oil (2x 15ml) and crushed garlic (1x 2.5ml) in pan.",
      "Add cherry tomatoes (12 halves), cream (1 LC / 250ml), and parmesan (2x 15ml).",
      "Toss in gnocchi (200g) and finish with mozzarella (80g).",
    ],
    ["Pasta", "Gnocchi", "Main Course", "Vegetarian", "Oven Baked"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "pasta-gamberi",
    "Pasta Gamberi",
    "Defrost frozen prawns in pan (do not cook) in a s/s bowl.",
    [
      ["Prawns frozen", 160, "g"],
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Onion cube", 1, "SC (60ml cup)"],
      ["Cherry tomatoes", 6, "halves (½'s)"],
      ["Fish seasoning", 7.5, "ml"],
      ["Chilli sauce", 7.5, "ml", "batch_recipe"],
      ["White wine", 30, "ml (2×15ml)"],
      ["Lemon Butter sauce", 60, "ml", "batch_recipe"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Defrost frozen prawns (160g) in pan without cooking, using a s/s bowl.",
      "In pan, sauté garlic butter (2 tsp) and cubed onion (1 SC / 60ml).",
      "Add defrosted prawns and cherry tomatoes (6 halves) — cook for 90 seconds.",
      "Add fish seasoning (7.5ml), chilli sauce (7.5ml), and white wine (2x 15ml).",
      "Add lemon butter (60ml) and white sauce (1 LC / 250ml).",
      "Toss in pasta (250g) and serve.",
    ],
    ["Pasta", "Main Course", "Seafood", "Oven Baked"],
    ["gluten", "dairy", "shellfish"]
  ),
  makeDraft(
    "gamberi-gnocchi",
    "Gamberi Gnocchi",
    "Prawns go on top as garnish. Garnish with microherbs.",
    [
      ["Gnocchi", 1, "port"],
      ["Cooking oil", 30, "ml (2×15ml)"],
      ["Prawns pasta", 1, "port"],
      ["Fish spice", 2.5, "ml (1×2.5ml)"],
      ["Paprika", 1.25, "ml (1×1.25ml)"],
      ["Chopped onion", 1, "SC (60ml cup)"],
      ["Crushed garlic", 1.25, "ml (1×1.25ml)"],
      ["White wine", 15, "ml (1×15ml)"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["White sauce", 1, "SC (60ml cup)", "batch_recipe"],
      ["Basil leaves", 5, "leaves (4–5)"],
    ],
    [
      "ON FLAT TOP: Cook pasta prawns (1 port) with cooking oil (2x 15ml), fish spice (1x 2.5ml), and paprika (1x 1.25ml).",
      "IN A PAN: Sauté chopped onion (1 SC / 60ml) and crushed garlic (1x 1.25ml). Deglaze with white wine (1x 15ml).",
      "Add pasta sauce (1 LC / 250ml), white sauce (1 SC / 60ml), and basil leaves (4–5).",
      "Mix in gnocchi (1 port). Place cooked prawns on top as garnish and garnish with microherbs.",
    ],
    ["Pasta", "Gnocchi", "Main Course", "Seafood", "Oven Baked"],
    ["gluten", "dairy", "shellfish", "eggs"]
  ),
  makeDraft(
    "pasta-del-forno",
    "Pasta Del Forno",
    "Oven-baked pasta finished with Napolitana sauce and melted mozzarella.",
    [
      ["Napolitana", 30, "ml", "batch_recipe"],
      ["Mozzarella", 40, "g"],
    ],
    [
      "Place pasta in oven with Napolitana (30ml).",
      "Insert knife into centre to check heat.",
      "Top with mozzarella (40g).",
      "Return to oven to heat and melt cheese.",
    ],
    ["Pasta", "Main Course", "Vegetarian", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "lemon-chicken-strips",
    "Lemon Chicken Strips",
    "Zesty lemon & mushroom creamy chicken pasta.",
    [
      ["Garlic Butter", 2, "tsp", "batch_recipe"],
      ["Chicken strips", 150, "g"],
      ["Mushrooms", 1, "LC (250ml cup)"],
      ["Lemon juice", 7.5, "ml"],
      ["White sauce", 2, "LC (250ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Sauté garlic butter (2 tsp) and chicken strips (150g).",
      "Add mushrooms (1 LC / 250ml) and cook through.",
      "Add lemon juice (7.5ml).",
      "Add white sauce (2x LC / 250ml each).",
      "Toss in pasta (250g) until heated through.",
    ],
    ["Pasta", "Main Course", "Chicken", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "lamb-ragu",
    "Lamb Ragu",
    "Slow-braised lamb ragu tossed in pasta & white sauce.",
    [
      ["Lamb Ragu", 3, "port", "batch_recipe"],
      ["Pasta sauce", 2, "SC (60ml cup)", "batch_recipe"],
      ["White sauce", 1, "SC (60ml cup)", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Heat lamb ragu (3 port) in pan.",
      "Add pasta sauce (2x SC / 60ml each) and white sauce (1 SC / 60ml).",
      "Toss in pasta (250g) until coated and hot.",
    ],
    ["Pasta", "Main Course", "Lamb", "Oven Baked"],
    ["gluten", "dairy"]
  ),
  makeDraft(
    "polpette",
    "Polpette",
    "Mix meatball ingredients in a bowl, separate into 5 balls and grill on flattop. Granvita melts in sauce. Garnish with basil leaves.",
    [
      ["Ciabatta", 0.5, "piece (half)"],
      ["Milk", 1, "SC (60ml cup)"],
      ["Patty", 150, "g (1×150g)"],
      ["Parmesan", 15, "ml (1×15ml)"],
      ["Crushed garlic", 5, "ml (1×5ml)"],
      ["Egg", 0.5, "egg (half)"],
      ["Olive oil", 30, "ml (2×15ml)"],
      ["Onion chopped", 30, "ml (2×15ml)"],
      ["Pasta sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Cream", 1, "SC (60ml cup)"],
      ["Granvita", 1, "port", "batch_recipe"],
      ["Pasta", 250, "g"],
    ],
    [
      "Mix ciabatta (half), milk (1 SC / 60ml), patty (1x 150g), parmesan (1x 15ml), crushed garlic (1x 5ml), and egg (half) in a bowl. Separate into 5 balls and grill on flattop.",
      "Sauté olive oil (2x 15ml) and chopped onion (2x 15ml). Add pasta sauce (1 LC / 250ml), cream (1 SC / 60ml), and granvita (1 port) — let granvita melt into the sauce.",
      "Toss in pasta (250g) and meatballs. Garnish with basil leaves.",
    ],
    ["Pasta", "Main Course", "Beef", "Oven Baked"],
    ["gluten", "dairy", "eggs"]
  ),
  makeDraft(
    "gnocchi-3-cheese",
    "Gnocchi 3 Cheese",
    "Pecorino, mozzarella & blue cheese creamy gnocchi.",
    [
      ["Gnocchi", 200, "g"],
      ["Salt", 1.25, "ml"],
      ["Olive oil", 2.5, "ml"],
      ["Pecorino", 30, "g (½)"],
      ["Mozzarella", 40, "g (½)"],
      ["Blue cheese", 15, "g (1×15g)"],
      ["White sauce", 1, "LC (250ml cup)", "batch_recipe"],
      ["Cream", 1, "MC (80ml cup)"],
    ],
    [
      "Season gnocchi (200g) with salt (1.25ml) and olive oil (2.5ml).",
      "In pan, combine pecorino (½ 30g), mozzarella (½ 40g), blue cheese (1x 15g), white sauce (1 LC / 250ml), and cream (1 MC / 80ml) until smooth.",
      "Toss in gnocchi (200g) and serve hot.",
    ],
    ["Pasta", "Gnocchi", "Main Course", "Vegetarian", "Oven Baked"],
    ["gluten", "dairy", "eggs"]
  ),
];
