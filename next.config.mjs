const securityHeaders = [
  // 2 years; no `preload` — the preload list is effectively irreversible, so
  // that flag is deferred until after the v2 cutover has burned in.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  // NOTE: no Content-Security-Policy yet — deliberately deferred. The hero runs
  // Three.js blob: workers plus Next.js inline bootstrap scripts, so a workable
  // CSP needs worker-src blob: + script nonce plumbing. Revisit with v2.
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // https-only. Stored project and post images are on this project's
    // Vercel Blob store (*.public.blob.vercel-storage.com).
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
      },
    ],
    formats: ["image/avif", "image/webp"],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      // On server side, mark next-auth providers as externals to avoid bundling
      config.externals = config.externals || [];
      config.externals.push({
        "next-auth/providers/credentials": "commonjs next-auth/providers/credentials",
      });
    } else {
      // Client-side fallbacks
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
      };
    }
    return config;
  },
  async headers() {
    return [
      {
        // Security headers on every route, including /api and /admin.
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        // Apply to all public pages (exclude admin and API routes)
        source: "/((?!admin|api).*)",
        headers: [
          {
            key: "Cache-Control",
            // max-age=0: Browser always revalidates with CDN
            // s-maxage=60: CDN caches for 60 seconds (matches ISR revalidate)
            // stale-while-revalidate=900: Serve stale for up to 15 min while revalidating
            value: "public, max-age=0, s-maxage=60, stale-while-revalidate=900",
          },
        ],
      },
      {
        // Admin routes should not be cached
        source: "/admin/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "private, no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/contact",
        destination: "/#contact",
        permanent: false,
      },
      {
        // Permanent redirect from the deprecated public article-creation
        // route to the admin-gated equivalent. The old /articles/new page
        // sat outside the /admin/* middleware gate and relied on a
        // client-side useSession redirect inside useEffect, briefly
        // exposing the form to unauthenticated visitors.
        source: "/articles/new",
        destination: "/admin/dashboard",
        permanent: true,
      },
      {
        source: "/admin/articles",
        destination: "/admin/dashboard",
        permanent: false,
      },
      {
        source: "/admin/articles/:path*",
        destination: "/admin/dashboard",
        permanent: false,
      },
      {
        source: "/admin/comments",
        destination: "/admin/dashboard",
        permanent: false,
      },
      {
        source: "/admin/comments/:path*",
        destination: "/admin/dashboard",
        permanent: false,
      },
      // The apex served the Velocity (v2) site from 2026-07-27 to 2026-10,
      // so search engines indexed its project URLs. Map the ones v1 also
      // has to v1's slugs for good.
      {
        source: "/projects/apr-benchmark",
        destination: "/projects/cross-model-apr-benchmark",
        permanent: true,
      },
      {
        source: "/projects/mia-federated-learning",
        destination: "/projects/mia-mitigation-in-fed-learning",
        permanent: true,
      },
      // v2-only case studies may be ported later, so these stay temporary
      // rather than teaching crawlers a permanent move to the index.
      {
        source: "/projects/:slug(jarvis|mailsweep|bidops|digital-twin|rag|reliability|velocity)",
        destination: "/projects",
        permanent: false,
      },
      {
        source: "/world",
        destination: "/",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
