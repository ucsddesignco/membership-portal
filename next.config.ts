import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keeps old /attendance links and printed QR codes working. Temporary (307), so browsers don't cache it if the URLs move again.
  async redirects() {
    return [
      // Listed on its own: with no path left, "/:path*" sends an empty Location header
      { source: "/attendance", destination: "/", permanent: false },
      { source: "/attendance/:path+", destination: "/:path+", permanent: false },
    ];
  },
  // Stop `next dev` from rewriting AGENTS.md
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
