import { useCallback, useEffect, useState } from "react";

const KEY = "rag_theme";

function initialTheme() {
  // index.html уже выставил тему до загрузки React (без вспышки) — берём её.
  const fromDom = document.documentElement.dataset.theme;
  if (fromDom === "light" || fromDom === "dark") return fromDom;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Светлая / тёмная тема. Смена — плавным перекрёстным затуханием (View Transitions API);
// в браузерах без поддержки и при «уменьшении движения» тема меняется мгновенно.
export function useTheme() {
  const [theme, setThemeState] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // без сохранения — не критично
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next; // сразу, чтобы снимок «после» был уже в новой теме
      setThemeState(next);
    };
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduceMotion) {
      apply();
      return;
    }
    document.startViewTransition(apply);
  }, []);

  return { theme, toggleTheme };
}
