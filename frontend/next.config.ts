import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        // Next's static hydration uses inline scripts. Avoid weakening script-src
        // with unsafe-inline. Constrain the other resource types independently.
        {
          key: "Content-Security-Policy",
          value: "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; form-action 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'",
        },
      ],
    }];
  },
};

export default nextConfig;
