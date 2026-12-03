import { affiliate } from "../lib/config";
export function AffiliatePlacement() {
  if (!affiliate) return null;
  return (
    <aside className="affiliate-placement">
      <h2>More image editing tools</h2>
      <a href={affiliate.href} rel="sponsored">
        {affiliate.label}
      </a>
      <p>SizeSolved may earn a commission if you buy through this link.</p>
    </aside>
  );
}
