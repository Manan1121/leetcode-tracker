import type { MetadataRoute } from "next";

/** Lets phones and desktops install the site as an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LeetCode Tracker",
    short_name: "LC Tracker",
    description: "A daily interview-prep plan built from what you've solved and what you're about to forget.",
    start_url: "/today",
    display: "standalone",
    background_color: "#f5f5f2",
    theme_color: "#f5f5f2",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
