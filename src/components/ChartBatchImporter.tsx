import React, { useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
  X,
  AlertTriangle,
  Link2,
  ArrowRightLeft,
} from "lucide-react";
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db, isFirebaseConfigured } from "../firebase";
import {
  CUP_MEASURE_LEGEND,
  DEL_FORNO_PASTA_MAY_2026,
  ExistingBatchRecipeLike,
  ImportRecipeDraft,
  linkIngredientsToBatchRecipes,
} from "../data/pastaChartImport";
import { DEL_FORNO_LIGHT_MEALS_MAY_2026 } from "../data/lightMealsChartImport";

interface ChartBatchImporterProps {
  isOpen: boolean;
  onClose: () => void;
  userUid: string;
  existingRecipes: Array<ExistingBatchRecipeLike & { id: string; name: string; station_assignment?: string }>;
  allergenColors: Record<string, string>;
  onImportComplete?: (count: number) => void;
}

const STATIONS = ["Sauté", "Pizza", "Grill", "Fryer", "Prep", "Salad", "Bar", "Cold Line"] as const;

async function compressChartImageForAi(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read selected image file."));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image file."));
    el.src = dataUrl;
  });

  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");
  ctx.drawImage(img, 0, 0, width, height);

  const compressedUrl = canvas.toDataURL("image/jpeg", 0.82);
  const base64 = compressedUrl.replace(/^data:image\/jpeg;base64,/, "");
  return { base64, mimeType: "image/jpeg", previewUrl: compressedUrl };
}

const normalizeTitle = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export const ChartBatchImporter: React.FC<ChartBatchImporterProps> = ({
  isOpen,
  onClose,
  userUid,
  existingRecipes,
  allergenColors,
  onImportComplete,
}) => {
  const [sourceMode, setSourceMode] = useState<"pasta" | "light_meals" | "scan">("light_meals");
  const [defaultStation, setDefaultStation] = useState<string>("Sauté");
  const [drafts, setDrafts] = useState<ImportRecipeDraft[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [movingStation, setMovingStation] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pastaPresetNamesSet = useMemo(
    () => new Set(DEL_FORNO_PASTA_MAY_2026.map((r) => normalizeTitle(r.name))),
    []
  );

  const pastasUnderPizza = useMemo(
    () =>
      existingRecipes.filter(
        (r) =>
          pastaPresetNamesSet.has(normalizeTitle(r.name)) &&
          (r.station_assignment || "").trim().toLowerCase() === "pizza"
      ),
    [existingRecipes, pastaPresetNamesSet]
  );

  const handleMovePastasToSaute = async () => {
    if (pastasUnderPizza.length === 0 || movingStation) return;
    setImportError(null);
    setImportSuccess(null);

    if (!isFirebaseConfigured || !db) {
      setImportError("Firebase is not configured on this deployment. Check your VITE_FIREBASE_* environment variables.");
      return;
    }

    setMovingStation(true);
    let movedCount = 0;
    try {
      for (const recipe of pastasUnderPizza) {
        await updateDoc(doc(db, "recipes", recipe.id), {
          station_assignment: "Sauté",
          updatedAt: serverTimestamp(),
        });
        movedCount += 1;
      }
      setImportSuccess(`Moved ${movedCount} pasta recipe${movedCount === 1 ? "" : "s"} from Pizza to Sauté.`);
      onImportComplete?.(movedCount);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update stations.";
      setImportError(
        msg.toLowerCase().includes("permission")
          ? `Moved ${movedCount}/${pastasUnderPizza.length} before permission error. Make sure you are signed in as the author or an admin.`
          : `Moved ${movedCount}/${pastasUnderPizza.length}: ${msg}`
      );
    } finally {
      setMovingStation(false);
    }
  };

  const existingNamesSet = useMemo(
    () => new Set(existingRecipes.map((r) => normalizeTitle(r.name))),
    [existingRecipes]
  );

  const existingBatches = useMemo(
    () => existingRecipes.filter((r) => r.type === "batch"),
    [existingRecipes]
  );

  const hydrateDraftsWithBatchLinks = (raw: ImportRecipeDraft[]) =>
    raw.map((draft) => {
      const isDuplicate = existingNamesSet.has(normalizeTitle(draft.name));
      return {
        ...draft,
        selected: skipDuplicates ? !isDuplicate : draft.selected,
        ingredients: linkIngredientsToBatchRecipes(draft.ingredients, existingBatches),
      };
    });

  const handleLoadPastaPreset = () => {
    setSourceMode("pasta");
    setScanError(null);
    setImportError(null);
    setImportSuccess(null);
    setDrafts(hydrateDraftsWithBatchLinks(DEL_FORNO_PASTA_MAY_2026));
    setExpandedId(DEL_FORNO_PASTA_MAY_2026[0]?.draftId || null);
  };

  const handleLoadLightMealsPreset = () => {
    setSourceMode("light_meals");
    setScanError(null);
    setImportError(null);
    setImportSuccess(null);
    setDrafts(hydrateDraftsWithBatchLinks(DEL_FORNO_LIGHT_MEALS_MAY_2026));
    setExpandedId(DEL_FORNO_LIGHT_MEALS_MAY_2026[0]?.draftId || null);
  };

  const handleChartUpload = async (file: File) => {
    setScanError(null);
    setImportError(null);
    setImportSuccess(null);
    setScanning(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 45000);
    try {
      const { base64, mimeType, previewUrl } = await compressChartImageForAi(file);
      setScanPreview(previewUrl);

      const res = await fetch("/api/ai/parse-chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          defaultStation,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") || "";
      const rawText = await res.text();
      if (!contentType.includes("application/json")) {
        throw new Error(
          rawText.trim().startsWith("<!") || rawText.trim().startsWith("<html")
            ? "Chart scanner API route returned a web page instead of JSON (check Vercel /api/ rewrite and deployment)."
            : `Chart scanner returned unexpected status ${res.status}. Please try again.`
        );
      }

      let payload: { error?: string; recipes?: ImportRecipeDraft[] } = {};
      try {
        payload = JSON.parse(rawText);
      } catch {
        throw new Error("Chart scanner returned invalid JSON. Please retry.");
      }

      if (!res.ok) {
        throw new Error(payload?.error || `Failed to read wall chart photo (HTTP ${res.status}).`);
      }

      const parsed: ImportRecipeDraft[] = Array.isArray(payload?.recipes) ? payload.recipes : [];
      if (parsed.length === 0) {
        throw new Error("No recipes were detected in that photo. Try cropping closer or improving lighting.");
      }

      const hydrated = hydrateDraftsWithBatchLinks(parsed);
      setDrafts(hydrated);
      setExpandedId(hydrated[0]?.draftId || null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setScanError("Scanning timed out after 45s. Try a smaller or cropped photo and retry.");
      } else {
        setScanError(err instanceof Error ? err.message : "Could not scan chart photo.");
      }
    } finally {
      window.clearTimeout(timeoutId);
      setScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const batchLinkStats = useMemo(() => {
    let totalBatchIngs = 0;
    let linkedCount = 0;
    const unlinkedNames = new Set<string>();
    for (const d of drafts) {
      for (const ing of d.ingredients) {
        if (ing.type === "batch_recipe") {
          totalBatchIngs += 1;
          if (ing.linkedBatchId) {
            linkedCount += 1;
          } else {
            unlinkedNames.add(ing.name);
          }
        }
      }
    }
    return { totalBatchIngs, linkedCount, unlinkedNames: Array.from(unlinkedNames) };
  }, [drafts]);

  const selectedDrafts = useMemo(
    () =>
      drafts.filter((d) => {
        if (!d.selected) return false;
        if (skipDuplicates && existingNamesSet.has(normalizeTitle(d.name))) return false;
        return true;
      }),
    [drafts, skipDuplicates, existingNamesSet]
  );

  const duplicateCount = useMemo(
    () => drafts.filter((d) => existingNamesSet.has(normalizeTitle(d.name))).length,
    [drafts, existingNamesSet]
  );

  const updateDraft = (draftId: string, patch: Partial<ImportRecipeDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.draftId === draftId ? { ...d, ...patch } : d)));
  };

  const toggleAllergen = (draftId: string, allergen: string) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.draftId !== draftId) return d;
        const exists = d.allergens.includes(allergen);
        return {
          ...d,
          allergens: exists ? d.allergens.filter((a) => a !== allergen) : [...d.allergens, allergen],
        };
      })
    );
  };

  const handleBulkImport = async () => {
    if (selectedDrafts.length === 0 || importing) return;
    setImportError(null);
    setImportSuccess(null);

    if (!isFirebaseConfigured || !db) {
      setImportError("Firebase is not configured on this deployment. Check your VITE_FIREBASE_* environment variables.");
      return;
    }

    setImporting(true);
    setImportProgress({ done: 0, total: selectedDrafts.length });

    let savedCount = 0;
    let currentRecipeName = "";
    try {
      for (const draft of selectedDrafts) {
        const cleanName = draft.name.trim().slice(0, 200);
        if (!cleanName) continue;
        currentRecipeName = cleanName;

        const cleanIngredients = draft.ingredients
          .filter((ing) => typeof ing.name === "string" && ing.name.trim().length > 0)
          .slice(0, 100)
          .map((ing, iIdx) => {
            const base: Record<string, unknown> = {
              id: ing.id || `ing-${iIdx}`,
              name: ing.name.trim().slice(0, 120),
              quantity: Number.isFinite(ing.quantity) && ing.quantity > 0 ? ing.quantity : 1,
              unit: (ing.unit || "").trim().slice(0, 50) || "unit",
              type: ing.type === "batch_recipe" ? "batch_recipe" : "raw",
            };
            if (ing.type === "batch_recipe" && typeof ing.batchFraction === "number" && Number.isFinite(ing.batchFraction)) {
              base.batchFraction = ing.batchFraction;
            }
            return base;
          });

        const cleanSteps = draft.steps
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 50);

        const cleanStation = (draft.station_assignment || defaultStation || "Prep").trim().slice(0, 50) || "Prep";
        const cleanYieldUnit = (draft.base_yield_unit || "").trim().slice(0, 50) || "order";
        const cleanYieldQty =
          typeof draft.base_yield_quantity === "number" &&
          Number.isFinite(draft.base_yield_quantity) &&
          draft.base_yield_quantity > 0
            ? draft.base_yield_quantity
            : 1;
        const cleanMinTemp = Number(draft.food_safety_metadata?.min_temp);
        const cleanHoldTime = Number(draft.food_safety_metadata?.hold_time);
        const cleanHoldMins = Number(draft.food_safety_metadata?.hold_time_minutes);

        await addDoc(collection(db, "recipes"), {
          name: cleanName,
          description: (draft.description || "").trim().slice(0, 2000),
          base_yield_quantity: cleanYieldQty,
          base_yield_unit: cleanYieldUnit,
          station_assignment: cleanStation,
          food_safety_metadata: {
            min_temp: Number.isFinite(cleanMinTemp) ? cleanMinTemp : 74,
            temp_unit: draft.food_safety_metadata?.temp_unit || "C",
            hold_time: Number.isFinite(cleanHoldTime) ? cleanHoldTime : 0,
            hold_time_minutes: Number.isFinite(cleanHoldMins) ? cleanHoldMins : 15,
          },
          ingredients: cleanIngredients,
          steps: cleanSteps.length > 0 ? cleanSteps : ["Assemble and serve per chart spec."],
          tags: draft.tags.map((t) => t.trim().slice(0, 40)).filter(Boolean).slice(0, 20),
          allergens: draft.allergens.map((a) => a.trim().toLowerCase()).filter(Boolean).slice(0, 10),
          type: draft.type === "batch" ? "batch" : "menu",
          authorUid: userUid,
          createdAt: serverTimestamp(),
        });

        savedCount += 1;
        setImportProgress({ done: savedCount, total: selectedDrafts.length });
      }

      setImportSuccess(`Imported ${savedCount} recipe${savedCount === 1 ? "" : "s"} into Recipe Vault.`);
      setDrafts((prev) =>
        prev.map((d) =>
          selectedDrafts.some((s) => s.draftId === d.draftId) ? { ...d, selected: false } : d
        )
      );
      onImportComplete?.(savedCount);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : "Batch import failed.";
      const prefix = currentRecipeName ? `"${currentRecipeName}" — ` : "";
      setImportError(
        msg.toLowerCase().includes("permission") || code === "permission-denied"
          ? `Saved ${savedCount}/${selectedDrafts.length}. Failed on ${prefix}Firestore rejected the write (permission-denied). Confirm your latest firestore.rules are published and you are signed in as an authorized chef/admin.`
          : `Saved ${savedCount}/${selectedDrafts.length}. Failed on ${prefix}${code ? `[${code}] ` : ""}${msg}`
      );
    } finally {
      setImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Bulk Chart Importer"
    >
      <div className="bg-[#242427] border border-white/[0.10] rounded-[20px] w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 md:p-6 border-b border-border bg-elevated/30">
          <div>
            <h3 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-tight text-text-1">
              Bulk Chart Importer
            </h3>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-2 mt-1">
              Load the Del Forno Pasta Chart or scan any future wall chart photo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close importer"
            className="min-w-[48px] min-h-[48px] w-12 h-12 -mr-2 -mt-1 flex items-center justify-center rounded-[12px] text-[#a9a59d] hover:text-[#f7f5f0] hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
          {/* Cup Legend */}
          <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-[8px] border border-border bg-base/50">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-text-1">
              <Info className="w-4 h-4 text-amber shrink-0" />
              <span>Cup Legend:</span>
            </div>
            {CUP_MEASURE_LEGEND.map((item) => (
              <span
                key={item.code}
                className="px-2.5 py-1 rounded-[4px] border border-border bg-surface font-mono text-[11px] font-bold text-text-1"
              >
                {item.code} = {item.label}
              </span>
            ))}
          </div>

          {/* One-click station fix for previously imported pasta recipes */}
          {pastasUnderPizza.length > 0 && (
            <div className="p-4 rounded-[8px] border-[1.5px] border-amber bg-amber/10 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-display text-lg font-extrabold uppercase text-text-1 leading-tight">
                  Fix Station: {pastasUnderPizza.length} Pasta Recipe{pastasUnderPizza.length === 1 ? "" : "s"} Under Pizza
                </div>
                <p className="font-mono text-[11px] text-text-2 mt-1">
                  Move all imported Del Forno pasta recipes from <strong>Pizza</strong> to <strong>Sauté</strong> in one click.
                </p>
              </div>
              <button
                type="button"
                disabled={movingStation || importing}
                onClick={handleMovePastasToSaute}
                className="min-h-[48px] px-5 rounded-[6px] border-[1.5px] border-text-1 bg-[var(--kitchen-accent)] text-[var(--kitchen-ink)] font-display text-base font-extrabold uppercase tracking-[0.06em] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {movingStation ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Moving...</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-4 h-4" />
                    <span>Move {pastasUnderPizza.length} to Sauté</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleLoadPastaPreset}
              className={`min-h-[56px] p-4 rounded-[8px] border-[1.5px] text-left transition-colors cursor-pointer flex items-center gap-3 ${
                sourceMode === "pasta" && drafts.length > 0
                  ? "border-text-1 bg-elevated"
                  : "border-border bg-base hover:border-text-1"
              }`}
            >
              <FileSpreadsheet className="w-5 h-5 text-amber shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold uppercase text-text-1 leading-tight">
                  Pasta Chart (24)
                </div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-text-2 mt-0.5">
                  May 2026 · Station: Sauté
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleLoadLightMealsPreset}
              className={`min-h-[56px] p-4 rounded-[8px] border-[1.5px] text-left transition-colors cursor-pointer flex items-center gap-3 ${
                sourceMode === "light_meals" && drafts.length > 0
                  ? "border-text-1 bg-elevated"
                  : "border-border bg-base hover:border-text-1"
              }`}
            >
              <FileSpreadsheet className="w-5 h-5 text-amber shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold uppercase text-text-1 leading-tight">
                  Light Meals & Sides (33)
                </div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-text-2 mt-0.5">
                  Burgers, Panuozzo, Kiddies & Sides
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceMode("scan");
                setScanError(null);
              }}
              className={`min-h-[56px] p-4 rounded-[8px] border-[1.5px] text-left transition-colors cursor-pointer flex items-center gap-3 ${
                sourceMode === "scan"
                  ? "border-text-1 bg-elevated"
                  : "border-border bg-base hover:border-text-1"
              }`}
            >
              <Camera className="w-5 h-5 text-amber shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold uppercase text-text-1 leading-tight">
                  Scan Chart Photo (AI)
                </div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-text-2 mt-0.5">
                  Future Salad, Pizza, Grill & Bar charts
                </div>
              </div>
            </button>
          </div>

          {/* Scan Upload Panel */}
          {sourceMode === "scan" && (
            <div className="p-4 md:p-5 rounded-[8px] border-[1.5px] border-dashed border-text-1/50 bg-base/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-text-2 block">
                    Default Station for Scanned Chart
                  </label>
                  <select
                    value={defaultStation}
                    onChange={(e) => setDefaultStation(e.target.value)}
                    className="min-h-[48px] bg-surface border-[1.5px] border-border rounded-[6px] px-3 font-mono text-sm text-text-1 outline-none focus:border-text-1"
                  >
                    {STATIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleChartUpload(file);
                  }}
                />
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[48px] px-5 rounded-[6px] border-[1.5px] border-text-1 bg-text-1 text-[var(--color-base)] font-display text-base font-bold uppercase tracking-[0.06em] inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Reading Chart...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Upload / Take Chart Photo</span>
                    </>
                  )}
                </button>
              </div>

              {scanPreview && (
                <div className="flex items-center gap-3">
                  <img
                    src={scanPreview}
                    alt="Uploaded wall chart preview"
                    className="w-24 h-18 object-cover rounded-[6px] border border-border"
                  />
                  <span className="font-mono text-[11px] text-text-2">
                    {scanning
                      ? "Extracting recipe names, ingredients, cup units, steps, tags & allergens..."
                      : "Photo loaded. Review extracted drafts below before importing."}
                  </span>
                </div>
              )}

              {scanError && (
                <div className="p-3 rounded-[6px] border border-red bg-red/10 text-red font-mono text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{scanError}</span>
                </div>
              )}
            </div>
          )}

          {/* Status Messages */}
          {importError && (
            <div className="p-3.5 rounded-[6px] border-[1.5px] border-red bg-red/10 text-red font-mono text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {importSuccess && (
            <div className="p-3.5 rounded-[6px] border-[1.5px] border-green bg-green/10 text-green font-mono text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{importSuccess}</span>
            </div>
          )}

          {/* Review Controls & List */}
          {drafts.length > 0 && (
            <div className="space-y-4">
              {/* Batch linking summary */}
              {batchLinkStats.totalBatchIngs > 0 && (
                <div className="p-3.5 rounded-[8px] border border-border bg-amber/5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase text-amber">
                    <Link2 className="w-4 h-4" />
                    <span>
                      Batch Sauces Linked: {batchLinkStats.linkedCount} / {batchLinkStats.totalBatchIngs} ingredient lines
                    </span>
                  </div>
                  {batchLinkStats.unlinkedNames.length > 0 && (
                    <p className="font-body text-xs text-text-2 leading-relaxed">
                      Flagged as <strong>BATCH</strong> (no matching Batch Recipe saved in Firestore yet):{" "}
                      {batchLinkStats.unlinkedNames.join(", ")}. You can still import now—each keeps its{" "}
                      <span className="font-mono">BATCH</span> badge.
                    </p>
                  )}
                </div>
              )}

              {/* Selection toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-border">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((prev) =>
                        prev.map((d) => ({
                          ...d,
                          selected: skipDuplicates ? !existingNamesSet.has(normalizeTitle(d.name)) : true,
                        }))
                      )
                    }
                    className="min-h-[48px] px-3 rounded-[6px] border border-border bg-base font-mono text-[11px] font-bold uppercase text-text-1 hover:border-text-1 cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrafts((prev) => prev.map((d) => ({ ...d, selected: false })))}
                    className="min-h-[48px] px-3 rounded-[6px] border border-border bg-base font-mono text-[11px] font-bold uppercase text-text-2 hover:border-text-1 cursor-pointer"
                  >
                    Clear
                  </button>
                  <label className="min-h-[48px] px-2 inline-flex items-center gap-2 font-mono text-[11px] uppercase text-text-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="w-4 h-4 accent-text-1"
                    />
                    <span>Skip duplicates ({duplicateCount})</span>
                  </label>
                </div>

                <span className="font-mono text-xs font-bold uppercase text-text-1">
                  {selectedDrafts.length} of {drafts.length} selected
                </span>
              </div>

              {/* Draft Cards */}
              <div className="space-y-2.5">
                {drafts.map((draft) => {
                  const isDup = existingNamesSet.has(normalizeTitle(draft.name));
                  const isExpanded = expandedId === draft.draftId;
                  const batchCount = draft.ingredients.filter((i) => i.type === "batch_recipe").length;

                  return (
                    <div
                      key={draft.draftId}
                      className={`rounded-[8px] border-[1.5px] transition-colors ${
                        draft.selected && !(skipDuplicates && isDup)
                          ? "border-text-1 bg-surface"
                          : "border-border bg-base/40 opacity-80"
                      }`}
                    >
                      <div className="flex items-center gap-2 p-3">
                        <button
                          type="button"
                          onClick={() => updateDraft(draft.draftId, { selected: !draft.selected })}
                          aria-label={`Toggle ${draft.name}`}
                          className="min-w-[48px] min-h-[48px] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <span
                            className={`w-5 h-5 rounded-[4px] border-[1.5px] flex items-center justify-center ${
                              draft.selected && !(skipDuplicates && isDup)
                                ? "bg-text-1 border-text-1 text-[var(--color-base)]"
                                : "border-text-2 bg-surface"
                            }`}
                          >
                            {draft.selected && !(skipDuplicates && isDup) && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : draft.draftId)}
                          className="flex-1 min-w-0 text-left min-h-[48px] flex flex-col justify-center cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-lg font-extrabold uppercase text-text-1 leading-tight">
                              {draft.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-[4px] border border-border bg-base font-mono text-[10px] font-bold uppercase text-text-2">
                              {draft.station_assignment}
                            </span>
                            {batchCount > 0 && (
                              <span className="px-2 py-0.5 rounded-[4px] border border-amber/30 bg-amber/10 font-mono text-[10px] font-bold uppercase text-amber">
                                {batchCount} batch
                              </span>
                            )}
                            {isDup && (
                              <span className="px-2 py-0.5 rounded-[4px] border border-red/40 bg-red/10 font-mono text-[10px] font-bold uppercase text-red">
                                Already in Vault
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[10px] text-text-2 mt-0.5 truncate">
                            {draft.ingredients.length} ingredients · {draft.steps.length} steps
                            {draft.allergens.length > 0 ? ` · Allergens: ${draft.allergens.join(", ")}` : ""}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : draft.draftId)}
                          aria-label={isExpanded ? `Collapse ${draft.name}` : `Expand ${draft.name}`}
                          className="min-w-[48px] min-h-[48px] flex items-center justify-center text-text-2 hover:text-text-1 cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-border p-4 space-y-4 bg-base/30">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="md:col-span-2 space-y-1">
                              <label className="font-mono text-[10px] font-bold uppercase text-text-2">Name</label>
                              <input
                                type="text"
                                value={draft.name}
                                onChange={(e) => updateDraft(draft.draftId, { name: e.target.value })}
                                className="w-full min-h-[48px] bg-surface border border-border rounded-[6px] px-3 text-sm text-text-1 outline-none focus:border-text-1"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-mono text-[10px] font-bold uppercase text-text-2">Station</label>
                              <select
                                value={draft.station_assignment}
                                onChange={(e) => updateDraft(draft.draftId, { station_assignment: e.target.value })}
                                className="w-full min-h-[48px] bg-surface border border-border rounded-[6px] px-3 font-mono text-sm text-text-1 outline-none focus:border-text-1"
                              >
                                {STATIONS.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-mono text-[10px] font-bold uppercase text-text-2">
                              Notes / Variant Option (shown publicly on recipe)
                            </label>
                            <textarea
                              rows={2}
                              value={draft.description}
                              onChange={(e) => updateDraft(draft.draftId, { description: e.target.value })}
                              className="w-full bg-surface border border-border rounded-[6px] px-3 py-2 text-sm text-text-1 outline-none focus:border-text-1 resize-none"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="font-mono text-[10px] font-bold uppercase text-text-2 block">
                              Auto-Tagged Allergens
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {Object.keys(allergenColors).map((allergen) => {
                                const active = draft.allergens.includes(allergen);
                                return (
                                  <button
                                    key={allergen}
                                    type="button"
                                    onClick={() => toggleAllergen(draft.draftId, allergen)}
                                    className={`min-h-[48px] px-3 rounded-[4px] border font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer ${
                                      active
                                        ? "border-text-1 bg-surface text-text-1"
                                        : "border-border bg-base/40 text-text-3"
                                    }`}
                                  >
                                    <span className={`w-2 h-2 rounded-full ${allergenColors[allergen]}`} />
                                    <span>{allergen}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-mono text-[10px] font-bold uppercase text-text-2">
                              Tags (comma-separated)
                            </label>
                            <input
                              type="text"
                              value={draft.tags.join(", ")}
                              onChange={(e) =>
                                updateDraft(draft.draftId, {
                                  tags: e.target.value
                                    .split(",")
                                    .map((t) => t.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full min-h-[48px] bg-surface border border-border rounded-[6px] px-3 font-mono text-xs text-text-1 outline-none focus:border-text-1"
                            />
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <h5 className="font-mono text-[10px] font-bold uppercase tracking-wider text-text-2 mb-2">
                                Ingredients ({draft.ingredients.length})
                              </h5>
                              <ul className="space-y-1">
                                {draft.ingredients.map((ing) => (
                                  <li
                                    key={ing.id}
                                    className="flex items-center justify-between gap-2 text-xs py-1 border-b border-border/60"
                                  >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="text-text-1 font-medium truncate">{ing.name}</span>
                                      {ing.type === "batch_recipe" && (
                                        <span className="px-1.5 py-0.5 rounded-[3px] border border-amber/30 bg-amber/10 font-mono text-[9px] font-bold text-amber shrink-0">
                                          {ing.linkedBatchId ? "LINKED BATCH" : "BATCH"}
                                        </span>
                                      )}
                                    </div>
                                    <span className="font-mono text-text-2 shrink-0">
                                      {ing.quantity} {ing.unit}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <h5 className="font-mono text-[10px] font-bold uppercase tracking-wider text-text-2 mb-2">
                                Steps ({draft.steps.length})
                              </h5>
                              <ol className="space-y-1.5 list-decimal list-inside text-xs text-text-1 leading-relaxed">
                                {draft.steps.map((step, sIdx) => (
                                  <li key={sIdx}>{step}</li>
                                ))}
                              </ol>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {drafts.length === 0 && sourceMode !== "scan" && (
            <div className="p-8 text-center rounded-[8px] border border-border bg-base/40 space-y-4">
              <p className="font-body text-sm text-text-2">
                {sourceMode === "light_meals" ? (
                  <>
                    Load the pre-parsed <strong>Del Forno Wall Assembly May 2026 — Light Meals, Kiddies & Sides</strong>{" "}
                    batch (33 recipes assigned across Grill, Sauté, Fryer, Pizza & Prep with cup units labeled, batch
                    sauces flagged, and allergens & tags auto-filled).
                  </>
                ) : (
                  <>
                    Load the pre-parsed <strong>Del Forno Wall Assembly May 2026 — Pasta</strong> batch (24 recipes,
                    Sauté station, cup units labeled, batch sauces flagged, allergens & tags auto-filled).
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={sourceMode === "light_meals" ? handleLoadLightMealsPreset : handleLoadPastaPreset}
                className="min-h-[48px] px-6 rounded-[6px] border-[1.5px] border-text-1 bg-text-1 text-[var(--color-base)] font-display text-base font-bold uppercase tracking-[0.06em] inline-flex items-center gap-2 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>
                  {sourceMode === "light_meals" ? "Load 33 Light Meals, Kiddies & Sides" : "Load 24 Pasta Recipes"}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 md:p-5 border-t border-border bg-elevated/40">
          <div className="font-mono text-xs text-text-2">
            {importing && importProgress
              ? `Saving ${importProgress.done} / ${importProgress.total} to Firestore...`
              : "Food safety defaults: 74°C · 15-17m hold (editable anytime after import)"}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 rounded-[12px] border border-white/[0.10] bg-[#161618] font-mono text-xs font-bold uppercase text-[#f7f5f0] hover:bg-white/[0.06] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={selectedDrafts.length === 0 || importing}
              onClick={handleBulkImport}
              className="min-h-[48px] px-6 rounded-[12px] bg-[#f2a65a] text-[#161618] font-body text-[15px] font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {importing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Importing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Import {selectedDrafts.length} Recipe{selectedDrafts.length === 1 ? "" : "s"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
