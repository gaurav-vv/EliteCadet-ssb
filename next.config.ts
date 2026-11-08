
import type { NextConfig } from "next";

// Security headers (security audit, T109). No full CSP yet: Next's inline
// scripts need nonces first (tracked in task.md); frame-ancestors still stops
// clickjacking.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  // Live meetings need the camera, microphone and screen share — for this site only.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=()" },
];

// Static brand/landing images. Not `immutable`: the academy can replace a file
// in /public under the same name, so let browsers/CDNs reuse it for a day and
// revalidate quietly for a week afterwards.
const STATIC_ASSET_CACHE = "public, max-age=86400, stale-while-revalidate=604800";

const nextConfig: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  images: {
    // Remote images used by PIB news articles and curated YouTube thumbnails.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "static.pib.gov.in",
        pathname: "/WriteReadData/userfiles/image/**",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/brand/:path*",
        headers: [{ key: "Cache-Control", value: STATIC_ASSET_CACHE }],
      },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: STATIC_ASSET_CACHE }],
      },
      {
        source: "/academy/:file(hero-banner|sidebar-card).:ext(jpg|jpeg|png|webp)",
        headers: [{ key: "Cache-Control", value: STATIC_ASSET_CACHE }],
      },
    ];
  },
};

export default nextConfig;
