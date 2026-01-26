import type { NextConfig } from "next";

const basePath = process.env.BASE_PATH || '';
const assetPrefix = process.env.BASE_PATH || '';

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  // When deploying to GitHub Pages under repository path (https://username.github.io/repo),
  // set BASE_PATH to '/repo' in the build environment so assets are served from the correct path.
  basePath: basePath || undefined,
  assetPrefix: assetPrefix || undefined,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'virajkadam.in',
        port: '',
        pathname: '/assets/**',
      },
    ],
  },
};

export default nextConfig;
