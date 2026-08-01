import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com', // If using Unsplash
      },
      {
        protocol: 'https',
        hostname: 'images.pexels.com', // If using Pexels
      },
      {
        protocol: 'https',
        hostname: '**.pexels.com',
      },
    ],
  },
};

export default nextConfig;