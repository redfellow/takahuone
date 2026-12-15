import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["apps/**/*.test.ts", "games/viela/**/*.test.ts", "packages/**/*.test.ts"], testTimeout: 10000 } });
