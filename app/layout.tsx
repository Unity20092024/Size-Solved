import type { Metadata } from "next";
import "@fontsource-variable/league-spartan";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { Header, Footer } from "../components/site";
import { OptionalServices } from "../components/optional-services";
import { indexable, siteUrl } from "../lib/config";
export const metadata: Metadata = {
  metadataBase: siteUrl,
  icons: { icon: "/brand/symbol.svg", apple: "/brand/apple-touch.png" },
  verification: {
    google: indexable ? process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION : undefined,
    other: indexable && process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        {children}
        <Footer />
        <OptionalServices />
      </body>
    </html>
  );
}
