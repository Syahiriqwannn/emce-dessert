import type { MetadataRoute } from 'next';
import { createPublicClient } from '@/lib/supabase/public';
import { siteUrl } from '@/lib/site';

// Built on request so new products appear straight away.
export const dynamic = 'force-dynamic';

/** /sitemap.xml - helps Google find every page and product. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/products`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/contact`, changeFrequency: 'monthly', priority: 0.6 },
  ];

  try {
    const { data } = await createPublicClient()
      .from('products')
      .select('id, updated_at')
      .eq('is_active', true)
      .order('id');
    for (const p of data ?? []) {
      pages.push({
        url: `${base}/products/${p.id}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : undefined,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch {
    // database not reachable: still return the main pages
  }
  return pages;
}
