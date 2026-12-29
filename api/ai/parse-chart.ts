import type { Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_ALLERGENS = new Set([
  "gluten",
  "dairy",
  "nuts",
  "soy",
  "shellfish",
  "eggs",
  "fish",
]);

const ALLOWED_STATIONS = new Set([
  "Grill",
  "Sauté",
  "Fryer",
  "Prep",
  "Salad",
  "Pizza",
  "Bar",
  "Cold Line",
]);

function extractJsonArray(raw: string): unknown[] {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === "object" && Array.isArray((parsed as { recipes?: unknown[] }).recipes)) {
      return (parsed as { recipes: unknown[] }).recipes;
    }
  } catch {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start !== -1 && end > start) {
      const sliced = JSON.parse(cleaned.slice(start, end + 1));
      if (Array.isArray(sliced)) return sliced;
    }
  }
  throw new Error("AI response did not contain a valid JSON recipe array.");
}

function normalizeParsedRecipe(raw: any, index: number, defaultStation: string) {
  const stationCandidate =
    typeof raw?.station_assignment === "string" && ALLOWED_STATIONS.has(raw.station_assignment)
      ? raw.station_assignment
      : ALLOWED_STATIONS.has(defaultStation)
        ? defaultStation
        : "Pizza";

  const ingredients = Array.isArray(raw?.ingredients)
    ? raw.ingredients
        .slice(0, 100)
        .map((ing: any, iIdx: number) => ({
          id: `chart-${index}-ing-${iIdx}`,
          name: typeof ing?.name === "string" ? ing.name.trim().slice(0, 120) : "",
          quantity:
            typeof ing?.quantity === "number" && Number.isFinite(ing.quantity) && ing.quantity >= 0
              ? ing.quantity
              : 1,
          unit: typeof ing?.unit === "string" ? ing.unit.trim().slice(0, 60) : "unit",
          type: ing?.type === "batch_recipe" ? ("batch_recipe" as const) : ("raw" as const),
        }))
        .filter((ing: { name: string }) => ing.name.length > 0)
    : [];

  const steps = Array.isArray(raw?.steps)
    ? raw.steps
        .slice(0, 50)
        .map((s: unknown) => (typeof s === "string" ? s.trim() : ""))
        .filter(Boolean)
    : [];

  const tags = Array.isArray(raw?.tags)
    ? Array.from(
        new Set(
          raw.tags
            .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
            .map((t: string) => t.trim().slice(0, 40))
        )
      ).slice(0, 20)
    : [];

  const allergens = Array.isArray(raw?.allergens)
    ? Array.from(
        new Set(
          raw.allergens
            .filter((a: unknown): a is string => typeof a === "string")
            .map((a: string) => a.trim().toLowerCase())
            .filter((a: string) => ALLOWED_ALLERGENS.has(a))
        )
      ).slice(0, 10)
    : [];

  const name = typeof raw?.name === "string" ? raw.name.trim().slice(0, 200) : "";
  if (!name) return null;

  return {
    draftId: `chart-scan-${Date.now()}-${index}`,
    selected: true,
    name,
    description: typeof raw?.description === "string" ? raw.description.trim().slice(0, 1000) : "",
    base_yield_quantity:
      typeof raw?.base_yield_quantity === "number" && raw.base_yield_quantity > 0
        ? raw.base_yield_quantity
        : 1,
    base_yield_unit:
      typeof raw?.base_yield_unit === "string" && raw.base_yield_unit.trim()
        ? raw.base_yield_unit.trim().slice(0, 50)
        : "order",
    station_assignment: stationCandidate,
    food_safety_metadata: {
      min_temp: 74,
      temp_unit: "C",
      hold_time: 0,
      hold_time_minutes: 15,
    },
    ingredients,
    steps: steps.length > 0 ? steps : ["Assemble and cook per chart spec."],
    tags,
    allergens,
    type: raw?.type === "batch" ? ("batch" as const) : ("menu" as const),
  };
}

export default async function handler(req: Request, res: Response) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return;
  }

  try {
    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : (req.body ?? {});

    const { imageBase64, mimeType, defaultStation } = body as {
      imageBase64?: unknown;
      mimeType?: unknown;
      defaultStation?: unknown;
    };

    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      res.status(400).json({ error: "Chart image is required." });
      return;
    }

    const cleanMime = typeof mimeType === "string" ? mimeType.trim().toLowerCase() : "image/jpeg";
    if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
      res.status(400).json({ error: "Unsupported image format. Use JPEG, PNG, or WebP." });
      return;
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim();
    if (cleanBase64.length > 6_000_000) {
      res.status(400).json({ error: "Image is too large. Please upload a smaller or clearer photo." });
      return;
    }

    const station =
      typeof defaultStation === "string" && ALLOWED_STATIONS.has(defaultStation)
        ? defaultStation
        : "Pizza";

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "YOUR_GEMINI_API_KEY") {
      res.status(500).json({
        error:
          "Gemini API key is not configured. Please set a valid GEMINI_API_KEY in your environment variables / AI Studio Secrets panel.",
      });
      return;
    }

    const prompt = `
You are a kitchen recipe chart parser for Franchise Recipe Vault.
Read every single recipe box/card visible on the attached wall assembly chart photo (even if rotated or upside down).

Return ONLY a valid JSON array (no markdown fences, no commentary) where each item has this exact shape:
{
  "name": "Title Case Recipe Name",
  "description": "Any special options, garnish, serving, or equipment notes from the box (or empty string)",
  "base_yield_quantity": 1,
  "base_yield_unit": "order",
  "station_assignment": "${station}",
  "type": "menu",
  "ingredients": [
    {
      "name": "Ingredient Name",
      "quantity": 1,
      "unit": "g | ml | tsp | port | LC (250ml cup) | MC (80ml cup) | SC (60ml cup) | halves | ...",
      "type": "raw" | "batch_recipe"
    }
  ],
  "steps": ["Step 1...", "Step 2..."],
  "tags": ["Main Course", ...],
  "allergens": ["gluten", "dairy", "nuts", "soy", "shellfish", "eggs", "fish"]
}

RULES:
- Keep cup abbreviations clearly labeled with ml equivalents:
  - LC -> "LC (250ml cup)"
  - MC -> "MC (80ml cup)"
  - SC -> "SC (60ml cup)"
- Use arrows (↔) and stage headers (e.g. ON FLAT TOP, IN PAN, Bake in oven) to split clear sequential steps.
- Mark shared sauces, pestos, garlic butter, lemon butter, creamy spinach, granvita, ragu, and dressings as "type": "batch_recipe".
- Auto-assign accurate lowercase allergens using ONLY: gluten, dairy, nuts, soy, shellfish, eggs, fish.
- Put variant notes (e.g. vegetarian substitute notes) inside "description", NOT as separate recipes.
- Assign concise useful tags (e.g., Salad, Pizza, Pasta, Grill, Bar, Drink, Coffee, Dessert, Main Course, Starter, Vegetarian, Seafood, Spicy, Oven Baked).
- Ensure "quantity" is always a positive number (use 0.5 for half, 1 for unmeasured "as needed" items).
    `.trim();

    const ai = new GoogleGenAI({ apiKey });
    const contents = [
      {
        inlineData: {
          mimeType: cleanMime,
          data: cleanBase64,
        },
      },
      prompt,
    ];

    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents,
      });
    } catch (primaryErr: any) {
      const status = primaryErr?.status;
      const errMsg = typeof primaryErr?.message === "string" ? primaryErr.message : "";
      if (
        status === 503 ||
        status === 404 ||
        errMsg.includes("503") ||
        errMsg.includes("UNAVAILABLE") ||
        errMsg.includes("NOT_FOUND")
      ) {
        response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents,
        });
      } else {
        throw primaryErr;
      }
    }

    const rawItems = extractJsonArray(response.text || "[]");
    const recipes = rawItems
      .map((item, idx) => normalizeParsedRecipe(item, idx, station))
      .filter((r): r is NonNullable<typeof r> => r !== null);

    res.status(200).json({ recipes });
  } catch (error: any) {
    console.error("[AI] Chart parse error:", error);
    const msg = typeof error?.message === "string" ? error.message : "";
    if (msg.includes("API key not valid") || msg.includes("API_KEY_INVALID")) {
      res.status(500).json({
        error: "The server GEMINI_API_KEY is invalid. Please update GEMINI_API_KEY in the AI Studio Secrets panel.",
      });
      return;
    }
    if (error?.status === 429 || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("quota")) {
      res.status(429).json({
        error: "AI quota limit reached right now. Please wait a moment and try scanning again.",
      });
      return;
    }
    res.status(500).json({
      error: "Could not read recipes from this chart photo. Try a sharper, well-lit image.",
    });
  }
}
