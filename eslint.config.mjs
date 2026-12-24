import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [...next, ...ts, {
  rules: {
    // Plain links on purpose: each page is rendered on the server with fresh progress and its own security nonce.
    "@next/next/no-html-link-for-pages": "off",
    "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^_" }],
  },
}, { ignores: [".next/**", "src/generated/**", "preview/dist/**", "next-env.d.ts"] }];
export default config;
