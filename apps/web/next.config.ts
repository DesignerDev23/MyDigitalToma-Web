import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  pageExtensions: ['ts', 'tsx', 'md', 'mdx'],
  transpilePackages: ['@mdt/ui', '@mdt/api'],
  poweredByHeader: false,
  images: { unoptimized: true },
  typescript: { ignoreBuildErrors: process.env.MDT_SKIP_NEXT_TYPECHECK === '1' },
  experimental: { optimizePackageImports: ['@mdt/ui'] },
};

export default createMDX({})(config);
