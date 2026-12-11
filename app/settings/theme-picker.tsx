"use client";
import { useSyncExternalStore } from "react";
import { applyTheme, NOTES_FONTS, NOTES_SIZES, THEMES, type NotesFont, type NotesSize, type Theme } from "../theme";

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
  preview?: (o: T) => React.ReactNode; // one full-width row per option, showing what it looks like
}) {
  const { title, storageKey, options, label, attr, apply, hint, preview } = props;
  const current = useSyncExternalStore(
    subscribe,
    () => {
      const v = localStorage.getItem(storageKey) ?? "";
      return options.includes(v as T) ? (v as T) : options.includes("" as T) ? ("" as T) : options[0]; // "" is the default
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
      <div role="radiogroup" aria-label={title} className={preview ? "flex flex-col gap-2" : "flex flex-wrap gap-2"}>
        {options.map((o) =>
          preview ? (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={current === o}
              aria-label={label(o)}
              onClick={() => pick(o)}
              className={`flex min-h-11 flex-col items-start gap-0.5 rounded-2xl px-4 py-2 text-left ${current === o ? "bg-accent text-on-accent" : "pill"}`}
            >
              <span className="text-xs opacity-80">{label(o)}</span>
              {preview(o)}
            </button>
          ) : (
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
          ),
        )}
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

const SIZE_LABEL: Record<NotesSize, string> = { small: "Smaller", "": "Default", large: "Larger" };

export function NotesSizePicker() {
  return (
    <Picker
      title="Notes text size"
      storageKey="notesSize"
      options={NOTES_SIZES}
      label={(s) => SIZE_LABEL[s]}
      apply={(s) => (document.documentElement.dataset.notesSize = s)}
      // Each row in the notes font you picked, at its own size.
      preview={(s) => (
        <span data-notes-size={s} style={{ fontFamily: "var(--notes-font)", fontSize: "var(--notes-size)" }}>
          roi paid grab 500
        </span>
      )}
      hint="Only the notepad changes. Saved on this device."
    />
  );
}
