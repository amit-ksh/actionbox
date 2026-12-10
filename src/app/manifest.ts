import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Actionbox",
    short_name: "Actionbox",
    description: "Every to-do from every app, as an interface you can act on.",
    start_url: "/inbox",
    scope: "/",
    display: "standalone",
    background_color: "#ebe9e9",
    theme_color: "#ebe9e9",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
