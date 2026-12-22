import { useEffect, useRef } from "react";
import { Check, Info, X } from "lucide-react";

const SAFETY_NOTE_TEXT =
  "Based on recipe data. Confirm with the kitchen before serving a guest with an allergy.";

interface HomeFilterSheetProps {
  open: boolean;
  onClose: () => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
  categories: string[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  allergens: string[];
  excludedAllergens: string[];
  onToggleAllergen: (allergen: string) => void;
  onClearAll: () => void;
  matchCount: number;
}

const capitalize = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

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

  const hasAllergensSection = allergens.length > 0;
  const hasActiveFilters = Boolean(selectedCategory) || excludedAllergens.length > 0;

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col justify-end"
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
        className="home-filter-sheet relative z-10 w-full max-w-2xl mx-auto rounded-t-[16px] flex flex-col max-h-[85dvh] overflow-hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="px-4 pt-2.5 pb-3 border-b border-[var(--sheet-divider)] shrink-0">
          <div
            className="w-10 h-1 rounded-full bg-[var(--sheet-divider)] mx-auto mb-2.5"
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
              className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-[6px] border border-[var(--sheet-chip-border)] bg-transparent text-[var(--sheet-ink)] inline-flex items-center justify-center shrink-0 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 space-y-6 overscroll-contain">
          {/* Section 1: Category */}
          <section aria-labelledby="filter-category-heading" className="space-y-3">
            <h3
              id="filter-category-heading"
              className="font-display text-sm font-bold uppercase tracking-[0.08em] text-[var(--sheet-muted)]"
            >
              Category
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={!selectedCategory}
                onClick={() => onSelectCategory(null)}
                className={`home-sheet-chip ${!selectedCategory ? "active" : ""}`}
              >
                All
              </button>
              {categories.map((tag) => {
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
          </section>

          {/* Section 2: Hide recipes containing */}
          {hasAllergensSection && (
            <section aria-labelledby="filter-allergen-heading" className="space-y-3">
              <h3
                id="filter-allergen-heading"
                className="font-display text-sm font-bold uppercase tracking-[0.08em] text-[var(--sheet-muted)]"
              >
                Hide recipes containing
              </h3>
              <div className="flex flex-wrap gap-2">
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

              <div className="mt-3 p-3 rounded-[6px] border border-[var(--sheet-divider)] bg-[var(--sheet-note-bg)] flex items-start gap-2.5">
                <Info
                  className="w-4 h-4 text-[var(--sheet-muted)] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-[12.5px] leading-snug text-[var(--sheet-muted)]">
                  {SAFETY_NOTE_TEXT}
                </p>
              </div>
            </section>
          )}
        </div>

        <footer className="px-4 py-3 border-t border-[var(--sheet-divider)] bg-[var(--sheet-bg)] flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClearAll}
            disabled={!hasActiveFilters}
            className="min-h-[48px] px-4 rounded-[6px] border border-[var(--sheet-chip-border)] bg-transparent text-[var(--sheet-ink)] font-display text-base font-bold uppercase tracking-[0.06em] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] px-4 rounded-[6px] bg-[var(--sheet-ink)] text-[var(--sheet-ink-contrast)] font-display text-base font-extrabold uppercase tracking-[0.06em] cursor-pointer hover:opacity-92 transition-opacity"
          >
            {primaryLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}
