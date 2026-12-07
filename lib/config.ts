const configuredUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://sizesolved.com";
export const siteUrl = new URL(configuredUrl);
export const indexable =
  process.env.NEXT_PUBLIC_INDEXABLE === "true" && siteUrl.protocol === "https:";
const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
export const contactEmail =
  email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
export const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID ?? "";
export const adSlots = {
  tool: process.env.NEXT_PUBLIC_ADSENSE_SLOT_BELOW_TOOL,
  content: process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_CONTENT,
  sidebar: process.env.NEXT_PUBLIC_ADSENSE_SLOT_DESKTOP_SIDEBAR,
  result: process.env.NEXT_PUBLIC_ADSENSE_SLOT_BELOW_RESULT,
};
export const adsEnabled =
  process.env.NEXT_PUBLIC_ADSENSE_ENABLED === "true" &&
  /^ca-pub-\d{16}$/.test(adClient);
export const adPreview =
  process.env.NEXT_PUBLIC_AD_PREVIEW_ENABLED === "true" &&
  (process.env.NODE_ENV === "development" || !indexable);
export const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";
export const analyticsEnabled =
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true" &&
  /^G-[A-Z0-9]+$/.test(gaId);
const affiliateLabel = process.env.NEXT_PUBLIC_AFFILIATE_LABEL?.trim();
function parseAffiliateUrl(value: string | undefined) {
  if (!value) return;
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}
const affiliateDestination = parseAffiliateUrl(
  process.env.NEXT_PUBLIC_AFFILIATE_URL,
);
export const affiliate =
  affiliateLabel &&
  affiliateDestination?.protocol === "https:" &&
  !affiliateDestination.username &&
  !affiliateDestination.password
    ? { label: affiliateLabel, href: affiliateDestination.href }
    : undefined;

export const downloadDiagnostics =
  !indexable && process.env.NEXT_PUBLIC_DOWNLOAD_DIAGNOSTICS === "true";
