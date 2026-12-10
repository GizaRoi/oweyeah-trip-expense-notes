"use client";
import { useSyncExternalStore } from "react";
import { applyTheme, THEMES, type Theme } from "../theme";

const LABEL: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark", pink: "Pink" };

// The saved choice, read from localStorage; "storage" fires when another tab changes it.
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("themechange", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("themechange", onChange);
  };
}
function saved(): Theme {
  const t = localStorage.getItem("theme");
  return THEMES.includes(t as Theme) ? (t as Theme) : "system";
}

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, saved, () => null); // null on the server: nothing marked yet

  function pick(t: Theme) {
    localStorage.setItem("theme", t);
    applyTheme(t);
    window.dispatchEvent(new Event("themechange"));
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">Theme</h2>
      <div role="radiogroup" aria-label="Theme" className="flex flex-wrap gap-2">
        {THEMES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={theme === t}
            onClick={() => pick(t)}
            className={`h-11 rounded-full px-4 text-sm ${theme === t ? "bg-accent font-medium text-on-accent" : "pill"}`}
          >
            {LABEL[t]}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">Saved on this device. System follows your phone&apos;s dark mode.</p>
    </section>
  );
}
