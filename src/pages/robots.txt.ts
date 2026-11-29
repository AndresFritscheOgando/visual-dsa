import type { APIRoute } from "astro";

/** Built from `site`, so the sitemap link follows the domain if it ever changes. */
export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL("sitemap-index.xml", site).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`);
};
