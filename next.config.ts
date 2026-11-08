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
  async rewrites() {
    // Profil publik memakai URL brand `zavora.id/@raka`.
    return [{ source: "/@:handle", destination: "/u/:handle" }];
  },
};

export default nextConfig;
