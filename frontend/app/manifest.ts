import type { MetadataRoute } from "next";

// The "web app manifest": it lets phones install DocuMind on the home screen
// ("Add to Home screen" / "Install app"). Once installed, it opens full screen
// like a normal app, without the browser's address bar.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DocuMind — Chat with your PDFs",
    short_name: "DocuMind",
    description: "Chat with your PDFs: answers with page citations, summaries and data extraction.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc", // slate-50, the app background
    theme_color: "#4f46e5", // indigo-600, the brand colour
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // Android may crop icons into a circle; this one has extra space around the "D"
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
