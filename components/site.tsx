import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  Check,
  Crop,
  Download,
  ImagePlus,
  LockKeyhole,
  Menu,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { dimensions } from "../lib/geometry";
import { faq, sizePages } from "../lib/content";

export function BrandLogo() {
  return (
    <Link
      prefetch={false}
      href="/"
      className="brand"
      aria-label="SizeSolved home"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/symbol.svg" width="40" height="40" alt="" />
      <span>
        size<span>solved</span>.
      </span>
    </Link>
  );
}
const navigation = [
  ["Image Resizer", "/#resizer"],
  ["Popular Sizes", "/#popular-sizes"],
  ["How It Works", "/#how-it-works"],
  ["FAQ", "/#faq"],
  ["Contact", "/contact/"],
];
function Links() {
  return navigation.map(([title, href]) => (
    <Link prefetch={false} key={href} href={href}>
      {title}
    </Link>
  ));
}
export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <BrandLogo />
        <nav className="desktop-nav" aria-label="Main navigation">
          <Links />
        </nav>
        <details className="mobile-nav">
          <summary aria-label="Main navigation">
            <Menu size={24} />
          </summary>
          <nav aria-label="Mobile navigation">
            <Links />
          </nav>
        </details>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <BrandLogo />
            <p>
              Your images. Your dimensions.
              <br />
              No complications.
            </p>
          </div>
          <div>
            <h2>SizeSolved</h2>
            <Link prefetch={false} href="/about/">
              About
            </Link>
            <Link prefetch={false} href="/contact/">
              Contact
            </Link>
            <Link prefetch={false} href="/privacy/">
              Privacy Policy
            </Link>
            <Link prefetch={false} href="/terms/">
              Terms of Use
            </Link>
            <Link prefetch={false} href="/cookie-policy/">
              Cookie Policy
            </Link>
          </div>
          <div>
            <h2>Popular dimensions</h2>
            {[sizePages[0], sizePages[4], sizePages[7], sizePages[11]].map(
              (p) => (
                <Link prefetch={false} key={p.slug} href={"/" + p.slug + "/"}>
                  {dimensions(p)} px
                </Link>
              ),
            )}
            <Link prefetch={false} href="/#popular-sizes">
              All popular sizes
            </Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getUTCFullYear()} SizeSolved</span>
          <span>
            <LockKeyhole size={15} /> Image processing on your device
          </span>
        </div>
      </div>
    </footer>
  );
}
export function TrustStrip() {
  return (
    <ul className="trust" aria-label="SizeSolved benefits">
      <li>
        <Check size={17} /> Free to use
      </li>
      <li>
        <ShieldCheck size={17} /> No registration
      </li>
      <li>
        <LockKeyhole size={16} /> Private by design
      </li>
    </ul>
  );
}
export function SectionTitle({
  eyebrow,
  children,
  description,
}: {
  eyebrow: string;
  children: ReactNode;
  description?: string;
}) {
  return (
    <header className="section-title">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{children}</h2>
      {description && <p>{description}</p>}
    </header>
  );
}
export function PopularSizes({ related }: { related?: string }) {
  const current = sizePages.find((page) => page.slug === related);
  const distance = (page: (typeof sizePages)[number]) =>
    Math.abs(
      page.width / page.height - (current ? current.width / current.height : 1),
    );
  const pages = current
    ? sizePages
        .filter((page) => page !== current)
        .sort((a, b) => distance(a) - distance(b))
        .slice(0, 4)
    : sizePages;
  return (
    <section id="popular-sizes" className="content-section popular">
      <SectionTitle
        eyebrow="Popular sizes"
        description="Start with a preset, then adjust the pixels to suit your image."
      >
        {related ? "Related image sizes" : "Find your dimensions."}
      </SectionTitle>
      <div className="preset-grid">
        {pages.map((p) => (
          <Link
            prefetch={false}
            className="preset-card"
            key={p.slug}
            href={"/" + p.slug + "/"}
          >
            <span className="preset-art">
              <span
                style={{
                  aspectRatio: p.width / p.height,
                  width: p.width >= p.height ? 23 : (23 * p.width) / p.height,
                }}
              />
            </span>
            <span>
              <strong>{dimensions(p)}</strong>
              <small>{p.label}</small>
            </span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
export function HowItWorks() {
  const steps = [
    {
      icon: ImagePlus,
      title: "Choose an image",
      copy: "Drop a JPG, PNG or WebP into the tool, or choose one from your device.",
    },
    {
      icon: SlidersHorizontal,
      title: "Set your dimensions",
      copy: "Enter your width and height in pixels, then choose how the image fits.",
    },
    {
      icon: Download,
      title: "Resize and download",
      copy: "Check the preview and the actual file details, then download your finished image.",
    },
  ];
  return (
    <section className="content-section how" id="how-it-works">
      <SectionTitle eyebrow="How it works">
        From original to ready.
      </SectionTitle>
      <ol>
        {steps.map(({ icon: Icon, title, copy }) => (
          <li key={title}>
            <span>
              <Icon size={25} strokeWidth={1.75} />
            </span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
export function Why() {
  return (
    <section className="why">
      <div className="container why-inner">
        <div>
          <SectionTitle eyebrow="Why SizeSolved">
            Built for the right size.
          </SectionTitle>
          <p>
            Use the same tool on your phone, tablet or computer. Choose custom
            pixels and export as JPG, PNG or WebP for whatever comes next.
          </p>
        </div>
        <ul>
          <li>
            <ScanLine size={22} />
            <span>
              <strong>Precise pixels</strong>Check the actual size of every
              result.
            </span>
          </li>
          <li>
            <Crop size={22} />
            <span>
              <strong>Four ways to resize</strong>Keep the edges, trim the image
              or fill the canvas.
            </span>
          </li>
          <li>
            <LockKeyhole size={22} />
            <span>
              <strong>Free and private</strong>Resize without an account or an
              image upload.
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}
export function FAQ() {
  return (
    <section className="content-section faq" id="faq">
      <SectionTitle eyebrow="FAQ">Frequently asked questions</SectionTitle>
      <div>
        {faq.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
