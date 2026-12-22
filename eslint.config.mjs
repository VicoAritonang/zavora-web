import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Pola mount-only (baca localStorage/matchMedia setelah hidrasi) sengaja memakai setState di effect.
    rules: { "react-hooks/set-state-in-effect": "warn" },
  },
  {
    // ADR-004: scene R3F memutasi objek Three (uniform, posisi kamera, ref kontrol)
    // di useFrame. Ini idiomatik untuk R3F dan berada di luar model React Compiler.
    files: ["src/features/three/**", "src/features/dunia/**", "src/features/galaksi/**", "src/features/langit/Kanvas3D.tsx", "src/features/buku/**", "src/features/karya/**"],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
  {
    // Pratinjau file lokal (blob: URL) tidak bisa lewat next/image.
    files: ["src/features/composer/**"],
    rules: { "@next/next/no-img-element": "off" },
  },
  {
    // Fixture Playwright memakai parameter bernama `use`, bukan React Hook.
    files: ["e2e/**"],
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
  globalIgnores([".data/**", ".open-next/**", ".wrangler/**", "e2e/report/**", "e2e/.results/**", ".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
