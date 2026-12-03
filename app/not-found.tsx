import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="container prose info">
      <p className="eyebrow">Page not found</p>
      <h1>We couldn’t find that page.</h1>
      <p>
        The image resizer and popular sizes are available from the homepage.
      </p>
      <Link prefetch={false} href="/" className="button lavender">
        Back to SizeSolved
      </Link>
    </main>
  );
}
