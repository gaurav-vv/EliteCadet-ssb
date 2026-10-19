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
  // Video rooms (T094) need the camera, microphone and screen share — for this site only.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=()" },
];

const nextConfig: NextConfig = {
  // AGENTS.md is a hand-maintained governance file (see its own §0) — don't
  // let `next dev` auto-append its own agent-rules block into it.
  agentRules: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
