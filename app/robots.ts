import { indexable, siteUrl } from "../lib/config";
export const dynamic = "force-static";
export default function robots() {
  return indexable
    ? {
        rules: { userAgent: "*", allow: "/" },
        sitemap: new URL("/sitemap.xml", siteUrl).href,
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
