import type { MetadataRoute } from "next";

/**
 * The web app manifest (design/mobile/PLAN.md §9, Phase 5): Huntloop
 * installs to a phone's home screen and opens standalone, without the
 * browser's own bars, so the dock is the only bar at the bottom.
 *
 * Opens on the workspace picker's door, `/dashboard` resolves the rest. No
 * service worker: nothing is cached offline, because every screen here is
 * live data that would be wrong when stale.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Huntloop",
    short_name: "Huntloop",
    description: "Qualified opportunities with evidence, and the outreach that follows.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eceef1",
    theme_color: "#1f58f0",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
