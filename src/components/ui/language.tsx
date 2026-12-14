"use client";
import { useSyncExternalStore } from "react";
import translations from "./translations.json";

export type Language = "en" | "ru" | "kk";
const key = "wg.language";
let current: Language | undefined;
function read(): Language {
  if (current) return current;
  try {
    const saved = localStorage.getItem(key);
    if (saved === "ru" || saved === "kk") return saved;
  } catch {}
  return "en";
}
function subscribe(callback: () => void) {
  const onChange = () => {
    document.documentElement.lang = read();
    callback();
  };
  window.addEventListener(key, onChange);
  document.documentElement.lang = read();
  return () => window.removeEventListener(key, onChange);
}
export function rememberLanguage(language: Language) {
  current = language;
  try {
    localStorage.setItem(key, language);
  } catch {}
  window.dispatchEvent(new Event(key));
}
export function useLanguage() {
  return useSyncExternalStore(subscribe, read, () => "en" as Language);
}

const messages: Record<string, string[]> = translations;
export function localText(source: string, language: Language): string {
  if (language === "en" || !source) return source;
  const i = language === "ru" ? 0 : 1;
  if (Object.hasOwn(messages, source)) return messages[source][i];
  const suffix = source.match(/^(.*) (\(\+\d+\))$/);
  if (suffix && Object.hasOwn(messages, suffix[1])) return messages[suffix[1]][i] + " " + suffix[2];
  const waiting = source.match(/^Waiting time · (\d+) h$/);
  if (waiting) return (i ? "Күту · " : "Ожидание · ") + waiting[1] + (i ? " сағ" : " ч");
  if (/^\d+ (min|h|d) .*ago$/.test(source))
    return source
      .replace(" min", " мин")
      .replace(" h", i ? " сағ" : " ч")
      .replace(" d", i ? " күн" : " д")
      .replace(" ago", i ? " бұрын" : " назад");
  return source;
}
export function useText() {
  const lang = useLanguage();
  return (s: string) => localText(s, lang);
}
export function Text({ children }: { children: string }) {
  const tr = useText();
  return <>{tr(children)}</>;
}
export function LanguageMenu() {
  const lang = useLanguage();
  return (
    <select
      aria-label="English / Русский / Қазақша"
      value={lang}
      onChange={(e) => rememberLanguage(e.target.value as Language)}
      className="max-w-16 rounded border border-line-strong bg-navy-900 p-1 text-xs"
    >
      <option value="en">EN</option>
      <option value="ru">RU</option>
      <option value="kk">ҚАЗ</option>
    </select>
  );
}
