import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { files: ["browser-extension/seace/*.js"], languageOptions: { globals: { chrome: "readonly", XLSX: "readonly" } } },
  {
    // Un `next/link` directo vuelve a activar las precargas (ver components/ui/enlace.tsx).
    files: ["app/**/*.tsx", "components/**/*.tsx"],
    ignores: ["components/ui/enlace.tsx"],
    rules: { "no-restricted-imports": ["error", { paths: [{ name: "next/link", message: "Usa '@/components/ui/enlace': evita precargas que gastan la cuota de Render." }] }] },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Informes de cobertura que genera vitest (no se versionan).
    "coverage/**",
  ]),
]);

export default eslintConfig;
