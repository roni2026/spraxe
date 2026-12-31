/** @type {import('next').NextConfig} */

// Image optimization is disabled on Render (and can be disabled anywhere via
// DISABLE_IMAGE_OPTIMIZATION=1). Render's on-the-fly optimizer was returning
// blank images for remote Supabase sources, so we serve images directly there.
const disableImageOptimization =
  process.env.RENDER === 'true' ||
  process.env.DISABLE_IMAGE_OPTIMIZATION === '1';

// Automatically allow the current Supabase project host for Next/Image.
// This keeps images fast even if you change Supabase projects between environments.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
let supabaseHost = '';
try {
  if (supabaseUrl) supabaseHost = new URL(supabaseUrl).hostname;
} catch {
  // ignore
}

const baseRemotePatterns = [
  {
    protocol: 'https',
    hostname: 'images.pexels.com',
    port: '',
    pathname: '/**',
  },
  // Supabase Storage (public bucket)
  {
    protocol: 'https',
    hostname: 'kybgrsqqvejbvjediowo.supabase.co',
    port: '',
    pathname: '/storage/v1/object/public/**',
  },
];

if (supabaseHost) {
  baseRemotePatterns.push({
    protocol: 'https',
    hostname: supabaseHost,
    port: '',
    pathname: '/storage/v1/object/public/**',
  });
}

const nextConfig = {
  poweredByHeader: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    // Enable Next.js Image Optimization (recommended for Vercel)
    unoptimized: disableImageOptimization,
    formats: ['image/avif', 'image/webp'],

    // Cache optimized images longer (helps perceived performance)
    minimumCacheTTL: 60 * 60 * 24 * 30,

    // Remote patterns (Supabase + other allowlisted sources).
    // NOTE: `images.domains` is deprecated in favor of `remotePatterns`.
    remotePatterns: baseRemotePatterns,
  },

  // Smaller client bundles where possible.
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },

  // Trim noisy client console logs in production bundles.
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error'] } : false,
  },

  async headers() {
    return [{
      source: '/category-icons/:file',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }, {
      source: '/:section(admin|cart|login|register|invoice|dashboard|seller|wishlist|track-order|api)/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }, {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'" },
      ],
    }];
  },

  // Redirect legacy auth route
  async redirects() {
    const aliases = require('./lib/seo/category-aliases.json');
    return [
      ...Object.entries(aliases).map(([old, current]) => ({
        source: '/' + old, destination: '/' + current, permanent: true,
      })),
      {
        source: '/auth/login',
        destination: '/login',
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
