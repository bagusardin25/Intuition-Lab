import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    include: ["{components,lib,scripts}/**/*.test.{ts,tsx}"],
    environment: "node",
    testTimeout: 30_000, // some tests run the simulation hundreds of times, which takes longer on a busy computer
  },
});
