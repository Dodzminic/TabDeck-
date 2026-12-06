import type { NextConfig } from 'next';

// A static site: Vercel serves apps/web/out. Security headers are set in vercel.json.
const config: NextConfig = {
  output: 'export',
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default config;
