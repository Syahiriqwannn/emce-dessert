import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // Product images can be up to 3 MB; server actions default to 1 MB.
    // (Vercel's request limit is 4.5 MB, so this stays under it.)
    serverActions: { bodySizeLimit: '4mb' },
  },
};

export default nextConfig;
