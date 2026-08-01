"use client";

import {
  ArrowLeft,
  Camera,
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { compressImageToDataUrl } from "@/lib/file";
import type { MenuItem } from "@/lib/types/menu";

import { DishCard } from "./DishCard";
import { Header, TARGET_LANGUAGES } from "./Header";

type TranslateResponse = {
  items?: MenuItem[];
  error?: string;
};

async function readJsonResponse(response: Response): Promise<TranslateResponse> {
  const raw = await response.text();

  if (!raw.trim()) {
    throw new Error(
      response.ok
        ? "Empty response from server."
        : `Request failed (${response.status}).`,
    );
  }

  try {
    return JSON.parse(raw) as TranslateResponse;
  } catch {
    const lower = raw.toLowerCase();

    if (
      response.status === 413 ||
      lower.includes("request entity too large") ||
      lower.includes("payload too large")
    ) {
      throw new Error(
        "Image is too large to upload. Try a clearer, closer photo.",
      );
    }

    throw new Error(
      response.ok
        ? "Server returned an unexpected response."
        : raw.slice(0, 160) || `Request failed (${response.status}).`,
    );
  }
}

export function MenuTranslator() {
  const [targetLanguage, setTargetLanguage] = useState("en");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[] | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setMenuItems(null);
    setErrorMessage(null);
  }

  function clearImage() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl(null);
    setSelectedFile(null);
    setMenuItems(null);
    setErrorMessage(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function startOver() {
    clearImage();
  }

  async function handleTranslate() {
    if (!selectedFile) {
      return;
    }

    setIsTranslating(true);
    setErrorMessage(null);

    try {
      const { dataUrl: image, mimeType } =
        await compressImageToDataUrl(selectedFile);

      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image,
          targetLanguage,
          mimeType,
        }),
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data.error ?? "Translation failed.");
      }

      if (!data.items?.length) {
        throw new Error("No menu items were found in this image.");
      }

      setMenuItems(data.items);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Translation failed.",
      );
    } finally {
      setIsTranslating(false);
    }
  }

  const showingResults = menuItems !== null;

  return (
    <div className="flex min-h-full flex-col bg-zinc-50">
      <Header
        targetLanguage={targetLanguage}
        onTargetLanguageChange={setTargetLanguage}
      />

      <main
        className={`mx-auto flex w-full flex-1 flex-col gap-5 px-4 py-5 pb-8 ${
          showingResults ? "max-w-4xl" : "max-w-lg"
        }`}
      >
        {showingResults ? (
          <section className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={startOver}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                New menu
              </button>
              <p className="text-sm font-medium text-zinc-600">
                {menuItems.length} item{menuItems.length === 1 ? "" : "s"} found
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {menuItems.map((item) => (
                <DishCard
                  key={`${item.originalName}-${item.translatedName}`}
                  item={item}
                />
              ))}
            </div>
          </section>
        ) : !previewUrl ? (
          <label className="group flex min-h-[min(62vh,28rem)] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-zinc-300 bg-white px-6 py-10 text-center shadow-sm transition-colors hover:border-emerald-400 hover:bg-emerald-50/40 active:scale-[0.99]">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />

            <div className="flex size-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 transition-colors group-hover:bg-emerald-200">
              <Camera className="size-8" aria-hidden="true" />
            </div>

            <div className="space-y-1">
              <p className="text-lg font-semibold text-zinc-900">
                Capture menu photo
              </p>
              <p className="max-w-xs text-sm leading-relaxed text-zinc-500">
                Tap to open your rear camera on mobile, or choose an existing
                photo.
              </p>
            </div>

            <span className="inline-flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white">
              <ImagePlus className="size-4" aria-hidden="true" />
              Take or upload photo
            </span>
          </label>
        ) : (
          <section className="flex flex-col gap-4">
            <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Selected menu preview"
                className="max-h-[min(55vh,24rem)] w-full object-contain bg-zinc-100"
              />

              <button
                type="button"
                onClick={clearImage}
                className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/70"
                aria-label="Remove photo"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50">
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
              <Camera className="size-4 text-zinc-500" aria-hidden="true" />
              Retake or choose another photo
            </label>

            {errorMessage ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMessage}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleTranslate}
              disabled={isTranslating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-4 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70 active:scale-[0.99]"
            >
              {isTranslating ? (
                <>
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  Translating...
                </>
              ) : (
                <>
                  <Sparkles className="size-5" aria-hidden="true" />
                  Translate Menu
                </>
              )}
            </button>
          </section>
        )}

        {!showingResults ? (
          <p className="text-center text-xs leading-relaxed text-zinc-400">
            Translating to{" "}
            <span className="font-medium text-zinc-600">
              {TARGET_LANGUAGES.find(
                (language) => language.code === targetLanguage,
              )?.label ?? "English"}
            </span>
          </p>
        ) : null}
      </main>
    </div>
  );
}
