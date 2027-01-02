import React from "react";

export interface IngredientTileItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  type?: "raw" | "batch_recipe";
  batchFraction?: number;
}

export interface IngredientTilesProps {
  ingredients: IngredientTileItem[];
  scaleFactor?: number;
  formatQuantity?: (value: number) => string;
  className?: string;
}

type IconKey =
  | "cream"
  | "cheese"
  | "pasta"
  | "butter"
  | "oil"
  | "garlic"
  | "tomato"
  | "herb"
  | "onion"
  | "mushroom"
  | "pepper"
  | "citrus"
  | "egg"
  | "protein"
  | "seafood"
  | "bread"
  | "potato"
  | "greens"
  | "sauce"
  | "dry";

function matchIngredientIcon(name: string): IconKey | null {
  const n = name.toLowerCase();
  if (/\b(cream|milk|buttermilk|yogurt|yoghurt|ricotta|mascarpone|crème)\b/.test(n)) return "cream";
  if (/\b(parmesan|parm|mozzarella|mozz|cheddar|cheese|feta|gouda|gorgonzola|pecorino|grana|halloumi|brie)\b/.test(n)) return "cheese";
  if (/\b(pasta|spaghetti|penne|fettuccine|linguine|tagliatelle|rigatoni|macaroni|fusilli|noodle|lasagne|lasagna|ravioli|gnocchi)\b/.test(n)) return "pasta";
  if (/\b(butter|ghee|margarine)\b/.test(n)) return "butter";
  if (/\b(olive oil|oil|vinegar|balsamic|truffle oil)\b/.test(n)) return "oil";
  if (/\b(garlic)\b/.test(n)) return "garlic";
  if (/\b(tomato|tomatoes|marinara|napoli|pomodoro|passata)\b/.test(n)) return "tomato";
  if (/\b(basil|parsley|cilantro|coriander|oregano|thyme|rosemary|sage|mint|dill|herb|chive)\b/.test(n)) return "herb";
  if (/\b(onion|shallot|leek|scallion|spring onion)\b/.test(n)) return "onion";
  if (/\b(mushroom|porcini|portobello|shiitake)\b/.test(n)) return "mushroom";
  if (/\b(chili|chilli|pepper|jalapeno|jalapeño|capsicum|paprika|cayenne)\b/.test(n)) return "pepper";
  if (/\b(lemon|lime|orange|citrus|yuzu)\b/.test(n)) return "citrus";
  if (/\b(egg|yolk|albumen)\b/.test(n)) return "egg";
  if (/\b(chicken|beef|steak|pork|bacon|ham|prosciutto|salami|chorizo|sausage|meat|patty|lamb|veal|duck|mince|pancetta|pepperoni)\b/.test(n)) return "protein";
  if (/\b(prawn|shrimp|fish|salmon|tuna|cod|hake|calamari|squid|mussel|clam|crab|lobster|anchovy|seafood)\b/.test(n)) return "seafood";
  if (/\b(bread|bun|ciabatta|focaccia|dough|crouton|pita|panuozzo|roll|tortilla|wrap|pizza base)\b/.test(n)) return "bread";
  if (/\b(potato|chips|fries|wedge|mash|sweet potato)\b/.test(n)) return "potato";
  if (/\b(spinach|lettuce|rocket|arugula|salad|kale|cabbage|broccoli|zucchini|courgette|pea|bean|olive|avocado|cucumber|carrot)\b/.test(n)) return "greens";
  if (/\b(sauce|pesto|dressing|mayo|mayonnaise|aioli|ragu|bolognese|alfredo|stock|broth|glaze|jus|gravy|mustard|ketchup|bbq|wine|water)\b/.test(n)) return "sauce";
  if (/\b(salt|sugar|flour|yeast|spice|cumin|nutmeg|cinnamon|peppercorn|seasoning|crumb|breadcrumb|panko|rice|risotto|quinoa|sesame|nut|almond|walnut|pine nut|pistachio)\b/.test(n)) return "dry";
  return null;
}

function IngredientIconSvg({ kind }: { kind: IconKey }) {
  switch (kind) {
    case "cream":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M14 6h12l2 6v20a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V12l2-6Z" fill="#f7f5f0" />
          <path d="M14 6h12l2 6H12l2-6Z" fill="#d8d4cc" />
          <rect x="12" y="18" width="16" height="6" fill="#7fc8f8" />
        </svg>
      );
    case "cheese":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M6 27 32 13l3 15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-3Z" fill="#f2c94c" />
          <path d="M6 27 32 13l-2-2L8 23l-2 4Z" fill="#f7df87" />
          <circle cx="17" cy="24" r="2.2" fill="#b88918" />
          <circle cx="26" cy="21" r="1.7" fill="#b88918" />
          <circle cx="24" cy="26.5" r="1.3" fill="#b88918" />
        </svg>
      );
    case "pasta":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" fill="none" aria-hidden="true">
          <path d="M7 14c4-4 9-4 13 0s9 4 13 0" stroke="#f2ca6b" strokeWidth="3" strokeLinecap="round" />
          <path d="M7 20.5c4-4 9-4 13 0s9 4 13 0" stroke="#f2a65a" strokeWidth="3" strokeLinecap="round" />
          <path d="M7 27c4-4 9-4 13 0s9 4 13 0" stroke="#f2ca6b" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "butter":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M8 16 22 10l10 5-14 6L8 16Z" fill="#f9e28c" />
          <path d="M8 16v10l10 5V21L8 16Z" fill="#e6be4c" />
          <path d="M18 21v10l14-6V15l-14 6Z" fill="#f2cf66" />
        </svg>
      );
    case "oil":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <rect x="17" y="6" width="6" height="6" rx="1.5" fill="#d9a05b" />
          <path d="M17 12h6l5 8v11a4 4 0 0 1-4 4h-8a4 4 0 0 1-4-4V20l5-8Z" fill="#e2b93b" />
          <path d="M16 22h8v7h-8z" fill="#f7f5f0" fillOpacity="0.3" />
        </svg>
      );
    case "garlic":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M20 7c1 5 9 9 9 18a9 9 0 0 1-18 0c0-9 8-13 9-18Z" fill="#ede7dd" />
          <path d="M20 8c-2 7-3 14-2 25M20 8c2 7 3 14 2 25" stroke="#c8bfb0" strokeWidth="1.5" fill="none" />
        </svg>
      );
    case "tomato":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <circle cx="20" cy="22" r="11" fill="#e0533c" />
          <path d="M16 12c2 1 3 2 4 3 1-1 2-2 4-3-2-1-3-1-4-3-1 2-2 2-4 3Z" fill="#4f9d5a" />
          <circle cx="15.5" cy="18.5" r="2" fill="#f7927e" fillOpacity="0.65" />
        </svg>
      );
    case "herb":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M20 33V13" stroke="#4f9d5a" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M20 22c-7 0-11-4-11-10 6 0 11 4 11 10Z" fill="#63b86e" />
          <path d="M20 18c6 0 11-4 11-9-6 0-11 3-11 9Z" fill="#4f9d5a" />
          <path d="M20 28c5 0 9-3 9-7-5 0-9 3-9 7Z" fill="#63b86e" />
        </svg>
      );
    case "onion":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M20 8c2 4 10 8 10 17a10 10 0 0 1-20 0c0-9 8-13 10-17Z" fill="#c989b8" />
          <path d="M20 11c0 7 4 11 4 18M20 11c0 7-4 11-4 18" stroke="#e9c8df" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case "mushroom":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M16 21h8v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V21Z" fill="#d9cbb8" />
          <path d="M8 22c0-7 5-13 12-13s12 6 12 13H8Z" fill="#a98263" />
        </svg>
      );
    case "pepper":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M25 10c1 4-2 6-5 9-4 4-8 7-8 12 6 0 11-3 15-8 3-4 4-9 2-13h-4Z" fill="#dc4c3e" />
          <path d="M26 10c1-2 3-3 5-3" stroke="#4f9d5a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "citrus":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <circle cx="20" cy="20" r="11" fill="#f2c94c" />
          <circle cx="20" cy="20" r="8" fill="#f7e38c" />
          <path d="M20 12v16M12 20h16M14.3 14.3l11.4 11.4M25.7 14.3 14.3 25.7" stroke="#f2c94c" strokeWidth="1.4" />
        </svg>
      );
    case "egg":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M20 7c6 0 10 9 10 16a10 10 0 0 1-20 0c0-7 4-16 10-16Z" fill="#f7f5f0" />
          <circle cx="20" cy="24" r="5" fill="#f2a65a" />
        </svg>
      );
    case "protein":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M8 22c0-6 5-10 12-10 8 0 13 4 12 10-1 6-6 9-13 9-6 0-11-3-11-9Z" fill="#c95a4e" />
          <path d="M13 21c2-3 8-4 13-1" stroke="#f7e0dc" strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="15" cy="24" r="2.2" fill="#f7e0dc" />
        </svg>
      );
    case "seafood":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M28 20c-4-6-11-7-17-4l-4-3v14l4-3c6 3 13 2 17-4Z" fill="#f09a72" />
          <path d="M28 20c3-3 5-3 6 0-1 3-3 3-6 0Z" fill="#f09a72" />
          <circle cx="15" cy="18.5" r="1.4" fill="#242427" />
        </svg>
      );
    case "bread":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M9 19c0-5 5-9 11-9s11 4 11 9v10a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V19Z" fill="#d99f59" />
          <path d="M15 15l4 4M22 14l4 4" stroke="#8f5d24" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "potato":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <ellipse cx="20" cy="21" rx="12" ry="9" transform="rotate(-12 20 21)" fill="#d6ae6e" />
          <circle cx="16" cy="19" r="1.3" fill="#9c7944" />
          <circle cx="24" cy="22" r="1.3" fill="#9c7944" />
          <circle cx="21" cy="17" r="1" fill="#9c7944" />
        </svg>
      );
    case "greens":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M10 29c0-10 8-19 20-19 0 12-9 20-20 19Z" fill="#5eb36b" />
          <path d="M11 28 27 12" stroke="#2f6e39" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "sauce":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M8 20h24a12 12 0 0 1-24 0Z" fill="#e6ecf0" />
          <path d="M11 20h18a9 9 0 0 1-18 0Z" fill="#d96b43" />
          <path d="M16 14c1-2 3-2 4 0M22 14c1-2 3-2 4 0" stroke="#f2a65a" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "dry":
      return (
        <svg viewBox="0 0 40 40" className="w-6 h-6" aria-hidden="true">
          <path d="M9 28c2-8 6-13 11-13s9 5 11 13H9Z" fill="#e5ddd0" />
          <circle cx="16" cy="24" r="1.2" fill="#a89e8e" />
          <circle cx="21" cy="21" r="1.2" fill="#a89e8e" />
          <circle cx="24" cy="25" r="1.2" fill="#a89e8e" />
        </svg>
      );
  }
}

function defaultFormatQuantity(value: number): string {
  if (!Number.isFinite(value)) return "";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

export function IngredientTiles({
  ingredients,
  scaleFactor = 1,
  formatQuantity = defaultFormatQuantity,
  className = "",
}: IngredientTilesProps) {
  if (!ingredients || ingredients.length === 0) {
    return null;
  }

  return (
    <div
      className={`grid grid-cols-4 gap-2 sm:gap-2.5 ${className}`}
      role="list"
      aria-label="Ingredients"
    >
      {ingredients.map((item, idx) => {
        const iconKey = matchIngredientIcon(item.name || "");
        const trimmedName = (item.name || "").trim();
        const initial = trimmedName ? trimmedName.charAt(0).toUpperCase() : "?";
        const scaledQty =
          typeof item.quantity === "number" && Number.isFinite(item.quantity)
            ? formatQuantity(item.quantity * scaleFactor)
            : "";
        const unitText = (item.unit || "").trim();
        const amountLine = [scaledQty, unitText].filter(Boolean).join(" ");

        return (
          <div
            key={item.id || `${trimmedName}-${idx}`}
            role="listitem"
            className="min-w-0 min-h-[90px] rounded-[14px] bg-[#242427] dark:bg-[#2a2a2f] border border-white/[0.08] dark:border-white/[0.14] px-1.5 py-2.5 flex flex-col items-center justify-start text-center gap-1 shadow-[0_5px_14px_rgba(27,26,24,0.07),0_1px_4px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_10px_20px_-2px_rgba(0,0,0,0.88),0_3px_8px_rgba(0,0,0,0.72)]"
          >
            <div className="w-7 h-7 flex items-center justify-center shrink-0">
              {iconKey ? (
                <IngredientIconSvg kind={iconKey} />
              ) : (
                <span
                  className="w-6 h-6 rounded-full bg-[#161618] dark:bg-[#1e1e22] border border-white/[0.10] dark:border-white/[0.16] text-[#f2a65a] font-display text-[13px] font-bold flex items-center justify-center leading-none shadow-[0_1px_3px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]"
                  aria-hidden="true"
                >
                  {initial}
                </span>
              )}
            </div>

            {amountLine ? (
              <span className="text-[#f7f5f0] font-body text-[12.5px] font-bold leading-[1.2] tabular-nums break-words w-full">
                {amountLine}
              </span>
            ) : null}

            <span className="text-[#c5c1b8] font-body text-[11px] font-medium leading-[1.25] break-words w-full">
              {trimmedName || "Ingredient"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
