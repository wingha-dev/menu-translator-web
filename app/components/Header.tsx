"use client";

import { Languages } from "lucide-react";

export const TARGET_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "zh", label: "Chinese (Simplified)" },
  { code: "zh-TW", label: "Chinese (Traditional)" },
  { code: "th", label: "Thai" },
  { code: "vi", label: "Vietnamese" },
] as const;

type HeaderProps = {
  targetLanguage: string;
  onTargetLanguageChange: (code: string) => void;
};

export function Header({ targetLanguage, onTargetLanguageChange }: HeaderProps) {
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-zinc-900">
            Menu Translator
          </h1>
          <p className="truncate text-xs text-zinc-500">Snap a menu, read it clearly</p>
        </div>

        <label className="flex shrink-0 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700 shadow-sm">
          <Languages className="size-4 text-zinc-500" aria-hidden="true" />
          <span className="sr-only">Target language</span>
          <select
            value={targetLanguage}
            onChange={(event) => onTargetLanguageChange(event.target.value)}
            className="max-w-[9rem] cursor-pointer appearance-none bg-transparent pr-1 text-sm font-medium text-zinc-900 outline-none"
            aria-label="Target language"
          >
            {TARGET_LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>
                {language.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}
