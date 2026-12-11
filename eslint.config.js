import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/coverage/**",
      "apps/web/next-env.d.ts",
      "apps/web/tailwind.config.js",
      "apps/web/postcss.config.js",
      "apps/docs/next-env.d.ts",
      "apps/docs/tailwind.config.cjs",
      "apps/docs/postcss.config.cjs",
      "**/out/**",
      "packages/db/prisma/migrations/**",
    ],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "off",
    },
  },
);
