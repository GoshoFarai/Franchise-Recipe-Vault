import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import parseChartHandler from "./api/ai/parse-chart";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "8mb" }));

  app.post("/api/ai/parse-chart", parseChartHandler);

  app.post("/api/ai/ask", async (req, res) => {
    try {
      const { question, context, concise } = req.body ?? {};
      if (typeof question !== "string" || !question.trim()) {
        res.status(400).json({ error: "Question is required." });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "YOUR_GEMINI_API_KEY") {
        res.status(500).json({
          error: "Gemini API key is not configured. Please set a valid GEMINI_API_KEY in the AI Studio Secrets panel.",
        });
        return;
      }

      const contextStr = typeof context === "string" ? context : "";
      const prompt = `
        You are the Franchise Recipe Vault Assistant. 
        Use the following retrieved recipe context to answer the user's question.
        If the information is not in the context, say you don't know.
        Cite the recipe names in your response.
        ${concise ? "Keep it concise and professional." : ""}
        
        FORMATTING INSTRUCTIONS:
        - Use bullet points (-) for lists of ingredients.
        - Use numbered lists (1.) for step-by-step instructions.
        - Use bold text for recipe names and key terms.
        
        CONTEXT:
        ${contextStr}
        
        USER QUESTION:
        ${question}
      `;

      const ai = new GoogleGenAI({ apiKey });
      let response;
      try {
        response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: prompt,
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
            contents: prompt,
          });
        } else {
          throw primaryErr;
        }
      }

      res.json({ text: response.text || "No response generated." });
    } catch (error: any) {
      console.error("[AI] Server generation error:", error);
      const msg = typeof error?.message === "string" ? error.message : "";
      if (msg.includes("API key not valid") || msg.includes("API_KEY_INVALID")) {
        res.status(500).json({
          error: "The server GEMINI_API_KEY is invalid. Please update GEMINI_API_KEY in the AI Studio Secrets panel.",
        });
        return;
      }
      res.status(500).json({ error: "Failed to generate AI response. Please try again." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
