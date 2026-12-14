import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "2mb" }));

  app.post("/api/ai/ask", async (req, res) => {
    try {
      const { question, context, concise } = req.body ?? {};
      if (typeof question !== "string" || !question.trim()) {
        res.status(400).json({ error: "Question is required." });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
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
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      res.json({ text: response.text || "No response generated." });
    } catch (error) {
      console.error("[AI] Server generation error:", error);
      res.status(500).json({ error: "Failed to generate response." });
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
