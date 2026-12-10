import type { MetadataRoute } from "next";

// "Add to Home Screen" opens OweYeah full screen, like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OweYeah",
    short_name: "OweYeah",
    description: "Log trip expenses like a note, settle up in the fewest transfers.",
    start_url: "/trips",
    display: "standalone",
    background_color: "#fdf3ea",
    theme_color: "#fdf3ea",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
