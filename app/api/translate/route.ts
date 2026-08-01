import {
  GoogleGenAI,
  createPartFromBase64,
  createPartFromText,
} from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

import type { MenuItem } from "@/lib/types/menu";

const MODEL = "gemini-2.5-flash";

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese (Simplified)",
  "zh-TW": "Chinese (Traditional)",
  th: "Thai",
  vi: "Vietnamese",
};

const MENU_RESPONSE_JSON_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      originalName: { type: "string" },
      translatedName: { type: "string" },
      description: { type: "string" },
      dietaryFlags: {
        type: "array",
        items: { type: "string" },
      },
      searchQueryForImage: { type: "string" },
    },
    required: [
      "originalName",
      "translatedName",
      "description",
      "dietaryFlags",
      "searchQueryForImage",
    ],
  },
};

type TranslateRequestBody = {
  image?: string;
  targetLanguage?: string;
  mimeType?: string;
};

function parseImagePayload(image: string, mimeType?: string) {
  const dataUrlMatch = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);

  if (dataUrlMatch) {
    return {
      base64: dataUrlMatch[2],
      mimeType: mimeType ?? dataUrlMatch[1],
    };
  }

  return {
    base64: image,
    mimeType: mimeType ?? "image/jpeg",
  };
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 500 },
      );
    }

    const body = (await request.json()) as TranslateRequestBody;
    const { image, targetLanguage, mimeType } = body;

    if (!image?.trim()) {
      return NextResponse.json({ error: "image is required." }, { status: 400 });
    }

    if (!targetLanguage?.trim()) {
      return NextResponse.json(
        { error: "targetLanguage is required." },
        { status: 400 },
      );
    }

    const { base64, mimeType: resolvedMimeType } = parseImagePayload(
      image,
      mimeType,
    );
    const targetLanguageLabel =
      LANGUAGE_LABELS[targetLanguage] ?? targetLanguage;

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        createPartFromText(`You are a restaurant menu translator. Parse every distinct dish, drink, or menu item visible in this image.

For each item, return an object with:
- originalName: the name as shown on the menu (preserve the original script/language)
- translatedName: a natural translation in ${targetLanguageLabel}
- description: a short culinary explanation for someone unfamiliar with the dish (1-2 sentences)
- dietaryFlags: relevant tags such as "Vegetarian", "Vegan", "Gluten-Free", "Contains Nuts", "Contains Dairy", "Spicy", or "Halal". Use an empty array when none apply.
- searchQueryForImage: a concise English search query that would find a representative photo of the dish

Return only a JSON array of menu items. Include every readable item on the menu.`),
        createPartFromBase64(base64, resolvedMimeType),
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: MENU_RESPONSE_JSON_SCHEMA,
        temperature: 0.2,
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: "No translation returned from the model." },
        { status: 502 },
      );
    }

    const items = JSON.parse(text) as MenuItem[];

    if (!Array.isArray(items)) {
      return NextResponse.json(
        { error: "Invalid menu format returned from the model." },
        { status: 502 },
      );
    }

    return NextResponse.json({ items });
  } catch (error) {
    console.error("Translate API error:", error);
    return NextResponse.json(
      { error: "Failed to translate menu." },
      { status: 500 },
    );
  }
}
