import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardList,
  Copy,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

export interface PrepListIngredient {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  type?: "raw" | "batch_recipe";
}

export interface PrepListRecipe {
  id: string;
  name: string;
  base_yield_quantity: number;
  base_yield_unit: string;
  station_assignment: string;
  type: "menu" | "batch";
  ingredients: PrepListIngredient[];
}

interface PrepListModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipes: PrepListRecipe[];
  stationColors: Record<string, string>;
}

interface AggregatedItem {
  key: string;
  name: string;
  quantity: number;
  unit: string;
  isBatch: boolean;
  sources: Array<{ recipeName: string; multiplierLabel: string }>;
}

const STORAGE_KEY = "rv-prep-list-v1";

interface PersistedPrepState {
  quantities: Record<string, number>;
  checked: Record<string, boolean>;
}

function loadPersistedPrep(): PersistedPrepState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { quantities: {}, checked: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedPrepState>;
    return {
      quantities: parsed.quantities && typeof parsed.quantities === "object" ? parsed.quantities : {},
      checked: parsed.checked && typeof parsed.checked === "object" ? parsed.checked : {},
    };
  } catch {
    return { quantities: {}, checked: {} };
  }
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeUnitAndQty(rawUnit: string, qty: number): { unitKey: string; displayUnit: string; qty: number } {
  const cleaned = (rawUnit || "unit").trim().replace(/\s+/g, " ");
  const lower = cleaned.toLowerCase();

  if (lower === "kg" || lower === "kilogram" || lower === "kilograms") {
    return { unitKey: "g", displayUnit: "g", qty: qty * 1000 };
  }
  if (lower === "g" || lower === "gram" || lower === "grams") {
    return { unitKey: "g", displayUnit: "g", qty };
  }
  if (lower === "l" || lower === "liter" || lower === "litre" || lower === "liters" || lower === "litres") {
    return { unitKey: "ml", displayUnit: "ml", qty: qty * 1000 };
  }
  if (lower === "ml" || lower === "milliliter" || lower === "millilitre") {
    return { unitKey: "ml", displayUnit: "ml", qty };
  }

  return { unitKey: lower, displayUnit: cleaned, qty };
}

function formatScaledQuantity(qty: number, unit: string): string {
  const lower = unit.toLowerCase();
  if (lower === "g" && qty >= 1000) {
    const kg = Math.round((qty / 1000) * 100) / 100;
    return `${kg} kg`;
  }
  if (lower === "ml" && qty >= 1000) {
    const liters = Math.round((qty / 1000) * 100) / 100;
    return `${liters} L`;
  }
  const rounded = Math.round(qty * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toString()} ${unit}`;
}

export const PrepListModal: React.FC<PrepListModalProps> = ({
  isOpen,
  onClose,
  recipes,
  stationColors,
}) => {
  const [activeTab, setActiveTab] = useState<"select" | "totals">("select");
  const [searchQuery, setSearchQuery] = useState("");
  const [stationFilter, setStationFilter] = useState<string>("ALL");
  const [quantities, setQuantities] = useState<Record<string, number>>(() => loadPersistedPrep().quantities);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => loadPersistedPrep().checked);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ quantities, checked }));
    } catch {
      // ignore storage quota errors
    }
  }, [quantities, checked]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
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
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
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
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const stationOptions = useMemo(() => {
    const set = new Set<string>();
    recipes.forEach((r) => {
      const s = (r.station_assignment || "OTHER").trim().toUpperCase();
      if (s) set.add(s);
    });
    return ["ALL", ...Array.from(set).sort()];
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return recipes
      .filter((r) => {
        if (stationFilter !== "ALL" && (r.station_assignment || "OTHER").trim().toUpperCase() !== stationFilter) {
          return false;
        }
        if (term && !r.name.toLowerCase().includes(term) && !(r.station_assignment || "").toLowerCase().includes(term)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [recipes, stationFilter, searchQuery]);

  const selectedEntries = useMemo(() => {
    return recipes
      .map((recipe) => ({
        recipe,
        targetQty: quantities[recipe.id] || 0,
      }))
      .filter((entry) => entry.targetQty > 0);
  }, [recipes, quantities]);

  const { batchTotals, rawTotals } = useMemo(() => {
    const map = new Map<string, AggregatedItem>();

    for (const { recipe, targetQty } of selectedEntries) {
      const baseYield = recipe.base_yield_quantity > 0 ? recipe.base_yield_quantity : 1;
      const scale = targetQty / baseYield;
      const multiplierLabel = `${recipe.name} (${targetQty} ${recipe.base_yield_unit})`;

      for (const ing of recipe.ingredients || []) {
        const rawName = (ing.name || "").trim();
        if (!rawName) continue;
        const rawQty = typeof ing.quantity === "number" && Number.isFinite(ing.quantity) ? ing.quantity : 0;
        const scaledRawQty = rawQty * scale;
        const { unitKey, displayUnit, qty } = normalizeUnitAndQty(ing.unit, scaledRawQty);
        const isBatch = ing.type === "batch_recipe";
        const key = `${isBatch ? "batch" : "raw"}::${normalizeName(rawName)}::${unitKey}`;

        const existing = map.get(key);
        if (existing) {
          existing.quantity += qty;
          existing.sources.push({ recipeName: recipe.name, multiplierLabel });
        } else {
          map.set(key, {
            key,
            name: rawName,
            quantity: qty,
            unit: displayUnit,
            isBatch,
            sources: [{ recipeName: recipe.name, multiplierLabel }],
          });
        }
      }
    }

    const allItems = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
    return {
      batchTotals: allItems.filter((item) => item.isBatch),
      rawTotals: allItems.filter((item) => !item.isBatch),
    };
  }, [selectedEntries]);

  const totalSelectedDishes = selectedEntries.length;
  const totalCombinedItems = batchTotals.length + rawTotals.length;

  const adjustQty = (recipe: PrepListRecipe, delta: number) => {
    const step = recipe.base_yield_quantity > 0 ? recipe.base_yield_quantity : 1;
    setQuantities((prev) => {
      const current = prev[recipe.id] || 0;
      const next = Math.max(0, Math.round((current + delta * step) * 100) / 100);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[recipe.id];
        return copy;
      }
      return { ...prev, [recipe.id]: next };
    });
  };

  const toggleChecked = (key: string) => {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleClear = () => {
    setQuantities({});
    setChecked({});
    setActiveTab("select");
  };

  const buildPlainTextSummary = (): string => {
    const lines: string[] = ["RECIPE VAULT — BATCH PREP LIST", ""];
    lines.push("Selected Recipes:");
    for (const { recipe, targetQty } of selectedEntries) {
      lines.push(`- ${recipe.name} (${recipe.station_assignment}): ${targetQty} ${recipe.base_yield_unit}`);
    }
    if (batchTotals.length > 0) {
      lines.push("", "House Batch Sauces / Sub-Recipes:");
      for (const item of batchTotals) {
        lines.push(`${checked[item.key] ? "[x]" : "[ ]"} ${item.name} — ${formatScaledQuantity(item.quantity, item.unit)}`);
      }
    }
    if (rawTotals.length > 0) {
      lines.push("", "Combined Ingredients:");
      for (const item of rawTotals) {
        lines.push(`${checked[item.key] ? "[x]" : "[ ]"} ${item.name} — ${formatScaledQuantity(item.quantity, item.unit)}`);
      }
    }
    return lines.join("\n");
  };

  const handleCopy = async () => {
    if (selectedEntries.length === 0) return;
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable in restricted contexts
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Batch Prep List"
    >
      <div
        ref={dialogRef}
        className="bg-[#242427] border border-white/[0.10] rounded-[20px] w-full max-w-4xl sm:max-w-[800px] max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-4 md:p-5 border-b border-[var(--color-border)] bg-[var(--color-elevated)]/40">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[var(--kitchen-accent)] shrink-0" aria-hidden="true" />
              <h3 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-tight text-[var(--color-text-1)] leading-none">
                Batch Prep List
              </h3>
            </div>
            <p className="font-body text-xs md:text-sm text-[var(--color-text-2)] mt-1">
              Pick recipes and shift quantities to calculate combined ingredient totals.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close prep list"
            className="min-w-[48px] min-h-[48px] w-12 h-12 -mr-2 -mt-1 flex items-center justify-center rounded-[12px] text-[var(--color-text-2)] hover:text-[#f7f5f0] hover:bg-white/[0.06] cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 md:px-5 py-2.5 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
          <div
            role="tablist"
            aria-label="Prep list view"
            className="flex items-center h-[36px] px-[3px] rounded-[10px] bg-[#1c1c1f] border border-white/[0.10] dark:border-white/[0.12] w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "select"}
              onClick={() => setActiveTab("select")}
              className="flex-1 inline-flex items-center justify-center min-h-[48px] -my-[6px] cursor-pointer"
            >
              <span
                className={`w-full h-[28px] px-2.5 rounded-[7px] inline-flex items-center justify-center text-[13px] font-semibold leading-none transition-all truncate ${
                  activeTab === "select"
                    ? "bg-[#242427] dark:bg-[#35353c] text-[#f7f5f0] shadow-[0_1px_4px_rgba(27,26,24,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)]"
                    : "text-[#8f8b83] hover:text-[#f7f5f0]"
                }`}
              >
                1. Pick Recipes ({totalSelectedDishes})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "totals"}
              onClick={() => setActiveTab("totals")}
              className="flex-1 inline-flex items-center justify-center min-h-[48px] -my-[6px] cursor-pointer"
            >
              <span
                className={`w-full h-[28px] px-2.5 rounded-[7px] inline-flex items-center justify-center text-[13px] font-semibold leading-none transition-all truncate ${
                  activeTab === "totals"
                    ? "bg-[#242427] dark:bg-[#35353c] text-[#f7f5f0] shadow-[0_1px_4px_rgba(27,26,24,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)]"
                    : "text-[#8f8b83] hover:text-[#f7f5f0]"
                }`}
              >
                2. Totals ({totalCombinedItems})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
          {activeTab === "select" ? (
            <>
              {/* Search & Station filter */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--color-text-2)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search recipes by name or station..."
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-[12px] bg-[#161618] border border-white/[0.10] text-sm text-[#f7f5f0] placeholder:text-[#a6a29a] outline-none focus:border-[#f2a65a]"
                  />
                </div>
                <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                  {stationOptions.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStationFilter(st)}
                      className={`min-h-[48px] px-3.5 rounded-[12px] border font-mono text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap shrink-0 cursor-pointer ${
                        stationFilter === st
                          ? "bg-[#f2a65a] text-[#161618] border-[#f2a65a]"
                          : "bg-[#161618] text-[#f7f5f0] border-white/[0.08] hover:bg-white/[0.06]"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recipe list with steppers */}
              {filteredRecipes.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-[var(--color-border)] rounded-[8px] font-mono text-xs uppercase tracking-wider text-[var(--color-text-2)]">
                  No matching recipes
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredRecipes.map((recipe) => {
                    const qty = quantities[recipe.id] || 0;
                    const stKey = (recipe.station_assignment || "OTHER").toUpperCase();
                    const stColor = stationColors[stKey] || stationColors.OTHER || "#59616A";

                    return (
                      <div
                        key={recipe.id}
                        className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-[8px] border-[1.5px] transition-colors ${
                          qty > 0
                            ? "border-[var(--color-text-1)] bg-[var(--color-elevated)]/40"
                            : "border-[var(--color-border)] bg-[var(--color-surface)]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: stColor }}
                              aria-hidden="true"
                            />
                            <span className="font-body text-[15px] font-semibold text-[var(--color-text-1)] truncate">
                              {recipe.name}
                            </span>
                            {recipe.type === "batch" && (
                              <span className="px-1.5 py-0.5 rounded-[4px] border border-[var(--warning)]/40 bg-[var(--warning)]/10 font-mono text-[10px] font-bold uppercase text-[var(--warning)]">
                                BATCH
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-[var(--color-text-2)] mt-0.5">
                            {recipe.station_assignment} · Base: {recipe.base_yield_quantity} {recipe.base_yield_unit} ·{" "}
                            {recipe.ingredients?.length || 0} items
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => adjustQty(recipe, -1)}
                            disabled={qty === 0}
                            aria-label={`Decrease ${recipe.name}`}
                            className="min-w-[48px] min-h-[48px] rounded-[12px] border border-white/[0.10] bg-[#161618] flex items-center justify-center text-[#f7f5f0] hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="min-w-[68px] text-center font-mono text-xs font-bold text-[var(--color-text-1)]">
                            {qty > 0 ? `${qty} ${recipe.base_yield_unit}` : "0"}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustQty(recipe, 1)}
                            aria-label={`Increase ${recipe.name}`}
                            className="min-w-[48px] min-h-[48px] rounded-[12px] bg-[#f2a65a] flex items-center justify-center text-[#161618] hover:opacity-90 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : selectedEntries.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-white/[0.14] rounded-[16px] space-y-3">
              <p className="font-body text-sm text-[var(--color-text-2)]">
                Add at least one recipe on tab 1 to generate your combined prep totals.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("select")}
                className="min-h-[48px] px-4 rounded-[12px] border border-white/[0.12] bg-[#161618] font-mono text-xs font-semibold uppercase text-[#f7f5f0] hover:bg-white/[0.06] cursor-pointer"
              >
                Pick Recipes
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Selected summary */}
              <div className="p-3.5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-base)]/50">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-2)] mb-2">
                  Shift Plan ({selectedEntries.length} recipe{selectedEntries.length === 1 ? "" : "s"})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedEntries.map(({ recipe, targetQty }) => (
                    <span
                      key={recipe.id}
                      className="px-2.5 py-1 rounded-[4px] border border-[var(--color-border)] bg-[var(--color-surface)] font-mono text-[11px] font-semibold text-[var(--color-text-1)]"
                    >
                      {recipe.name}: {targetQty} {recipe.base_yield_unit}
                    </span>
                  ))}
                </div>
              </div>

              {/* House Batch Sauces section */}
              {batchTotals.length > 0 && (
                <section aria-label="House batch sauces and sub-recipes" className="space-y-2">
                  <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--warning)]">
                    House Batch Sauces / Sub-Recipes ({batchTotals.length})
                  </h4>
                  <div className="space-y-1.5">
                    {batchTotals.map((item) => {
                      const isDone = !!checked[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => toggleChecked(item.key)}
                          aria-pressed={isDone}
                          className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] border text-left cursor-pointer transition-colors ${
                            isDone
                              ? "border-[var(--color-border)] bg-[var(--color-base)]/40 opacity-65"
                              : "border-[var(--warning)]/40 bg-[var(--warning)]/5 hover:border-[var(--warning)]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 w-5 h-5 rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0 ${
                                isDone
                                  ? "bg-[var(--color-green)] border-[var(--color-green)] text-white"
                                  : "border-[var(--color-text-2)] bg-[var(--color-surface)]"
                              }`}
                            >
                              {isDone && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <div className="min-w-0">
                              <div className={`font-body text-sm font-semibold text-[var(--color-text-1)] ${isDone ? "line-through" : ""}`}>
                                {item.name}
                              </div>
                              <div className="font-mono text-[10px] text-[var(--color-text-2)] truncate">
                                For: {item.sources.map((s) => s.multiplierLabel).join(", ")}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-sm font-bold text-[var(--color-text-1)] shrink-0">
                            {formatScaledQuantity(item.quantity, item.unit)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Combined Raw Ingredients */}
              <section aria-label="Combined raw ingredients" className="space-y-2">
                <h4 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-2)]">
                  Combined Raw Ingredients ({rawTotals.length})
                </h4>
                <div className="space-y-1.5">
                  {rawTotals.map((item) => {
                    const isDone = !!checked[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleChecked(item.key)}
                        aria-pressed={isDone}
                        className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] border text-left cursor-pointer transition-colors ${
                          isDone
                            ? "border-[var(--color-border)] bg-[var(--color-base)]/40 opacity-65"
                            : "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-text-1)]"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0 ${
                              isDone
                                ? "bg-[var(--color-green)] border-[var(--color-green)] text-white"
                                : "border-[var(--color-text-2)] bg-[var(--color-surface)]"
                            }`}
                          >
                            {isDone && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <div className="min-w-0">
                            <div className={`font-body text-sm font-semibold text-[var(--color-text-1)] ${isDone ? "line-through" : ""}`}>
                              {item.name}
                            </div>
                            <div className="font-mono text-[10px] text-[var(--color-text-2)] truncate">
                              For: {item.sources.map((s) => s.multiplierLabel).join(", ")}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-bold text-[var(--color-text-1)] shrink-0">
                          {formatScaledQuantity(item.quantity, item.unit)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 md:p-5 border-t border-[var(--color-border)] bg-[var(--color-elevated)]/40">
          <button
            type="button"
            onClick={handleClear}
            disabled={totalSelectedDishes === 0}
            className="min-h-[48px] px-3.5 rounded-[12px] border border-white/[0.10] bg-[#161618] font-mono text-xs font-semibold uppercase text-[var(--color-text-2)] hover:text-[#f7f5f0] hover:bg-white/[0.06] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>

          <div className="flex items-center gap-2">
            {activeTab === "select" ? (
              <button
                type="button"
                onClick={() => setActiveTab("totals")}
                disabled={totalSelectedDishes === 0}
                className="min-h-[48px] px-5 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-bold inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <span>View Totals ({totalCombinedItems})</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={totalSelectedDishes === 0}
                  className="min-h-[48px] px-4 rounded-[12px] border border-white/[0.10] bg-[#161618] font-mono text-xs font-semibold uppercase text-[#f7f5f0] hover:bg-white/[0.06] inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[var(--color-green)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={totalSelectedDishes === 0}
                  className="min-h-[48px] px-4 rounded-[12px] bg-[#f2a65a] text-[#161618] font-mono text-xs font-bold uppercase inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
