"use client";

import { Loader2, UtensilsCrossed, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

import { speakText } from "@/lib/speech";
import type { MenuItem } from "@/lib/types/menu";

type DishCardProps = {
  item: MenuItem;
};

export function DishCard({ item }: DishCardProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageAttribution, setImageAttribution] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadImage() {
      setIsLoadingImage(true);
      setImageError(false);

      try {
        const response = await fetch(
          `/api/food-image?query=${encodeURIComponent(item.searchQueryForImage)}`,
        );

        if (!response.ok) {
          throw new Error("Image not found");
        }

        const data = (await response.json()) as {
          url?: string;
          attribution?: string;
        };

        if (!cancelled) {
          setImageUrl(data.url ?? null);
          setImageAttribution(data.attribution ?? null);
        }
      } catch {
        if (!cancelled) {
          setImageError(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingImage(false);
        }
      }
    }

    loadImage();

    return () => {
      cancelled = true;
    };
  }, [item.searchQueryForImage]);

  function handleSpeak() {
    speakText(item.originalName);
    setIsSpeaking(true);

    window.setTimeout(() => {
      setIsSpeaking(false);
    }, 1200);
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="relative aspect-[4/3] bg-zinc-100">
        {isLoadingImage ? (
          <div className="flex h-full items-center justify-center text-zinc-400">
            <Loader2 className="size-6 animate-spin" aria-hidden="true" />
            <span className="sr-only">Loading dish photo</span>
          </div>
        ) : imageUrl && !imageError ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={item.translatedName}
              className="h-full w-full object-cover"
              onError={() => setImageError(true)}
            />
            {imageAttribution ? (
              <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-3 py-2 text-[10px] leading-tight text-white/90">
                {imageAttribution}
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-400">
            <UtensilsCrossed className="size-8" aria-hidden="true" />
            <span className="text-xs">No photo available</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h3 className="text-base font-semibold leading-snug text-zinc-900">
              {item.translatedName}
            </h3>
            <p className="text-sm text-zinc-500">{item.originalName}</p>
          </div>

          <button
            type="button"
            onClick={handleSpeak}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
            aria-label={`Pronounce ${item.originalName}`}
          >
            <Volume2
              className={`size-4 ${isSpeaking ? "animate-pulse text-emerald-600" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-zinc-600">{item.description}</p>

        {item.dietaryFlags.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {item.dietaryFlags.map((flag) => (
              <li
                key={flag}
                className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
              >
                {flag}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}
