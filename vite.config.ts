import { defineConfig } from "vitest/config";

// O GitHub Pages publica o site em /torneio-fifa/.
export default defineConfig({
  base: "/torneio-fifa/",
  test: {
    include: ["src/**/*.test.ts"],
  },
});
