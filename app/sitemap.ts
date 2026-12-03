import type { MetadataRoute } from "next";
import { indexable, siteUrl } from "../lib/config";
import { infoPages, sizePages } from "../lib/content";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexable) return [];
  return ["", ...Object.keys(infoPages), ...sizePages.map((p) => p.slug)].map(
    (slug) => ({ url: new URL(slug ? "/" + slug + "/" : "/", siteUrl).href }),
  );
}
