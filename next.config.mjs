import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['images.runwayml.com'],
  },
  env: {
    RUNWAY_API_BASE: 'https://api.runwayml.com/v1',
  },
};

initOpenNextCloudflareForDev();

export default nextConfig;
