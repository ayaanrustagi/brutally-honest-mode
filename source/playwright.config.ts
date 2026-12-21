import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  timeout: 60000,
  workers: 5,
  fullyParallel: true,
  reporter: "list",
  outputDir: "../../work/test-results",
});
