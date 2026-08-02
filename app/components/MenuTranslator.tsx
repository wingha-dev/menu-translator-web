"use client";

import {
  ArrowLeft,
  Camera,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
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

type ProcessedImage = {
  dataUrl: string;
  mimeType: string;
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
  const [processedImage, setProcessedImage] = useState<ProcessedImage | null>(
    null,
  );
  const [menuItems, setMenuItems] = useState<MenuItem[] | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const dragDepthRef = useRef(0);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      dragDepthRef.current = 0;
    };
  }, []);

  function resetFileInputs() {
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
    if (galleryInputRef.current) {
      galleryInputRef.current.value = "";
    }
  }

  function isLikelyImageFile(file: File) {
    if (file.type.startsWith("image/")) {
      return true;
    }

    // Some mobile galleries omit MIME type; fall back to extension.
    return /\.(jpe?g|png|gif|webp|heic|heif|bmp|avif)$/i.test(file.name);
  }

  async function processImageFile(file: File | undefined | null) {
    if (!file) {
      return;
    }

    if (!isLikelyImageFile(file)) {
      setErrorMessage("Please choose an image file.");
      return;
    }

    setIsProcessingImage(true);
    setErrorMessage(null);
    setMenuItems(null);

    try {
      const compressed = await compressImageToDataUrl(file);
      setProcessedImage(compressed);
    } catch (error) {
      setProcessedImage(null);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Failed to process the selected image.",
      );
    } finally {
      setIsProcessingImage(false);
    }
  }

  /**
   * Shared change handler for camera + gallery inputs.
   * Reads files[0] safely, bails if empty, then clears the input so the same
   * photo can be selected again without missing the next change event.
   */
  function handleFileInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;

    // Reset immediately after reading so re-selecting the same image works.
    input.value = "";

    if (!file) {
      return;
    }

    void processImageFile(file);
  }

  function clearImage() {
    setProcessedImage(null);
    setMenuItems(null);
    setErrorMessage(null);
    setIsDragActive(false);
    dragDepthRef.current = 0;
    resetFileInputs();
  }

  function startOver() {
    clearImage();
  }

  function handleDragEnter(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragActive(true);
  }

  function handleDragOver(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
  }

  function handleDragLeave(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragActive(false);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragActive(false);

    const file =
      Array.from(event.dataTransfer.files).find((entry) =>
        entry.type.startsWith("image/"),
      ) ?? null;

    void processImageFile(file);
  }

  async function handleTranslate() {
    if (!processedImage) {
      return;
    }

    setIsTranslating(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: processedImage.dataUrl,
          targetLanguage,
          mimeType: processedImage.mimeType,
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
  const previewUrl = processedImage?.dataUrl ?? null;

  const hiddenInputs = (
    <>
      {/* Camera: capture="environment" opens the rear camera on mobile. */}
      <input
        ref={cameraInputRef}
        id="camera-input"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileInputChange}
        className="pointer-events-none fixed h-px w-px opacity-0"
        tabIndex={-1}
        aria-hidden="true"
      />
      {/* Gallery: no capture attribute so mobile OS opens the photo picker. */}
      <input
        ref={galleryInputRef}
        id="gallery-input"
        type="file"
        accept="image/*"
        onChange={handleFileInputChange}
        className="pointer-events-none fixed h-px w-px opacity-0"
        tabIndex={-1}
        aria-hidden="true"
      />
    </>
  );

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
          <section
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex min-h-[min(62vh,28rem)] flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed bg-white px-6 py-10 text-center shadow-sm transition-colors ${
              isDragActive
                ? "border-emerald-500 bg-emerald-50/70"
                : "border-zinc-300"
            }`}
          >
            {hiddenInputs}

            <div className="flex size-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              {isProcessingImage ? (
                <Loader2 className="size-8 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="size-8" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-1">
              <p className="text-lg font-semibold text-zinc-900">
                {isDragActive ? "Drop menu photo here" : "Add a menu photo"}
              </p>
              <p className="max-w-xs text-sm leading-relaxed text-zinc-500">
                Take a photo with your camera, upload from your gallery, or drag
                and drop an image here.
              </p>
            </div>

            <div className="grid w-full max-w-sm grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isProcessingImage}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Camera className="size-4" aria-hidden="true" />
                Take Photo
              </button>

              <button
                type="button"
                disabled={isProcessingImage}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Upload className="size-4" aria-hidden="true" />
                Upload from Gallery
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Desktop tip: drag a photo into this box
            </p>

            {errorMessage ? (
              <p className="w-full max-w-sm rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMessage}
              </p>
            ) : null}
          </section>
        ) : (
          <section className="flex flex-col gap-4">
            {hiddenInputs}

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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isProcessingImage || isTranslating}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Camera className="size-4 text-zinc-500" aria-hidden="true" />
                Take Photo
              </button>

              <button
                type="button"
                disabled={isProcessingImage || isTranslating}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-70"
              >
                <Upload className="size-4 text-zinc-500" aria-hidden="true" />
                Upload from Gallery
              </button>
            </div>

            {errorMessage ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMessage}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleTranslate}
              disabled={isTranslating || isProcessingImage}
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
