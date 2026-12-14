import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: 'export',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
