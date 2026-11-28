import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // three.js materials, geometries and uniforms are mutable objects owned by
    // the render loop, not React state. Mutating them inside useFrame is the
    // intended React Three Fiber pattern, so the immutability rule is off here.
    files: ["components/scene/**/*.{ts,tsx}"],
    rules: { "react-hooks/immutability": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendor runtime files copied from node_modules, and the Python lab code
    "public/ort/**",
    "python/**",
  ]),
]);

export default eslintConfig;
