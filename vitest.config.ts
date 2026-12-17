import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["apps/**/*.test.ts", "games/**/*.test.ts", "packages/**/*.test.ts", "ops/**/*.test.ts"], testTimeout: 10000 } });
