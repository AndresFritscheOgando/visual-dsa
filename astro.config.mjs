// @ts-check
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://visual-dsa.vercel.app",
  output: "static",
  integrations: [react(), mdx()],
  vite: {
    ssr: { noExternal: ["@react-three/drei", "@react-three/postprocessing"] },
  },
});
