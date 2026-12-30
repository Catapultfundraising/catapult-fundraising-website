/** Launch public-page presentation only. No client content, hosting or payment transport. */
export const WEBSITE_LAYOUTS = [
  { id: "standard", label: "Standard · CSNF-inspired", description: "Logo masthead, photographic campaign hero, long-form story and separate FAQ band." },
  { id: "editorial", label: "Editorial · split hero", description: "Side-by-side introduction and photographs with a quiet reading layout." },
  { id: "impact", label: "Impact · story cards", description: "Centered introduction, photo gallery and a responsive grid of story sections." },
] as const;
export type WebsiteLayout = typeof WEBSITE_LAYOUTS[number]["id"];
export const websiteLayout = (value: unknown): WebsiteLayout =>
  WEBSITE_LAYOUTS.some(layout => layout.id === value) ? value as WebsiteLayout : "standard";

/** Only a link to a client's secure portal. No server request, card data or pledge capture. */
export function paymentPortalUrl(value?: string): string | undefined {
  if (!value || value.length > 2048 || /[\u0000-\u0020\u007f]/.test(value)) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.hostname.includes(".") ? url.href : undefined;
  } catch { return undefined; }
}

// Standard adapts the actual /csnf owner structure, not its institution-specific text/photos.
// All variants consume the same escaped public projection, including explicit photo choices.
export const WEBSITE_LAYOUT_CSS = `
*{box-sizing:border-box}body{margin:0;font:17px/1.7 Manrope,Arial,sans-serif;color:#1f2933;background:#fff;overflow-wrap:anywhere}
.masthead{border-bottom:4px solid var(--accent);background:#fff}.masthead-inner{max-width:1024px;margin:auto;padding:24px;display:flex;align-items:center;justify-content:space-between;gap:24px}
.masthead img{max-width:240px;max-height:100px;width:auto;height:auto}.masthead p{margin:0;color:var(--primary);font-weight:bold}
h1,h2{font-family:Fraunces,Georgia,serif;line-height:1.25}h1{font-size:clamp(30px,5vw,48px);margin:12px 0}h2{font-size:26px;margin:0 0 20px;color:var(--primary)}p{margin:0 0 20px}
.hero{position:relative;background:var(--primary);color:#fff}.hero-copy{max-width:1024px;margin:auto;padding:56px 24px;position:relative}.hero-copy p{margin:0}.hero-media:not(:empty)+.hero-copy{min-height:420px;display:flex;flex-direction:column;justify-content:center;background:linear-gradient(90deg,#0e1e31eF,#0e1e3199)}
.hero-media{position:absolute;inset:0;display:flex;overflow:hidden}.hero-media figure{flex:1;min-width:0;margin:0}.hero-media img{width:100%;height:100%;object-fit:cover}.hero-media figcaption{display:none}
.hero-media:empty{display:none}
.photo-captions{max-width:1024px;margin:12px auto;padding:0 24px;color:#5a6675;font-size:14px}
.progress,.story,.gallery{max-width:800px;margin:auto;padding:40px 24px}.progress{padding-bottom:0}.story-section{margin:0 0 44px}.story-section:last-child{margin-bottom:0}
.gallery:empty{display:none}figure{margin:0 0 24px}figure img{max-width:100%;height:auto;border-radius:6px}figcaption{font-size:14px;color:#5a6675;margin-top:8px}
.faq-band{background:#f5f8fc;border-top:1px solid #d8e3ef}.faq-inner{max-width:800px;margin:auto;padding:48px 24px}details{border-bottom:1px solid #d8e3ef;padding:16px 0}summary{cursor:pointer;font-weight:bold;color:var(--primary)}details p{margin:12px 0 0}
.giving{max-width:800px;margin:auto;padding:16px 24px 40px}.cta{display:inline-block;background:var(--accent);color:#0e1e31;padding:12px 22px;font-weight:bold;text-decoration:none;border-radius:6px;margin:12px 0}
.bar{background:#dce1e7;border-radius:8px;height:22px;overflow:hidden}.bar>div{background:var(--accent);height:100%}
footer{border-top:4px solid var(--accent);text-align:center;color:#5a6675;font-size:13px;padding:24px}
.layout-editorial .hero{max-width:1200px;margin:auto;background:#f5f8fc;color:var(--primary);display:grid;grid-template-columns:1fr 1fr}
.layout-editorial .hero-copy{grid-column:1;grid-row:1;min-height:360px;background:none!important;align-self:center}
.layout-editorial .hero-media{position:relative;grid-column:2;grid-row:1;min-height:360px}
.layout-editorial .hero.no-photo{display:block}.layout-editorial .hero.no-photo .hero-copy{min-height:0}
.layout-editorial .story{max-width:880px}.layout-editorial .story-section{border-left:3px solid var(--accent);padding-left:24px}
.layout-impact .hero{text-align:center}.layout-impact .hero-copy{min-height:0!important;background:none!important}
.layout-impact .hero-media{position:relative;max-height:360px}.layout-impact .hero-media img{max-height:360px}
.layout-impact .story{max-width:1200px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
.layout-impact .story-section{margin:0;padding:28px;background:#f5f8fc;border-top:4px solid var(--accent);border-radius:6px}
.layout-impact .gallery{max-width:1200px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
@media(max-width:640px){.masthead-inner{flex-direction:column;align-items:flex-start}.layout-editorial .hero{display:flex;flex-direction:column}.layout-editorial .hero-copy{min-height:0}.layout-editorial .hero-media{min-height:240px}.layout-impact .story,.layout-impact .gallery{grid-template-columns:1fr}.hero-media:not(:empty)+.hero-copy{min-height:340px}}
@media print{body{padding-bottom:45px}.hero-media{position:relative;max-height:220px}.hero-copy{min-height:0!important;background:none!important;color:#1f2933}.hero{background:#fff}.layout-impact .story,.layout-impact .gallery{display:block}.story-section{margin-bottom:28px!important;break-inside:avoid}footer{position:fixed;bottom:0;left:0;right:0;background:#fff;padding:8px;border-top:1px solid #d8e3ef}figure{break-inside:avoid}p{orphans:3;widows:3}details{break-inside:avoid}}
`;
