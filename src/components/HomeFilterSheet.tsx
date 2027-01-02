import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Info, Search, X } from "lucide-react";

const SAFETY_NOTE_TEXT =
  "Based on recipe data. Confirm with the kitchen before serving a guest with an allergy.";

export interface HomeFilterContentProps {
  categories: string[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  allergens: string[];
  excludedAllergens: string[];
  onToggleAllergen: (allergen: string) => void;
  headingIdPrefix?: string;
  resetSearchKey?: boolean;
}

interface HomeFilterSheetProps extends HomeFilterContentProps {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
  onClearAll: () => void;
  matchCount: number;
}

const capitalize = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

type CategoryGroupName = "Station" | "Protein" | "Dish type" | "Other";

const CATEGORY_GROUP_ORDER: CategoryGroupName[] = [
  "Station",
  "Protein",
  "Dish type",
  "Other",
];

const STATION_TERMS = new Set([
  "grill",
  "saute",
  "sauté",
  "fryer",
  "prep",
  "salad",
  "salads",
  "pizza",
  "pizzas",
  "bar",
  "bakery",
  "pastry",
  "pass",
  "pantry",
  "cold",
  "hot",
]);

const PROTEIN_TERMS = new Set([
  "beef",
  "chicken",
  "lamb",
  "pork",
  "poultry",
  "seafood",
  "fish",
  "shellfish",
  "prawn",
  "prawns",
  "calamari",
  "meat",
  "steak",
  "bacon",
  "chourico",
  "sausage",
  "ham",
  "duck",
  "turkey",
  "veal",
  "salmon",
  "tuna",
  "vegetarian",
  "vegan",
  "plant based",
  "plant-based",
  "veggie",
  "egg",
  "eggs",
]);

const DISH_TYPE_TERMS = new Set([
  "main",
  "mains",
  "main course",
  "appetizer",
  "appetizers",
  "starter",
  "starters",
  "side",
  "sides",
  "light meal",
  "light meals",
  "kiddies meal",
  "kiddies meals",
  "kiddies",
  "kids",
  "pasta",
  "pastas",
  "gnocchi",
  "burger",
  "burgers",
  "roll",
  "rolls",
  "sandwich",
  "sandwiches",
  "wrap",
  "wraps",
  "panuozzo",
  "panuozzos",
  "schnitzel",
  "schnitzels",
  "trinchado",
  "dessert",
  "desserts",
  "sweet",
  "sweets",
  "drink",
  "drinks",
  "beverage",
  "beverages",
  "cocktail",
  "cocktails",
  "soup",
  "soups",
  "bread",
  "breads",
  "platter",
  "platters",
  "sharing",
  "combo",
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "snacks",
  "sauce",
  "sauces",
  "base",
  "bases",
  "batch",
  "dip",
  "dips",
  "dressing",
  "topping",
  "fries",
  "wedges",
  "wings",
  "ribs",
  "flatbread",
  "risotto",
]);

function classifyCategoryGroup(tag: string): CategoryGroupName {
  const key = tag.trim().toLowerCase().replace(/\s+/g, " ");
  if (STATION_TERMS.has(key)) return "Station";
  if (PROTEIN_TERMS.has(key)) return "Protein";
  if (DISH_TYPE_TERMS.has(key)) return "Dish type";
  if (/\b(station|grill|fryer|saut[eé]|prep|bar|pizza)\b/.test(key)) return "Station";
  if (/\b(beef|chicken|lamb|pork|poultry|seafood|fish|shellfish|prawn|steak|bacon|veg|vegetarian|vegan)\b/.test(key)) return "Protein";
  if (/\b(course|meal|starter|appetizer|side|pasta|burger|roll|panuozzo|schnitzel|trinchado|dessert|drink|cocktail|soup|platter|wing|sauce)\b/.test(key)) return "Dish type";
  return "Other";
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function HomeFilterContent({
  categories,
  selectedCategory,
  onSelectCategory,
  allergens,
  excludedAllergens,
  onToggleAllergen,
  headingIdPrefix = "filter",
  resetSearchKey,
}: HomeFilterContentProps) {
  const [chipSearch, setChipSearch] = useState("");
  const hasAllergensSection = allergens.length > 0;

  useEffect(() => {
    if (resetSearchKey === false) {
      setChipSearch("");
    }
  }, [resetSearchKey]);

  const normalizedQuery = chipSearch.trim().toLowerCase();

  const groupedCategories = useMemo(() => {
    const groups: Record<CategoryGroupName, string[]> = {
      Station: [],
      Protein: [],
      "Dish type": [],
      Other: [],
    };
    for (const tag of categories) {
      if (normalizedQuery && !tag.toLowerCase().includes(normalizedQuery)) continue;
      groups[classifyCategoryGroup(tag)].push(tag);
    }
    return groups;
  }, [categories, normalizedQuery]);

  const totalMatchingCategories = useMemo(
    () => CATEGORY_GROUP_ORDER.reduce((sum, name) => sum + groupedCategories[name].length, 0),
    [groupedCategories]
  );

  return (
    <>
      {/* Section 1: Hide recipes containing (moved to top for kitchen allergy safety) */}
      {hasAllergensSection && (
        <section aria-labelledby={`${headingIdPrefix}-allergen-heading`} className="space-y-2.5">
          <h3
            id={`${headingIdPrefix}-allergen-heading`}
            className="font-display text-sm font-bold uppercase tracking-[0.08em] text-[var(--sheet-muted)]"
          >
            Hide recipes containing
          </h3>
          <div className="p-3 rounded-[10px] border border-[var(--sheet-divider)] bg-[var(--sheet-note-bg)] shadow-[0_2px_8px_rgba(27,26,24,0.04)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_4px_10px_rgba(0,0,0,0.45)] flex items-start gap-2.5">
            <Info
              className="w-4 h-4 text-[var(--sheet-muted)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-[12.5px] leading-snug text-[var(--sheet-muted)]">
              {SAFETY_NOTE_TEXT}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allergens.map((allergen) => {
              const isExcluded = excludedAllergens.includes(allergen);
              return (
                <button
                  key={allergen}
                  type="button"
                  aria-pressed={isExcluded}
                  onClick={() => onToggleAllergen(allergen)}
                  className={`home-sheet-chip ${isExcluded ? "active" : ""}`}
                >
                  {isExcluded && (
                    <Check className="w-4 h-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                  )}
                  <span>{capitalize(allergen)}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 2: Search + Grouped Category Chips */}
      <section aria-labelledby={`${headingIdPrefix}-category-heading`} className="space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              id={`${headingIdPrefix}-category-heading`}
              className="font-display text-sm font-bold uppercase tracking-[0.08em] text-[var(--sheet-muted)]"
            >
              Categories
            </h3>
            <button
              type="button"
              aria-pressed={!selectedCategory}
              onClick={() => onSelectCategory(null)}
              className={`home-sheet-chip ${!selectedCategory ? "active" : ""}`}
            >
              All
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-[var(--sheet-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={chipSearch}
              onChange={(e) => setChipSearch(e.target.value)}
              placeholder="Search categories"
              aria-label="Search category chips"
              className="w-full min-h-[48px] pl-10 pr-12 rounded-[12px] border border-[var(--sheet-chip-border)] bg-[var(--sheet-note-bg)] text-[var(--sheet-ink)] placeholder:text-[var(--sheet-muted)] text-[14px] outline-none shadow-[inset_0_1px_2px_rgba(27,26,24,0.05)] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)] focus:border-[#f2a65a] transition-colors"
            />
            {chipSearch && (
              <button
                type="button"
                onClick={() => setChipSearch("")}
                aria-label="Clear category search"
                className="min-w-[48px] min-h-[48px] w-12 h-12 absolute right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-[var(--sheet-muted)] hover:text-[var(--sheet-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {totalMatchingCategories === 0 ? (
          <p className="text-[13.5px] text-[var(--sheet-muted)] py-2">
            No categories match &ldquo;{chipSearch.trim()}&rdquo;.
          </p>
        ) : (
          <div className="space-y-4">
            {CATEGORY_GROUP_ORDER.map((groupName) => {
              const items = groupedCategories[groupName];
              if (items.length === 0) return null;
              const groupId = `${headingIdPrefix}-group-${groupName.toLowerCase().replace(/\s+/g, "-")}`;
              return (
                <div key={groupName} role="group" aria-labelledby={groupId} className="space-y-2">
                  <h4
                    id={groupId}
                    className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--sheet-muted)]"
                  >
                    {groupName}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((tag) => {
                      const isSelected = selectedCategory === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => onSelectCategory(isSelected ? null : tag)}
                          className={`home-sheet-chip ${isSelected ? "active" : ""}`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

export function HomeFilterSheet({
  open,
  onClose,
  triggerRef,
  categories,
  selectedCategory,
  onSelectCategory,
  allergens,
  excludedAllergens,
  onToggleAllergen,
  onClearAll,
  matchCount,
}: HomeFilterSheetProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const rafId = window.requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
          return;
        }
        if (e.key === "Tab" && dialogRef.current) {
          const focusable = Array.from(
            dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
          ).filter((el) => el.offsetParent !== null);
          if (focusable.length === 0) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };
      window.addEventListener("keydown", handleKeyDown);

      return () => {
        window.cancelAnimationFrame(rafId);
        document.body.style.overflow = previousOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef?.current?.focus();
    }
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  const primaryLabel =
    matchCount === 0
      ? "No recipes match"
      : `Show ${matchCount} ${matchCount === 1 ? "recipe" : "recipes"}`;

  const hasActiveFilters = Boolean(selectedCategory) || excludedAllergens.length > 0;

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col justify-end sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-sheet-title"
    >
      <div
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        className="home-filter-sheet relative z-10 w-full max-w-2xl sm:max-w-[520px] mx-auto rounded-t-[16px] sm:rounded-[12px] sm:border sm:border-[var(--sheet-divider)] flex flex-col max-h-[85dvh] overflow-hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="px-4 pt-2.5 pb-3 border-b border-[var(--sheet-divider)] shrink-0">
          <div
            className="w-10 h-1 rounded-full bg-[var(--sheet-divider)] mx-auto mb-2.5 sm:hidden"
            aria-hidden="true"
          />
          <div className="flex items-center justify-between gap-3">
            <h2
              id="filter-sheet-title"
              className="font-display text-2xl font-extrabold uppercase tracking-[0.04em] text-[var(--sheet-ink)] leading-none"
            >
              Filter recipes
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close filter sheet"
              className="min-w-[48px] min-h-[48px] w-12 h-12 rounded-[12px] border border-[var(--sheet-chip-border)] bg-[var(--sheet-note-bg)] text-[var(--sheet-ink)] inline-flex items-center justify-center shrink-0 cursor-pointer shadow-[0_2px_8px_rgba(27,26,24,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.10),0_6px_14px_rgba(0,0,0,0.65)] hover:opacity-90 transition-[opacity,background-color,box-shadow]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 space-y-6 overscroll-contain">
          <HomeFilterContent
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={onSelectCategory}
            allergens={allergens}
            excludedAllergens={excludedAllergens}
            onToggleAllergen={onToggleAllergen}
            headingIdPrefix="filter-sheet"
          />
        </div>

        <footer className="px-4 py-3 border-t border-[var(--sheet-divider)] bg-[var(--sheet-bg)] dark:bg-[#222226] flex items-center gap-3 shrink-0 shadow-[0_-4px_14px_rgba(27,26,24,0.04)] dark:shadow-[0_-6px_18px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={onClearAll}
            disabled={!hasActiveFilters}
            className="min-h-[48px] px-4 rounded-[12px] border border-[var(--sheet-chip-border)] bg-[var(--sheet-note-bg)] text-[var(--sheet-ink)] font-body text-[15px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-[0_2px_6px_rgba(27,26,24,0.05)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_10px_rgba(0,0,0,0.55)] hover:opacity-90 transition-opacity shrink-0"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] px-4 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-bold cursor-pointer shadow-[0_4px_12px_rgba(217,124,43,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.40),0_8px_18px_-2px_rgba(0,0,0,0.72)] hover:opacity-94 transition-opacity"
          >
            {primaryLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}
