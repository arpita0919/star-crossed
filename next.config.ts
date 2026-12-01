import type { NextConfig } from "next";

// Tailwind runs through PostCSS (postcss.config.mjs), the setup documented by Next.js.
// The @tailwindcss/turbopack loader stopped picking up globals.css edits under the
// custom server, so it was removed.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
