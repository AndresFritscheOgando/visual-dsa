import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/** Explanation prose per algorithm. Metadata lives in the algorithm module. */
const algorithms = defineCollection({
  loader: glob({ base: "./src/content/algorithms", pattern: "*.mdx" }),
  schema: z.object({
    slug: z.string(),
    description: z.string().min(40).max(220),
  }),
});

export const collections = { algorithms };
