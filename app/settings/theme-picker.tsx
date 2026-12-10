"use client";
import { useSyncExternalStore } from "react";
import { applyTheme, NOTES_FONTS, THEMES, type NotesFont, type Theme } from "../theme";

// A choice saved per device (localStorage). "storage" fires when another tab changes it, "settingchange" in this one.
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("settingchange", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("settingchange", onChange);
  };
}

function Picker<T extends string>(props: {
  title: string;
  storageKey: string;
  options: readonly T[];
  label: (o: T) => string;
  attr?: string; // data-* attribute each button gets, so globals.css can draw it in its own font
  apply: (o: T) => void;
  hint: string;
}) {
  const { title, storageKey, options, label, attr, apply, hint } = props;
  const current = useSyncExternalStore(
    subscribe,
    () => {
      const v = localStorage.getItem(storageKey) ?? "";
      return options.includes(v as T) ? (v as T) : options[0];
    },
    () => null, // null on the server: nothing marked yet
  );

  function pick(o: T) {
    localStorage.setItem(storageKey, o);
    apply(o);
    window.dispatchEvent(new Event("settingchange"));
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted">{title}</h2>
      <div role="radiogroup" aria-label={title} className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={current === o}
            onClick={() => pick(o)}
            {...(attr && { [attr]: o, style: { fontFamily: "var(--notes-font)" } })}
            className={`h-11 rounded-full px-4 text-sm ${current === o ? "bg-accent font-medium text-on-accent" : "pill"}`}
          >
            {label(o)}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">{hint}</p>
    </section>
  );
}

const THEME_LABEL: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark", pink: "Pink" };

export function ThemePicker() {
  return (
    <Picker
      title="Theme"
      storageKey="theme"
      options={THEMES}
      label={(t) => THEME_LABEL[t]}
      apply={applyTheme}
      hint="Saved on this device. System follows your phone's dark mode."
    />
  );
}

const FONT_LABEL: Record<NotesFont, string> = { "": "Default", phone: "Simple", lora: "Lora", nunito: "Nunito", jetbrains: "JetBrains Mono" };

export function NotesFontPicker() {
  return (
    <Picker
      title="Notes font"
      storageKey="notesFont"
      options={NOTES_FONTS}
      label={(f) => FONT_LABEL[f]}
      attr="data-notes-font"
      apply={(f) => (document.documentElement.dataset.notesFont = f)}
      hint="Only the notepad changes. Simple uses your device's own font, like its built-in notes app."
    />
  );
}
