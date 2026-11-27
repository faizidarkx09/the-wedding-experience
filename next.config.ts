import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  typescript: {
    // TypeScript strict is enforced (see tsconfig.json "strict": true);
    // never let a build ship with type errors.
    ignoreBuildErrors: false,
  },
  images: {
    // The Next image optimizer's server-side fetch is unreliable on
    // this dev VM (egress proxy), so images are served direct from
    // Unsplash with no optimization step. Do NOT remove
    // `unoptimized` until the optimizer fetch is proven on the
    // deploy target. `formats` is intentionally omitted: it has no
    // effect while `unoptimized` is true.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
