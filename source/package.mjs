import { execFileSync } from "node:child_process";
import { copyFileSync, rmSync } from "node:fs";
const file = "../brutally-honest-mode.zip";
rmSync(file, { force: true });
execFileSync("zip", ["-Xqr", file, ".", "-x", "*.DS_Store"], {
  cwd: "../extension",
});
execFileSync("unzip", ["-t", file], { stdio: "inherit" });
copyFileSync(
  "../brutally-honest-mode.zip",
  "../launch/brutally-honest-mode.zip",
);
await import("./demo.mjs");
