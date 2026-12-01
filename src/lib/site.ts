/**
 * The website's public address, used for share previews, sitemap.xml and robots.txt.
 * Set NEXT_PUBLIC_SITE_URL once you have your own domain (e.g. https://emcedessert.com);
 * otherwise Vercel's production URL is used automatically.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}
