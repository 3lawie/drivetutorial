/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import "./src/env.js";

/** @type {import("next").NextConfig} */
const nextConfig = {
  // Type and lint errors block the build. Do not re-disable these to ship a
  // deploy — fix the underlying error instead.
  eslint: {
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // NOTE: the PostHog /ingest proxy lives in netlify.toml, not here. Netlify's
  // edge redirects run before the Next.js runtime, so rewrites() for the same
  // paths never execute in production.
};

export default nextConfig;
