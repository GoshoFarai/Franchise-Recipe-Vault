import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { Search, X, Check } from "lucide-react";

export interface BriefingJumpRecipe {
  id: string;
  name: string;
  tags?: string[];
}

interface BriefingJumpSheetProps {
  open: boolean;
  stationName: string;
  stationColor: string;
  stationTextColor: string;
  recipes: BriefingJumpRecipe[];
  currentIndex: number;
  onSelect: (deckIndex: number) => void;
  onClose: () => void;
}

type SheetRow =
  | { kind: "header"; key: string; label: string; count: number; offset: number; height: number }
  | { kind: "recipe"; key: string; recipe: BriefingJumpRecipe; deckIndex: number; offset: number; height: number };

const HEADER_ROW_HEIGHT = 36;
const RECIPE_ROW_HEIGHT = 60;
const VIRTUALIZE_THRESHOLD = 30;
const OVERSCAN_ROWS = 6;

const getFirstNonStationTag = (tags: string[] | undefined, normalizedStation: string): string => {
  if (!Array.isArray(tags)) return "Other";
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (trimmed && trimmed.toUpperCase() !== normalizedStation) {
      return trimmed;
    }
  }
  return "Other";
};

export function BriefingJumpSheet({
  open,
  stationName,
  stationColor,
  stationTextColor,
  recipes,
  currentIndex,
  onSelect,
  onClose,
}: BriefingJumpSheetProps) {
  const [query, setQuery] = useState("");
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(420);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const normalizedStation = stationName.trim().toUpperCase();

  useEffect(() => {
    if (!open) {
      setQuery("");
      setScrollTop(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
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
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, onClose]);

  const { rows, totalHeight, recipeCount, currentRowOffset } = useMemo(() => {
    const trimmedQuery = query.trim().toLowerCase();
    const groups = new Map<string, { label: string; items: { recipe: BriefingJumpRecipe; deckIndex: number }[] }>();
    let matchedRecipes = 0;

    recipes.forEach((recipe, deckIndex) => {
      if (trimmedQuery && !recipe.name.toLowerCase().includes(trimmedQuery)) {
        return;
      }
      matchedRecipes += 1;
      const categoryLabel = getFirstNonStationTag(recipe.tags, normalizedStation);
      const groupKey = categoryLabel.toUpperCase();
      let group = groups.get(groupKey);
      if (!group) {
        group = { label: categoryLabel, items: [] };
        groups.set(groupKey, group);
      }
      group.items.push({ recipe, deckIndex });
    });

    const flatRows: SheetRow[] = [];
    let offset = 0;
    let activeOffset: number | null = null;

    groups.forEach((group, groupKey) => {
      flatRows.push({
        kind: "header",
        key: `hdr:${groupKey}`,
        label: group.label,
        count: group.items.length,
        offset,
        height: HEADER_ROW_HEIGHT,
      });
      offset += HEADER_ROW_HEIGHT;

      group.items.forEach(({ recipe, deckIndex }) => {
        if (deckIndex === currentIndex) {
          activeOffset = offset;
        }
        flatRows.push({
          kind: "recipe",
          key: `rec:${recipe.id}:${deckIndex}`,
          recipe,
          deckIndex,
          offset,
          height: RECIPE_ROW_HEIGHT,
        });
        offset += RECIPE_ROW_HEIGHT;
      });
    });

    return {
      rows: flatRows,
      totalHeight: offset,
      recipeCount: matchedRecipes,
      currentRowOffset: activeOffset,
    };
  }, [recipes, query, normalizedStation, currentIndex]);

  const shouldVirtualize = recipeCount > VIRTUALIZE_THRESHOLD;

  useEffect(() => {
    if (!open) return;
    const listEl = listRef.current;
    if (!listEl) return;

    const syncViewport = () => {
      setViewportHeight(listEl.clientHeight || 420);
    };
    syncViewport();

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncViewport) : null;
    resizeObserver?.observe(listEl);

    if (currentRowOffset !== null && !query.trim()) {
      const targetScroll = Math.max(0, currentRowOffset - listEl.clientHeight / 3);
      listEl.scrollTop = targetScroll;
      setScrollTop(targetScroll);
    } else {
      listEl.scrollTop = 0;
      setScrollTop(0);
    }

    return () => {
      resizeObserver?.disconnect();
    };
  }, [open, shouldVirtualize, query, currentRowOffset]);

  const handleListScroll = useCallback(() => {
    if (!shouldVirtualize) return;
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      if (listRef.current) {
        setScrollTop(listRef.current.scrollTop);
      }
    });
  }, [shouldVirtualize]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const visibleRows = useMemo(() => {
    if (!shouldVirtualize) return rows;
    const startY = Math.max(0, scrollTop);
    const endY = startY + viewportHeight;

    let firstIdx = 0;
    while (firstIdx < rows.length && rows[firstIdx].offset + rows[firstIdx].height < startY) {
      firstIdx += 1;
    }
    let lastIdx = firstIdx;
    while (lastIdx < rows.length && rows[lastIdx].offset <= endY) {
      lastIdx += 1;
    }

    const from = Math.max(0, firstIdx - OVERSCAN_ROWS);
    const to = Math.min(rows.length, lastIdx + OVERSCAN_ROWS);
    return rows.slice(from, to);
  }, [rows, shouldVirtualize, scrollTop, viewportHeight]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col justify-end sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Jump to recipe in ${stationName}`}
    >
      <div
        className="absolute inset-0 bg-black/65"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-md sm:max-w-[520px] mx-auto bg-surface border border-[var(--briefing-border)] rounded-t-[16px] sm:rounded-[12px] flex flex-col max-h-[82dvh] overflow-hidden"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
      >
        <div className="px-4 pt-3 pb-3 border-b border-[var(--briefing-border)] space-y-3 shrink-0">
          <div className="w-10 h-1 rounded-full bg-[var(--briefing-border)] mx-auto sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: stationColor }}
              />
              <h3 className="font-display text-xl font-extrabold uppercase tracking-[0.06em] text-text-1 truncate">
                Jump to Recipe
              </h3>
              <span className="text-[12px] font-mono font-semibold text-[var(--briefing-muted)] shrink-0">
                ({recipeCount})
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close jump to sheet"
              className="min-w-[48px] min-h-[48px] w-12 h-12 -mr-2 rounded-[12px] text-[var(--briefing-muted)] hover:text-text-1 hover:bg-black/5 dark:hover:bg-white/[0.06] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[var(--briefing-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${stationName.toLowerCase()} recipes...`}
              aria-label="Filter recipes by name"
              className="w-full min-h-[48px] pl-9 pr-12 rounded-[8px] bg-[var(--briefing-row-bg)] border border-[var(--briefing-border)] text-sm text-text-1 placeholder:text-[var(--briefing-muted)] focus:outline-none focus:border-[var(--briefing-muted)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="min-w-[48px] min-h-[48px] absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center text-[var(--briefing-muted)] hover:text-text-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div
          ref={listRef}
          onScroll={handleListScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-[var(--briefing-muted)]">
                No recipes match &ldquo;{query.trim()}&rdquo;.
              </p>
            </div>
          ) : shouldVirtualize ? (
            <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
              {visibleRows.map((row) =>
                row.kind === "header" ? (
                  <div
                    key={row.key}
                    className="w-full px-4 flex items-center justify-between bg-[var(--briefing-row-bg)] border-b border-[var(--briefing-border)]"
                    style={{
                      position: "absolute",
                      top: `${row.offset}px`,
                      left: 0,
                      right: 0,
                      height: `${row.height}px`,
                    }}
                  >
                    <span className="text-[12px] font-mono font-semibold text-[var(--briefing-muted)] uppercase tracking-[0.08em] truncate">
                      {row.label}
                    </span>
                    <span className="text-[12px] font-mono text-[var(--briefing-muted)] shrink-0 ml-2">
                      {row.count}
                    </span>
                  </div>
                ) : (
                  <button
                    key={row.key}
                    type="button"
                    aria-current={row.deckIndex === currentIndex ? "true" : undefined}
                    onClick={() => {
                      onSelect(row.deckIndex);
                      onClose();
                    }}
                    className={`w-full min-h-[56px] px-4 flex items-center justify-between gap-3 text-left border-b border-[var(--briefing-border)] transition-colors cursor-pointer ${
                      row.deckIndex === currentIndex
                        ? "bg-[var(--briefing-chip-bg)]"
                        : "bg-surface hover:bg-[var(--briefing-row-bg)]"
                    }`}
                    style={{
                      position: "absolute",
                      top: `${row.offset}px`,
                      left: 0,
                      right: 0,
                      height: `${row.height}px`,
                      borderLeft:
                        row.deckIndex === currentIndex
                          ? `4px solid ${stationColor}`
                          : "4px solid transparent",
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-[12px] font-mono font-semibold text-[var(--briefing-muted)] w-8 shrink-0">
                        #{row.deckIndex + 1}
                      </span>
                      <span className="text-sm font-medium text-text-1 truncate">
                        {row.recipe.name}
                      </span>
                    </div>
                    {row.deckIndex === currentIndex && (
                      <span
                        className="inline-flex items-center gap-1 text-[12px] font-mono font-semibold uppercase tracking-[0.06em] shrink-0"
                        style={{ color: stationTextColor }}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Current
                      </span>
                    )}
                  </button>
                )
              )}
            </div>
          ) : (
            <div>
              {rows.map((row) =>
                row.kind === "header" ? (
                  <div
                    key={row.key}
                    className="w-full h-[36px] px-4 flex items-center justify-between bg-[var(--briefing-row-bg)] border-b border-[var(--briefing-border)]"
                  >
                    <span className="text-[12px] font-mono font-semibold text-[var(--briefing-muted)] uppercase tracking-[0.08em] truncate">
                      {row.label}
                    </span>
                    <span className="text-[12px] font-mono text-[var(--briefing-muted)] shrink-0 ml-2">
                      {row.count}
                    </span>
                  </div>
                ) : (
                  <button
                    key={row.key}
                    type="button"
                    aria-current={row.deckIndex === currentIndex ? "true" : undefined}
                    onClick={() => {
                      onSelect(row.deckIndex);
                      onClose();
                    }}
                    className={`w-full min-h-[60px] px-4 py-2 flex items-center justify-between gap-3 text-left border-b border-[var(--briefing-border)] transition-colors cursor-pointer ${
                      row.deckIndex === currentIndex
                        ? "bg-[var(--briefing-chip-bg)]"
                        : "bg-surface hover:bg-[var(--briefing-row-bg)]"
                    }`}
                    style={{
                      borderLeft:
                        row.deckIndex === currentIndex
                          ? `4px solid ${stationColor}`
                          : "4px solid transparent",
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-[12px] font-mono font-semibold text-[var(--briefing-muted)] w-8 shrink-0">
                        #{row.deckIndex + 1}
                      </span>
                      <span className="text-sm font-medium text-text-1 truncate">
                        {row.recipe.name}
                      </span>
                    </div>
                    {row.deckIndex === currentIndex && (
                      <span
                        className="inline-flex items-center gap-1 text-[12px] font-mono font-semibold uppercase tracking-[0.06em] shrink-0"
                        style={{ color: stationTextColor }}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        Current
                      </span>
                    )}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
