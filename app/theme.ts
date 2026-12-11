// Themes live in globals.css (data-theme on <html>). The choice is kept per device (localStorage), not per account:
// it must apply before the page draws, which a server lookup can't do without making every page wait.
export const THEMES = ["system", "light", "dark", "pink"] as const;
export type Theme = (typeof THEMES)[number];

/** Sets data-theme and the browser bar color. Self-contained: layout.tsx inlines its source as the first script. */
export function applyTheme(choice: string | null) {
  const bars: Record<string, string> = { light: "#fdf3ea", dark: "#231c17", pink: "#f3b5d3" };
  const media = matchMedia("(prefers-color-scheme: dark)");
  const set = () => {
    const t = choice && choice in bars ? choice : media.matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", bars[t]);
  };
  set();
  // "System" follows the phone switching to dark mode while the page is open. Kept on window so it isn't collected.
  media.onchange = set;
  Object.assign(window, { themeMedia: media });
}

// The notepad's font (globals.css, [data-notes-font]), also per device. "" is the default monospace.
export const NOTES_FONTS = ["", "phone", "lora", "nunito", "jetbrains"] as const;
export type NotesFont = (typeof NOTES_FONTS)[number];

// The notepad's text size (globals.css, [data-notes-size]), also per device. "" is 16px. Listed in the order shown.
// shortcut: under 16px, iPhones zoom in when you tap the notes; if "small" bothers people, drop it or go to 15px.
export const NOTES_SIZES = ["small", "", "large"] as const;
export type NotesSize = (typeof NOTES_SIZES)[number];

export const THEME_SCRIPT = `try{(${applyTheme.toString()})(localStorage.getItem("theme"));var d=document.documentElement.dataset;d.notesFont=localStorage.getItem("notesFont")||"";d.notesSize=localStorage.getItem("notesSize")||""}catch(e){}`;
