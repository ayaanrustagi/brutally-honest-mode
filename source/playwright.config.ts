import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  timeout: 60000,
  workers: 5,
  fullyParallel: true,
  reporter: "list",
  outputDir: join(tmpdir(), "honest-test-results"),
});
