import type { MetadataRoute } from "next";

// Lets people "Add to Home screen" on their phone and open it like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Office Lunch",
    short_name: "Lunch",
    description: "The office's daily lunch order sheet",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f5f7",
    theme_color: "#1f3a5f",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
