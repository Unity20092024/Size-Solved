import type { Metadata } from "next";
import { indexable, siteUrl } from "./config";
export const homeTitle =
  "Free Image Resizer — Resize to Exact Pixels | SizeSolved";
export const homeDescription =
  "Resize images to exact pixel dimensions online for free. Choose your width, height and image format, then download instantly. No registration required.";
export function pageMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  const url = new URL(path, siteUrl);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "SizeSolved",
      title,
      description,
      url,
      images: [
        {
          url: "/brand/social.png",
          width: 1200,
          height: 630,
          alt: "SizeSolved. The right size. Every single time.",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/brand/social.png"],
    },
    robots: { index: indexable, follow: indexable },
  };
}
export function structuredData(
  path: string,
  title: string,
  description: string,
  app = false,
) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": new URL("/#organization", siteUrl),
        name: "SizeSolved",
        url: siteUrl,
        logo: new URL("/brand/symbol.svg", siteUrl),
      },
      {
        "@type": "WebSite",
        "@id": new URL("/#website", siteUrl),
        name: "SizeSolved",
        url: siteUrl,
        publisher: { "@id": new URL("/#organization", siteUrl) },
      },
      ...(app
        ? [
            {
              "@type": "WebApplication",
              name: "SizeSolved Image Resizer",
              url: new URL(path, siteUrl),
              description,
              applicationCategory: "MultimediaApplication",
              operatingSystem: "Web browser",
              offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
            },
          ]
        : []),
      ...(path !== "/"
        ? [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Home",
                  item: siteUrl,
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: title,
                  item: new URL(path, siteUrl),
                },
              ],
            },
          ]
        : []),
    ],
  };
}
