import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Addresses from before the redesign
    return [
      { source: "/dashboard", destination: "/today", permanent: false },
      { source: "/problems", destination: "/library", permanent: false },
      { source: "/reviews", destination: "/review", permanent: false },
      { source: "/schedule", destination: "/progress", permanent: false },
    ];
  },
};

export default nextConfig;
