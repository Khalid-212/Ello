import { loadAppEnv } from "@ello/config";
import { GoogleGenAI } from "@google/genai";

let client: GoogleGenAI | undefined;

/** v1beta is required for Gemini 3.8 TTS speech generation. */
export function getGemini() {
  if (!client) {
    const { GEMINI_API_KEY } = loadAppEnv();
    client = new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: { apiVersion: "v1beta" },
    });
  }
  return client;
}
