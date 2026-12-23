import type { NextConfig } from "next";

// Security headers (Phase 6.3). The Content-Security-Policy lists every outside service
// the pages use; add a host here when adding a new one, or the browser will block it.
const CSP = [
  "default-src 'self'",
  // Next.js puts small inline scripts in every page; Turnstile is the bot check on forms.
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  // Fonts are served from the site itself (lib/fonts.ts).
  "font-src 'self' data:",
  // Any https image: admins may paste photo links from other sites.
  "img-src 'self' data: blob: https:",
  // The map fetches its tiles and master-plan images; Supabase storage holds the uploads.
  "connect-src 'self' https://*.supabase.co https://tile.openstreetmap.org https://server.arcgisonline.com https://api.mapbox.com https://challenges.cloudflare.com",
  "frame-src https://www.openstreetmap.org https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "child-src blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  // The automated tests build into their own folder (playwright.config.ts), so their cached
  // test-database data never mixes with a local copy of the live site.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // Browsers and crawlers still ask for /favicon.ico; the icon itself is src/app/icon.png.
  async redirects() {
    return [{ source: "/favicon.ico", destination: "/icon.png", permanent: true }];
  },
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
