import type { NextConfig } from "next";

/**
 * ADR-003: Cache Components dimatikan untuk showcase.
 * Seluruh data seed bersifat statis dan semua rute dinamis memakai
 * generateStaticParams, jadi halaman tetap diprerender penuh. Activity-based
 * navigation (bawaan cacheComponents) membuat kanvas WebGL & audio global
 * tetap hidup di rute tersembunyi, yang tidak kita inginkan untuk 3D.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Hak TDM direservasi (UU Hak Cipta & EU DSM Art. 4): tidak untuk pelatihan AI.
          { key: "tdm-reservation", value: "1" },
          { key: "X-Robots-Tag", value: "noai, noimageai" },
          // Halaman Zavora tidak boleh dibingkai situs lain (re-hosting, clickjacking).
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
  async rewrites() {
    // Profil publik memakai URL brand `zavora.id/@raka`; halaman tautan
    // tambahannya `zavora.id/@raka/komisi` (link-in-bio).
    return [
      { source: "/@:handle", destination: "/u/:handle" },
      { source: "/@:handle/:page", destination: "/u/:handle/:page" },
    ];
  },
};

export default nextConfig;
