import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keeps old links working. Temporary (307), so browsers don't cache it if the URLs move again.
  async redirects() {
    return [{ source: "/events/:path*", destination: "/attendance/events/:path*", permanent: false }];
  },
  // Stop `next dev` from rewriting AGENTS.md
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
