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

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string" && error.trim()) {
    return error;
  }

  return "Failed to translate menu.";
}

function isPayloadTooLargeError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  return (
    message.includes("request entity too large") ||
    message.includes("payload too large") ||
    message.includes("body exceeded") ||
    message.includes("entity too large")
  );
}

function parseImagePayload(image: string, mimeType?: string) {
  const dataUrlMatch = image.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/,
  );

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

async function readRequestBody(
  request: NextRequest,
): Promise<TranslateRequestBody> {
  try {
    return (await request.json()) as TranslateRequestBody;
  } catch (error) {
    const message = getErrorMessage(error);

    if (isPayloadTooLargeError(error)) {
      throw Object.assign(new Error("Request Entity Too Large"), {
        status: 413,
      });
    }

    // Non-JSON / malformed bodies (e.g. plain-text gateway errors).
    throw Object.assign(
      new Error(
        message.startsWith("Unexpected token")
          ? "Invalid request body. Please upload a smaller image and try again."
          : `Invalid JSON request body: ${message}`,
      ),
      { status: 400 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return jsonError("GEMINI_API_KEY is not configured.", 500);
    }

    const body = await readRequestBody(request);
    const { image, targetLanguage, mimeType } = body;

    if (!image?.trim()) {
      return jsonError("image is required.", 400);
    }

    if (!targetLanguage?.trim()) {
      return jsonError("targetLanguage is required.", 400);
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
      return jsonError("No translation returned from the model.", 502);
    }

    let items: MenuItem[];
    try {
      items = JSON.parse(text) as MenuItem[];
    } catch {
      return jsonError("Model returned invalid JSON.", 502);
    }

    if (!Array.isArray(items)) {
      return jsonError("Invalid menu format returned from the model.", 502);
    }

    return NextResponse.json({ items });
  } catch (error) {
    console.error("Translate API error:", error);

    if (isPayloadTooLargeError(error)) {
      return jsonError(
        "Request Entity Too Large. Please upload a smaller image.",
        413,
      );
    }

    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof (error as { status?: unknown }).status === "number"
        ? (error as { status: number }).status
        : 500;

    return jsonError(getErrorMessage(error), status);
  }
}
