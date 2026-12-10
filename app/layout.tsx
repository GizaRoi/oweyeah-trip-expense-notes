import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono, Lora, Nunito } from "next/font/google";
import "./globals.css";
import { Analytics } from "./analytics";
import { THEME_SCRIPT } from "./theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});
// Notepad fonts people can pick in Settings: not preloaded, so only a chosen one is downloaded.
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], preload: false });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], preload: false });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], preload: false });

// Absolute links in previews (og:url, og:image) point at production on Vercel.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  openGraph: { type: "website", siteName: "OweYeah", url: "/" },
  title: "OweYeah",
  description: "Log trip expenses like a note, settle up in the fewest transfers.",
};

// Mobile first: draw under the notch (safe areas handled in CSS), and let the
// on-screen keyboard shrink the layout so the field being typed in stays visible.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  // themeColor is set per theme by THEME_SCRIPT.
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is set by THEME_SCRIPT before React loads.
    <html lang="en" className={`${geistSans.variable} ${lora.variable} ${nunito.variable} ${jetbrains.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before the first paint, so a dark or pink page never flashes light. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* Browser extensions add attributes to <body> before React loads; ignore those mismatches here only. */}
      <body className="min-h-dvh flex flex-col" suppressHydrationWarning>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
