import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Images are served straight from Supabase Storage; Cloudflare's free plan
  // has no Next.js image optimiser, so we skip it.
  images: { unoptimized: true },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" }, // allows photo uploads from the admin portal
  },
};

export default nextConfig;

// Lets `npm run dev` use Cloudflare bindings locally.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
