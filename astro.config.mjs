// @ts-check
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://visual-dsa-3d.vercel.app",
  output: "static",
  integrations: [
    react(),
    mdx(),
    // Embeds are noindex copies of the algorithm pages, so they stay out of the sitemap.
    sitemap({ filter: (page) => !new URL(page).pathname.startsWith("/embed/") }),
  ],
  vite: {
    ssr: { noExternal: ["@react-three/drei", "@react-three/postprocessing"] },
  },
});
