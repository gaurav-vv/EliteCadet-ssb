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
  // `next dev` only: lets a phone on the same Wi-Fi open the app at this
  // computer's address (the host in NEXT_PUBLIC_SUPABASE_URL when that isn't
  // localhost), e.g. from a local invite or password-reset email.
  allowedDevOrigins: lanDevHosts(),
  poweredByHeader: false,
  experimental: {
    // Browser-side page cache. Moving between sections used to re-render the page on the server every time
    // (each click waited on Vercel plus several Supabase reads). Pages the user has just visited now come
    // straight from memory for 30 s, so going back and forth between Dashboard, Practice, Sessions and
    // Assessments is instant. It is per browser tab and per signed-in user, never shared. Anything the
    // user saves goes through a Server Action that calls revalidatePath, which clears this cache for that
    // page, and a full reload always fetches fresh data. Prefetched (static-shell) pages keep 3 minutes.
    staleTimes: { dynamic: 30, static: 180 },
  },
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

function lanDevHosts(): string[] {
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
    return host && host !== "localhost" && host !== "127.0.0.1" && !host.endsWith(".supabase.co") ? [host] : [];
  } catch {
    return [];
  }
}

export default nextConfig;
