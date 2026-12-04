import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** /robots.txt - let search engines index the shop, but not the admin area or APIs. */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/cart', '/checkout'] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
